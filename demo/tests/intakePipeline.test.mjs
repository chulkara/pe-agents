// The intake pipeline (item 110): extract locates, audit reconciles in code, the draft builds only
// from the reconciled state, and gaps become a plain-words checklist. All data fictional; the
// locator is a deterministic stub standing in for the local model.
import test from 'node:test';import assert from 'node:assert/strict';
import {extract,audit,draft,flagGaps,runIntake,AUDIT_STAMP,tolerances,usd} from '../lib/intakePipeline.ts';
import {intakeSampleFiles,intakeSampleAddBacks,sampleLocate,sampleIntake} from '../lib/intakeSample.ts';

const opts={businessName:'Russo Heating & Air',region:'Central New Jersey',approver:'Karan'};
/** A clean variant: the tax return's receipts sit within tolerance of the profit and loss. */
const cleanFiles=intakeSampleFiles.map(f=>f.fileId!=='tax-2025'?f:{...f,pages:f.pages.map(p=>p.page===2?{...p,text:'2025 Gross receipts or sales 2,590,000'}:p)});
const cleanLocate=f=>sampleLocate(f).map(p=>p.field==='revenue'&&p.amount===2534000?{...p,amount:2590000,excerpt:'Gross receipts or sales 2,590,000'}:p);
const cleanBacks=[{item:'One-time legal settlement',amount:40000}];

test('extract keeps only proposals whose page, excerpt and amount check out',()=>{
  const e=extract(intakeSampleFiles,2025,f=>f.fileId!=='pl-2025'?[]:[
    {field:'revenue',label:'Total revenue',amount:2600000,year:2025,page:1,excerpt:'Total revenue 2,600,000'},
    {field:'revenue',label:'Made up',amount:9999999,year:2025,page:1,excerpt:'Total revenue 9,999,999'},            // excerpt not on the page
    {field:'payroll',label:'Wrong amount',amount:650000,year:2025,page:1,excerpt:'Wages and payroll 690,000'},      // amount not in the excerpt
    {field:'revenue',label:'Missing page',amount:2600000,year:2025,page:9,excerpt:'Total revenue 2,600,000'},       // page not in the document
    {field:'revenue',label:'Other year',amount:2600000,year:2024,page:1,excerpt:'Total revenue 2,600,000'},         // another year
  ]);
  assert.equal(e.fields.length,1);
  assert.deepEqual(e.fields[0],{field:'revenue',label:'Total revenue',amount:2600000,year:2025,page:1,excerpt:'Total revenue 2,600,000',fileId:'pl-2025',name:'pl-2025.pdf',docKind:'pl'});
  assert.deepEqual(e.rejected.map(r=>r.reason),['The excerpt is not on the cited page.','The excerpt does not contain the amount.','The cited page is not in the document.','A figure from another year.']);
});

test('a clean intake reconciles with provenance on every figure, and the audit is pure arithmetic',()=>{
  const r=audit(extract(cleanFiles,2025,cleanLocate),cleanBacks);
  assert.equal(r.audited,AUDIT_STAMP);
  assert.deepEqual(r.conflicts,[]);
  assert.ok(r.checks.every(k=>k.ok),JSON.stringify(r.checks.filter(k=>!k.ok)));
  const fig=key=>r.figures.find(f=>f.key===key);
  // Revenue carries both records as sources and high confidence.
  assert.equal(fig('revenue').value,2600000);
  assert.equal(fig('revenue').confidence,'high');
  assert.deepEqual(fig('revenue').sources.map(s=>s.name+', page '+s.page),['pl-2025.pdf, page 1','tax-return-2025.pdf, page 2']);
  // The tax side of the payroll check is summed in code: 522,000 wages + 168,000 owner pay = 690,000.
  assert.equal(fig('payroll').value,690000);
  assert.match(r.checks.find(k=>k.key==='payroll').detail,/\$522,000 plus owner pay \$168,000 on the tax return total \$690,000/);
  // Deposits are summed in code across statement pages: 1,248,000 + 1,297,000.
  assert.equal(fig('deposits').value,2545000);
  assert.deepEqual(fig('deposits').computedFrom,['bank-statements-2025.pdf, page 1','bank-statements-2025.pdf, page 2']);
  // The maintenance share is divided in code: 780,000 / 2,600,000 = 30%.
  assert.equal(fig('maintenanceShare').value,30);
  assert.equal(fig('maintenanceShare').unit,'%');
  assert.deepEqual(fig('maintenanceShare').computedFrom,['maintenanceRevenue','revenue']);
  // Every figure names at least one source, each a document page.
  for(const f of r.figures){assert.ok(f.sources.length>0,f.key);for(const s of f.sources)assert.ok(s.kind==='document'&&s.page>=1&&s.excerpt,f.key);}
  // The clean draft uses revenue and blocks nothing.
  const d=draft(r,opts);
  assert.ok(d.figuresUsed.includes('revenue'));
  assert.deepEqual(d.blocked,[]);
  assert.deepEqual(d.approval,{status:'Waiting for approval',approver:'Karan',note:'Nothing here reaches a buyer until Karan reads it and approves it.'});
});

test('a revenue conflict beyond tolerance blocks the figure from the draft and lands in the checklist',()=>{
  const {reconciliation:r,cimDraft:d,checklist:c}=sampleIntake();
  // 2,600,000 against 2,534,000 is 2.54%, past the 2% tolerance.
  const conflict=r.conflicts.find(x=>x.key==='revenue');
  assert.ok(conflict,'the audit records the revenue conflict');
  assert.equal(conflict.tolerancePct,tolerances.revenue);
  assert.ok(conflict.differencePct>tolerances.revenue);
  assert.deepEqual(conflict.sides.map(s=>s.value),[2600000,2534000]);
  for(const s of conflict.sides)assert.ok(s.source.kind==='document'&&s.source.page>=1,'each side cites its page');
  // No reconciled revenue figure exists, so the draft cannot use one.
  assert.equal(r.figures.find(f=>f.key==='revenue'),undefined);
  assert.ok(!d.figuresUsed.includes('revenue'));
  assert.equal(d.blocked.length,1);
  assert.equal(d.blocked[0].figureKey,'revenue');
  assert.doesNotMatch(JSON.stringify(d.sections),/2,600,000|2,534,000/,'no conflicted amount reaches the draft');
  // The maintenance share depends on reconciled revenue, so it is not computed either.
  assert.equal(r.figures.find(f=>f.key==='maintenanceShare'),undefined);
  // The checklist asks the owner about it, with both amounts and where each came from.
  const item=c.items.find(i=>i.key==='conflict-revenue');
  assert.match(item.ask,/\$2,600,000/);assert.match(item.ask,/\$2,534,000/);assert.match(item.ask,/accountant/);
  assert.equal(item.kind,'conflict');
  // The payroll tie still passes; deposits have no reconciled revenue to be held against, so that
  // check waits rather than judging against a disputed figure, and the deposits total still shows.
  assert.equal(r.checks.find(k=>k.key==='payroll').ok,true);
  assert.equal(r.checks.find(k=>k.key==='deposits'),undefined);
  assert.equal(r.figures.find(f=>f.key==='deposits').value,2545000);
});

test('an add-back without a traceable line is flagged, excluded from the total and asked for',()=>{
  const {reconciliation:r,cimDraft:d,checklist:c}=sampleIntake();
  const vehicle=r.addBacks.find(a=>a.item==='Personal vehicle');
  assert.equal(vehicle.traceable,false);
  const settlement=r.addBacks.find(a=>a.item==='One-time legal settlement');
  assert.equal(settlement.traceable,true);
  assert.equal(settlement.source.page,1);
  // The total counts only the traced settlement, never the vehicle.
  assert.equal(r.figures.find(f=>f.key==='addBacks').value,40000);
  assert.doesNotMatch(JSON.stringify(d.sections),/12,000/,'the untraced amount never reaches the draft');
  const item=c.items.find(i=>i.kind==='add-back');
  assert.match(item.ask,/personal vehicle/);assert.match(item.ask,/\$12,000/);
});

test('the draft and the checklist refuse anything the audit did not stamp, at runtime and by type',()=>{
  const e=extract(intakeSampleFiles,2025,sampleLocate);
  // Runtime: raw extractions, a forged stamp, and a tampered reconciliation are all refused.
  assert.throws(()=>draft(e,opts),/only builds from an audited reconciliation/);
  assert.throws(()=>flagGaps(e),/only builds from an audited reconciliation/);
  const r=audit(e,intakeSampleAddBacks);
  assert.throws(()=>draft({...r,audited:'something-else'},opts),/audited reconciliation/);
  assert.throws(()=>draft({...r,stage:'extracted'},opts),/audited reconciliation/);
  assert.throws(()=>draft(r,{...opts,approver:'  '}),/Name the person/);
  // The type-level guard lives in lib/intakePipeline.typecheck.ts and is enforced by tsc --noEmit.
});

test('missing records and unanswered owner questions become plain follow-ups',()=>{
  const plOnly=intakeSampleFiles.filter(f=>f.kind==='pl');
  const r=audit(extract(plOnly,2025,sampleLocate),cleanBacks);
  const c=flagGaps(r);
  assert.ok(c.items.some(i=>i.key==='missing-tax'&&/tax return/.test(i.ask)));
  assert.ok(c.items.some(i=>i.key==='missing-bank'&&/bank statements/.test(i.ask)));
  assert.ok(c.items.some(i=>i.key==='commercial-split'&&/commercial and residential/.test(i.ask)));
  assert.ok(c.items.some(i=>i.key==='technician-tenure'&&/technician/.test(i.ask)));
  // A single-record revenue figure still reconciles, at medium confidence.
  assert.equal(r.figures.find(f=>f.key==='revenue').confidence,'medium');
  // Answered questions drop off the list.
  const answered=flagGaps(r,['commercial-split','technician-tenure']);
  assert.ok(!answered.items.some(i=>i.kind==='question'));
});

test('two different amounts for one field inside one record are a conflict a person settles',()=>{
  const twice=[{...intakeSampleFiles[0],pages:[{page:1,text:'2025 Total revenue 2,600,000\nTotal revenue 2,480,000 carried forward'}]}];
  const r=audit(extract(twice,2025,()=>[
    {field:'revenue',label:'Total revenue',amount:2600000,year:2025,page:1,excerpt:'Total revenue 2,600,000'},
    {field:'revenue',label:'Total revenue carried',amount:2480000,year:2025,page:1,excerpt:'Total revenue 2,480,000'},
  ]));
  assert.equal(r.conflicts.length,1);
  assert.match(r.conflicts[0].plain,/pick the right line/);
  assert.equal(r.figures.find(f=>f.key==='revenue'),undefined);
});

test('an intra-record conflict is never papered over by the other record (Codex review of #167)',()=>{
  // The P&L states revenue twice; the tax return states it once. No record stands in for the
  // conflicted one: no revenue figure, no maintenance share, and the draft names the block.
  const files=[
    {fileId:'pl-2025',name:'pl-2025.pdf',kind:'pl',pages:[{page:1,text:'Profit and loss 2025\nTotal revenue 2,600,000\nTotal revenue 2,480,000 carried forward\nMaintenance agreement revenue 780,000'}]},
    intakeSampleFiles[1],
  ];
  const locate=f=>f.fileId==='pl-2025'?[
    {field:'revenue',label:'Total revenue',amount:2600000,year:2025,page:1,excerpt:'Total revenue 2,600,000'},
    {field:'revenue',label:'Total revenue carried',amount:2480000,year:2025,page:1,excerpt:'Total revenue 2,480,000'},
    {field:'maintenanceRevenue',label:'Maintenance agreement revenue',amount:780000,year:2025,page:1,excerpt:'Maintenance agreement revenue 780,000'},
  ]:sampleLocate(f);
  const r=audit(extract(files,2025,locate));
  assert.equal(r.figures.find(f=>f.key==='revenue'),undefined,'the tax figure does not stand in');
  assert.equal(r.figures.find(f=>f.key==='maintenanceShare'),undefined,'no share derives from conflicted revenue');
  assert.equal(r.checks.find(k=>k.key==='revenue'),undefined,'no cross-check against a conflicted side');
  const d=draft(r,opts);
  assert.ok(!d.figuresUsed.includes('revenue'));
  assert.ok(d.blocked.some(bk=>bk.figureKey==='revenue'),'the draft names the block');
  assert.doesNotMatch(JSON.stringify(d.sections),/2,534,000|2,600,000|2,480,000/);
});

test('a figure whose source does not state the year is rejected (Codex review of #167)',()=>{
  // An older statement with no year in its name cannot be relabelled as the requested year.
  const old=[{fileId:'pl-old',name:'pl-statement.pdf',kind:'pl',pages:[{page:1,text:'Profit and loss 2024\nTotal revenue 900,000'}]}];
  const e=extract(old,2025,()=>[{field:'revenue',label:'Total revenue',amount:900000,year:2025,page:1,excerpt:'Total revenue 900,000'}]);
  assert.deepEqual(e.fields,[]);
  assert.deepEqual(e.rejected.map(x=>x.reason),['The source does not state this year.']);
  // The same proposal for the year the page states is kept.
  const ok=extract(old,2024,()=>[{field:'revenue',label:'Total revenue',amount:900000,year:2024,page:1,excerpt:'Total revenue 900,000'}]);
  assert.equal(ok.fields.length,1);
});

test('one document line never supports two add-back claims, and names must relate (Codex review of #167)',()=>{
  const plOnly=intakeSampleFiles.filter(f=>f.kind==='pl');
  // Two claims of the same amount: only the one named like the line is traced.
  const r=audit(extract(plOnly,2025,sampleLocate),[{item:'Personal vehicle',amount:40000},{item:'One-time legal settlement',amount:40000}]);
  assert.equal(r.addBacks.find(a=>a.item==='One-time legal settlement').traceable,true);
  assert.equal(r.addBacks.find(a=>a.item==='Personal vehicle').traceable,false);
  assert.equal(r.figures.find(f=>f.key==='addBacks').value,40000,'the total counts the line once');
  // An amount match alone, under an unrelated name, does not trace.
  const r2=audit(extract(plOnly,2025,sampleLocate),[{item:'Boat slip rent',amount:40000}]);
  assert.equal(r2.addBacks.find(a=>a.item==='Boat slip rent').traceable,false);
  assert.match(r2.addBacks.find(a=>a.item==='Boat slip rent').note,/under this name/);
});

test('a record whose every proposal was rejected is unusable, so the checklist still asks for it (Codex review of #167)',()=>{
  // An older statement proposed as the requested year: everything is rejected, so no record kind
  // counts as usable and the follow-up list asks for all three current-year records.
  const old=[{fileId:'pl-old',name:'pl-statement.pdf',kind:'pl',pages:[{page:1,text:'Profit and loss 2024\nTotal revenue 900,000'}]}];
  const e=extract(old,2025,()=>[{field:'revenue',label:'Total revenue',amount:900000,year:2025,page:1,excerpt:'Total revenue 900,000'}]);
  assert.deepEqual(e.docKinds,[]);
  assert.equal(e.rejected.length,1);
  const c=flagGaps(audit(e),['commercial-split','technician-tenure']);
  assert.deepEqual(c.items.map(i=>i.key),['missing-pl','missing-tax','missing-bank'],'the checklist is never empty while no record is usable');
});

test('the same expense in two records is one add-back with two sources, never counted twice (Codex review of #167)',()=>{
  const files=[
    intakeSampleFiles[0],
    {fileId:'tax-2025',name:'tax-return-2025.pdf',kind:'tax',pages:[{page:4,text:'2025 Other deductions statement\nOne-time legal settlement 40,000'}]},
  ];
  const locate=f=>f.fileId==='tax-2025'
    ?[{field:'ownerAddBack',label:'One-time legal settlement',amount:40000,year:2025,page:4,excerpt:'One-time legal settlement 40,000'}]
    :sampleLocate(f);
  const r=audit(extract(files,2025,locate),[{item:'One-time legal settlement',amount:40000}]);
  assert.equal(r.addBacks.filter(a=>/legal settlement/i.test(a.item)).length,1,'one add-back, not one per record');
  const fig=r.figures.find(f=>f.key==='addBacks');
  assert.equal(fig.value,40000,'the total counts the expense once');
  assert.deepEqual(fig.sources.map(s=>s.name+', page '+s.page),['pl-2025.pdf, page 1','tax-return-2025.pdf, page 4'],'both records stay as sources');
  assert.match(r.addBacks[0].note,/also at tax-return-2025\.pdf, page 4\./);
  // Two unclaimed copies of one expense across records also merge.
  const r2=audit(extract(files,2025,locate),[]);
  assert.equal(r2.addBacks.length,1);
  assert.equal(r2.figures.find(f=>f.key==='addBacks').value,40000);
});

test('the same expense with differing amounts across records is a conflict held out of the total (Codex review of #167)',()=>{
  const files=[
    {fileId:'pl-2025',name:'pl-2025.pdf',kind:'pl',pages:[{page:1,text:'Profit and loss 2025\nTotal revenue 2,600,000\nLegal settlement 40,000\nOffice repaint 5,000'}]},
    {fileId:'tax-2025',name:'tax-return-2025.pdf',kind:'tax',pages:[{page:4,text:'2025 Other deductions\nLegal settlement 35,000'}]},
  ];
  const locate=f=>f.fileId==='pl-2025'?[
    {field:'revenue',label:'Total revenue',amount:2600000,year:2025,page:1,excerpt:'Total revenue 2,600,000'},
    {field:'ownerAddBack',label:'Legal settlement',amount:40000,year:2025,page:1,excerpt:'Legal settlement 40,000'},
    {field:'ownerAddBack',label:'Office repaint',amount:5000,year:2025,page:1,excerpt:'Office repaint 5,000'},
  ]:[{field:'ownerAddBack',label:'Legal settlement',amount:35000,year:2025,page:4,excerpt:'Legal settlement 35,000'}];
  const r=audit(extract(files,2025,locate),[{item:'Legal settlement',amount:40000}]);
  const disputed=r.addBacks.find(a=>/legal settlement/i.test(a.item));
  assert.equal(disputed.traceable,false,'the disputed expense does not count');
  assert.equal(r.figures.find(f=>f.key==='addBacks').value,5000,'only the undisputed repaint counts');
  const conflict=r.conflicts.find(c=>c.key==='addback-legal-settlement');
  assert.deepEqual(conflict.sides.map(s=>s.value),[40000,35000],'both amounts are shown with their pages');
  assert.equal(conflict.blocks.length,0,'the rest of the add-backs still draft');
  const c=flagGaps(r);
  assert.ok(c.items.some(i=>i.key==='conflict-addback-legal-settlement'&&/\$40,000/.test(i.ask)&&/\$35,000/.test(i.ask)),'the checklist asks about the disagreement');
  assert.ok(!c.items.some(i=>i.key==='addback-legal-settlement'),'no duplicate paperwork ask for the disputed expense');
  assert.doesNotMatch(JSON.stringify(draft(r,opts).sections),/40,000|35,000|75,000/,'no disputed amount reaches the draft');
});

test('distinct expenses sharing a word stay distinct add-backs (Codex review of #167)',()=>{
  const files=[{fileId:'pl-2025',name:'pl-2025.pdf',kind:'pl',pages:[{page:1,text:'Profit and loss 2025\nPersonal vehicle 40,000\nPersonal travel 40,000'}]}];
  const r=audit(extract(files,2025,()=>[
    {field:'ownerAddBack',label:'Personal vehicle',amount:40000,year:2025,page:1,excerpt:'Personal vehicle 40,000'},
    {field:'ownerAddBack',label:'Personal travel',amount:40000,year:2025,page:1,excerpt:'Personal travel 40,000'},
  ]));
  assert.deepEqual(r.addBacks.map(a=>[a.item,a.traceable]),[['Personal vehicle',true],['Personal travel',true]]);
  assert.equal(r.figures.find(f=>f.key==='addBacks').value,80000,'both expenses count');
  assert.deepEqual(r.conflicts,[]);
});

test('a repeated citation of the same line never doubles a sum (Codex review of #167)',()=>{
  const files=[
    {fileId:'pl-2025',name:'pl-2025.pdf',kind:'pl',pages:[{page:1,text:'Profit and loss 2025\nTotal revenue 100,000'}]},
    {fileId:'bank-2025',name:'bank-statements-2025.pdf',kind:'bank',pages:[{page:1,text:'Statement 2025\nTotal deposits 100,000'}]},
  ];
  const dep={field:'deposits',label:'Total deposits',amount:100000,year:2025,page:1,excerpt:'Total deposits 100,000'};
  const e=extract(files,2025,f=>f.fileId==='bank-2025'?[dep,{...dep}]:[{field:'revenue',label:'Total revenue',amount:100000,year:2025,page:1,excerpt:'Total revenue 100,000'}]);
  assert.deepEqual(e.rejected.map(x=>x.reason),['A repeated proposal for the same line.']);
  const r=audit(e);
  assert.equal(r.figures.find(f=>f.key==='deposits').value,100000,'the deposit counts once');
  assert.equal(r.checks.find(k=>k.key==='deposits').ok,true,'no false conflict against revenue');
  assert.deepEqual(r.conflicts,[]);
});

test('an add-back label must name the cited line, so unrelated paperwork cannot substantiate a claim (Codex review of #167)',()=>{
  const files=[{fileId:'pl-2025',name:'pl-2025.pdf',kind:'pl',pages:[{page:1,text:'Profit and loss 2025\nOne-time legal settlement 40,000'}]}];
  // The locator mislabels the settlement line as the vehicle: extraction rejects the proposal,
  // so the stated vehicle claim stays unsupported.
  const e=extract(files,2025,()=>[{field:'ownerAddBack',label:'Personal vehicle',amount:40000,year:2025,page:1,excerpt:'One-time legal settlement 40,000'}]);
  assert.deepEqual(e.fields,[]);
  assert.deepEqual(e.rejected.map(x=>x.reason),['The label does not name the cited line.']);
  const r=audit(e,[{item:'Personal vehicle',amount:40000}]);
  assert.equal(r.addBacks.find(a=>a.item==='Personal vehicle').traceable,false);
  assert.equal(r.figures.find(f=>f.key==='addBacks'),undefined);
  // A label that names the line is kept.
  const ok=extract(files,2025,()=>[{field:'ownerAddBack',label:'Legal settlement',amount:40000,year:2025,page:1,excerpt:'One-time legal settlement 40,000'}]);
  assert.equal(ok.fields.length,1);
});

test('missing required figures are asked for even when every record is partially usable (Codex review of #167)',()=>{
  // Maintenance revenue, officer pay and deposits each make their record usable, yet neither
  // revenue nor payroll was stated: the checklist asks for those pages instead of going quiet.
  const files=[
    {fileId:'pl-2025',name:'pl-2025.pdf',kind:'pl',pages:[{page:1,text:'Profit and loss 2025\nMaintenance agreement revenue 780,000'}]},
    {fileId:'tax-2025',name:'tax-return-2025.pdf',kind:'tax',pages:[{page:3,text:'2025 Compensation of officers 168,000'}]},
    intakeSampleFiles[2],
  ];
  const locate=f=>f.fileId==='pl-2025'?[{field:'maintenanceRevenue',label:'Maintenance agreement revenue',amount:780000,year:2025,page:1,excerpt:'Maintenance agreement revenue 780,000'}]
    :f.fileId==='tax-2025'?[{field:'officerComp',label:'Compensation of officers',amount:168000,year:2025,page:3,excerpt:'Compensation of officers 168,000'}]
    :sampleLocate(f);
  const c=flagGaps(audit(extract(files,2025,locate)),['commercial-split','technician-tenure']);
  assert.deepEqual(c.items.map(i=>i.key),['missing-field-revenue','missing-field-payroll'],'the pages are asked for');
  assert.match(c.items[0].ask,/total 2025 revenue/);
  // With revenue reconciled or in conflict, there is no duplicate ask.
  const sample=sampleIntake();
  assert.ok(!sample.checklist.items.some(i=>i.key.startsWith('missing-field')),'a conflict or figure answers the ask');
});

test('two claims naming one expense cannot consume two disagreeing lines (Codex review of #167)',()=>{
  const files=[
    {fileId:'pl-2025',name:'pl-2025.pdf',kind:'pl',pages:[{page:1,text:'Profit and loss 2025\nLegal settlement 40,000'}]},
    {fileId:'tax-2025',name:'tax-return-2025.pdf',kind:'tax',pages:[{page:4,text:'2025 Other deductions\nLegal settlement 35,000'}]},
  ];
  const locate=f=>f.fileId==='pl-2025'
    ?[{field:'ownerAddBack',label:'Legal settlement',amount:40000,year:2025,page:1,excerpt:'Legal settlement 40,000'}]
    :[{field:'ownerAddBack',label:'Legal settlement',amount:35000,year:2025,page:4,excerpt:'Legal settlement 35,000'}];
  // The owner states both amounts: they are one expense, so the disagreement is one conflict,
  // never a $75,000 total.
  const r=audit(extract(files,2025,locate),[{item:'Legal settlement',amount:40000},{item:'Legal settlement',amount:35000}]);
  assert.equal(r.figures.find(f=>f.key==='addBacks'),undefined,'nothing counts while the records disagree');
  const conflict=r.conflicts.find(c=>c.key==='addback-legal-settlement');
  assert.deepEqual(conflict.sides.map(s=>s.value),[40000,35000]);
  assert.equal(r.addBacks.filter(a=>/legal settlement/i.test(a.item)).length,1,'one disputed expense, not two');
  assert.doesNotMatch(JSON.stringify(draft(r,opts).sections),/75,000|40,000|35,000/);
});

test('a financial field must mean what its cited line states (Codex review of #167)',()=>{
  const files=[{fileId:'pl-2025',name:'pl-2025.pdf',kind:'pl',pages:[{page:1,text:'Profit and loss 2025\nTotal revenue 2,600,000\nCost of sales 1,100,000\nNet profit 243,000'}]},
    {fileId:'tax-2025',name:'tax-return-2025.pdf',kind:'tax',pages:[{page:3,text:'2025 Compensation of officers 168,000'}]}];
  const e=extract(files,2025,f=>f.fileId==='pl-2025'?[
    {field:'revenue',label:'Total revenue',amount:2600000,year:2025,page:1,excerpt:'Total revenue 2,600,000'},      // kept
    {field:'revenue',label:'Revenue',amount:243000,year:2025,page:1,excerpt:'Net profit 243,000'},                  // a net profit line is not revenue
    {field:'revenue',label:'Sales',amount:1100000,year:2025,page:1,excerpt:'Cost of sales 1,100,000'},              // a cost line is not revenue
  ]:[
    {field:'payroll',label:'Wages',amount:168000,year:2025,page:3,excerpt:'Compensation of officers 168,000'},      // owner pay is not payroll
  ]);
  assert.deepEqual(e.fields.map(f=>[f.field,f.amount]),[['revenue',2600000]]);
  assert.deepEqual(e.rejected.map(x=>x.reason),Array(3).fill('The cited line does not state this field.'));
  assert.equal(audit(e).figures.find(f=>f.key==='revenue').value,2600000);
});

test('citation matching keeps signs, so a negative line can never arrive as positive (Codex review of #167)',()=>{
  const files=[{fileId:'pl-2025',name:'pl-2025.pdf',kind:'pl',pages:[{page:1,text:'Profit and loss 2025\nTotal revenue -100,000\nRefund of sales (12,000)'}]}];
  // An excerpt that drops the minus sign or the accounting parentheses is not on the page.
  const e=extract(files,2025,()=>[
    {field:'revenue',label:'Total revenue',amount:100000,year:2025,page:1,excerpt:'Total revenue 100,000'},
    {field:'revenue',label:'Refund of sales',amount:12000,year:2025,page:1,excerpt:'Refund of sales 12,000'},
  ]);
  assert.deepEqual(e.fields,[]);
  assert.deepEqual(e.rejected.map(x=>x.reason),Array(2).fill('The excerpt is not on the cited page.'));
  // The sign carried faithfully is accepted, and the amount must agree with it.
  const signed=extract(files,2025,()=>[
    {field:'revenue',label:'Total revenue',amount:-100000,year:2025,page:1,excerpt:'Total revenue -100,000'},
    {field:'revenue',label:'Total revenue',amount:100000,year:2025,page:1,excerpt:'Total revenue -100,000'},
  ]);
  assert.deepEqual(signed.fields.map(f=>f.amount),[-100000]);
  assert.deepEqual(signed.rejected.map(x=>x.reason),['The excerpt does not contain the amount.']);
});

test('an excerpt must sit at monetary-token boundaries, so a cut amount never passes (Codex review of #167)',()=>{
  const files=[{fileId:'pl-2025',name:'pl-2025.pdf',kind:'pl',pages:[{page:1,text:'Profit and loss 2025\nTotal revenue 100,000\nNet sales -2,500'}]}];
  const e=extract(files,2025,()=>[
    {field:'revenue',label:'Total revenue',amount:100,year:2025,page:1,excerpt:'Total revenue 100'},   // a prefix of 100,000
    {field:'revenue',label:'Net sales',amount:2500,year:2025,page:1,excerpt:'2,500'},                  // sheds the minus sign
    {field:'revenue',label:'Total revenue',amount:100000,year:2025,page:1,excerpt:'Total revenue 100,000'},
  ]);
  assert.deepEqual(e.fields.map(f=>f.amount),[100000],'only the whole token passes');
  assert.deepEqual(e.rejected.map(x=>x.reason),Array(2).fill('The excerpt is not on the cited page.'));
});

test('a conflict follow-up names each distinct amount, agreeing sources never hide the disagreement (Codex review of #167)',()=>{
  const files=[
    {fileId:'pl-2025',name:'pl-2025.pdf',kind:'pl',pages:[{page:1,text:'Profit and loss 2025\nLegal settlement 40,000'}]},
    {fileId:'tax-2025',name:'tax-return-2025.pdf',kind:'tax',pages:[{page:4,text:'2025 Other deductions\nLegal settlement 40,000'}]},
  ];
  const locate=f=>[{field:'ownerAddBack',label:'Legal settlement',amount:40000,year:2025,page:f.kind==='pl'?1:4,excerpt:'Legal settlement 40,000'}];
  // Both records agree on $40,000; the owner claims $35,000. The ask names both amounts once.
  const r=audit(extract(files,2025,locate),[{item:'Legal settlement',amount:35000}]);
  const item=flagGaps(r).items.find(i=>i.key==='conflict-addback-legal-settlement');
  assert.match(item.ask,/\$40,000/);
  assert.match(item.ask,/\$35,000/);
  assert.equal((item.ask.match(/\$40,000/g)||[]).length,1,'the agreeing records appear once');
});

test('every word an owner could see is plain: no double hyphen, no em dash',()=>{
  const runs=[sampleIntake(),runIntake(cleanFiles,2025,cleanLocate,{...opts,statedAddBacks:cleanBacks})];
  for(const run of runs){
    const text=JSON.stringify(run.checklist)+JSON.stringify(run.cimDraft)+JSON.stringify(run.reconciliation.checks)+JSON.stringify(run.reconciliation.conflicts);
    assert.ok(!text.includes('--'),'no double hyphen anywhere');
    assert.ok(!/[—–]/.test(text),'no em or en dashes');
  }
  assert.equal(usd(2600000),'$2,600,000');
});
