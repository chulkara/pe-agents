import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {readTaxPages,taxRecastLines,pageYear,lineAmount,claimedPages,withoutClaimed} from '../lib/taxForms.ts';

// Dec 16: tax forms read by code. Fictional returns only, in the shapes the browser reader and Docling produce.
const evalCase=n=>JSON.parse(readFileSync(new URL(`../evals/recast/${n}.json`,import.meta.url),'utf8'));
const doc=(text,name='Fictional return.pdf',more=[])=>({fileId:'f1',name,pages:[{page:1,text},...more.map((t,i)=>({page:i+2,text:t}))]});
const pick=(lines,field)=>lines.find(l=>l.field===field);

test('the fictional 1120-S and Schedule C test cases are read by code, every expected figure exact',()=>{
  for(const n of ['c03-summit-1120s','c09-hollis-schedule-c']){
    const c=evalCase(n),lines=c.documents.flatMap(d=>taxRecastLines(readTaxPages(d)));
    for(const e of c.expect)assert.equal(pick(lines,e.field)?.amount,e.amount,`${n} ${e.field}`);
    for(const l of lines){const ok=[...c.expect,...(c.allow||[])].some(a=>a.field===l.field&&a.amount===l.amount&&a.year===l.year);assert.ok(ok,`${n}: ${l.field} ${l.amount} is an expected or allowed figure`);}
    for(const l of lines){const page=c.documents.find(d=>d.fileId===l.fileId).pages.find(p=>p.page===l.page);assert.ok(page.text.includes(l.excerpt),'the excerpt is the page\'s own text');}
  }
  const c=evalCase('c03-summit-1120s'),l=pick(taxRecastLines(readTaxPages(c.documents[0])),'taxIncome');
  assert.equal(l.label,'Form 1120-S (2024), line 21: Ordinary business income (loss)');assert.equal(l.amount,-87800);
});

test('a summary naming several tax years is left for a person; so is a page with no year',()=>{
  assert.deepEqual(readTaxPages(evalCase('c04-ridge-valley-3yr').documents[0]),[]);
  assert.deepEqual(readTaxPages(doc('Form 1120-S U.S. Income Tax Return for an S Corporation\n1a Gross receipts or sales 1,000,000')),[]);
  assert.equal(pageYear('For calendar year 2024 or tax year beginning , 2024, ending , 20'),2024);
  assert.equal(pageYear('Tax year 2023\nTax year 2024'),0);
});

test('a 1065 in the browser reader\'s shape: line numbers as printed, balance after returns, partner pay, negative income',()=>{
  const t=['Form 1065 U.S. Return of Partnership Income','For calendar year 2025, or tax year beginning , 2025, ending , 20 .','Name of partnership Fictional Comfort Partners',
    '1a Gross receipts or sales . . . . . . 1a 2,410,000','b Returns and allowances . . . . 1b 10,000','c Balance. Subtract line 1b from line 1a . . . . . 1c 2,400,000',
    '2 Cost of goods sold (attach Form 1125-A) . . . . 2 1,300,000','3 Gross profit. Subtract line 2 from line 1c . . . . 3 1,100,000',
    '10 Guaranteed payments to partners . . . . . 10 240,000','15 Interest (see instructions) . . . . 15 850',
    '16a Depreciation (if required, attach Form 4562) . . . 16a 52,000','23 Ordinary business income (loss). Subtract line 22 from line 8 . . . 23 (12,500)'].join('\n');
  const lines=taxRecastLines(readTaxPages(doc(t)));
  assert.deepEqual(lines.map(l=>[l.field,l.amount]),[['revenue',2400000],['cogs',1300000],['grossProfit',1100000],['taxOfficerComp',240000],['interest',850],['depreciation',52000],['taxIncome',-12500]]);
  assert.equal(pick(lines,'revenue').label,'Form 1065 (2025), line 1c: Balance (gross receipts less returns)');
  assert.equal(pick(lines,'interest').label,'Form 1065 (2025), line 15: Interest');
});

test('a blank line is never filled from the label\'s own form or line numbers; page two is not page one',()=>{
  const t=['Form 1120-S U.S. Income Tax Return for an S Corporation','For calendar year 2024 or tax year beginning','14 Depreciation from Form 4562 not claimed on Form 1125-A or elsewhere on return . . . 14',
    '22 Ordinary business income (loss). Subtract line 21 from line 6 . . . . 22 412,345'].join('\n');
  const [p]=readTaxPages(doc(t,'r.pdf',['Form 1120-S (2024) Page 3\nSchedule K\n4 Interest income . . . 4 9,999']));
  assert.equal(p.figures.find(f=>f.key==='depreciation'),undefined,'"Form 4562" is not an amount');
  assert.ok(p.missing.includes('Depreciation'));
  assert.equal(p.figures.find(f=>f.key==='income').line,'22','the line number as printed on this year\'s form');
  assert.equal(readTaxPages(doc('Form 1120-S (2024) Page 3\nSchedule K\n4 Interest income . . . 4 9,999')).length,0,'only the first page is read');
  assert.deepEqual([lineAmount(' . . . 21 850','21'),lineAmount(' (1,234.50)',''),lineAmount(' -2,000','')].map(x=>x?.amount),[850,-1234.5,-2000]);
});

test('Form 941 gives employees and wages for the quarter, never recast lines; Docling table rows read the same',()=>{
  const t=['| Form 941 for 2025: Employer\'s QUARTERLY Federal Tax Return |','Report for this Quarter of 2025','| 1 | Number of employees who received wages, tips, or other compensation for the pay period | 1 | 14 |',
    '| 2 | Wages, tips, and other compensation | 2 | 212,400.00 |'].join('\n');
  const [p]=readTaxPages(doc(t));
  assert.deepEqual(p.figures.map(f=>[f.key,f.amount]),[['employees',14],['wages',212400]]);
  assert.deepEqual(taxRecastLines([p]),[]);
});

test('pages read by code are taken out of what the model sees',()=>{
  const c=evalCase('c03-summit-1120s'),pages=readTaxPages(c.documents[0]);
  const docs=[...c.documents,{fileId:'pl',name:'P&L.pdf',kind:'pl',textHash:'x',pages:[{page:1,text:'Revenue 1'}]}];
  assert.deepEqual(withoutClaimed(docs,claimedPages(pages)).map(d=>d.fileId),['pl']);
});

test('review of #115: a blank count is not one employee; a renumbered balance is read; returns keep gross receipts out; a fiscal year is left for a person',()=>{
  const blank=['| Form 941 for 2025: Employer\'s QUARTERLY Federal Tax Return |','Report for this Quarter of 2025',
    '| 1 | Number of employees who received wages, tips, or other compensation for the pay period | 1 |  |','| 2 | Wages, tips, and other compensation | 2 | |'].join('\n');
  const [p]=readTaxPages(doc(blank));
  assert.deepEqual(p.figures,[]);assert.deepEqual(p.missing,['Number of employees who received wages','Wages, tips, and other compensation']);
  const flat=["Form 941 for 2025: Employer's QUARTERLY Federal Tax Return",'Report for this Quarter of 2025','1 Number of employees who received wages, tips, or other compensation for the pay period . . . 1'].join('\n');
  assert.equal(readTaxPages(doc(flat))[0].figures.length,0,'the repeated line number alone is a blank field');
  const renumbered=['Form 1065 U.S. Return of Partnership Income','For calendar year 2025, or tax year beginning , 2025, ending , 20 .',
    '2a Gross receipts or sales . . . 2a 900,000','b Returns and allowances . . . 2b 50,000','c Balance. Subtract line 2b from line 2a . . . 2c 850,000'].join('\n');
  const lines=taxRecastLines(readTaxPages(doc(renumbered)));
  assert.deepEqual(lines.filter(l=>l.field==='revenue').map(l=>[l.amount,l.label]),[[850000,'Form 1065 (2025), line 2c: Balance (gross receipts less returns)']]);
  const noBalance=renumbered.split('\n').slice(0,4).join('\n');
  assert.equal(taxRecastLines(readTaxPages(doc(noBalance))).find(l=>l.field==='revenue'),undefined,'with returns and no balance, revenue waits for a person');
  const fiscal=['Form 1120-S U.S. Income Tax Return for an S Corporation','For calendar year 2024 or tax year beginning July 1, 2025, ending June 30, 2026',
    '21 Ordinary business income (loss) . . . 21 100,000'].join('\n');
  assert.deepEqual(readTaxPages(doc(fiscal)),[]);
  assert.equal(pageYear('For calendar year 2024 or tax year beginning 07/01/2024, ending 06/30/2025'),0);
});

test('review of #115: the draft is bound to the form figures; changed figures make a new draft, and the review keeps the old ones',async()=>{
  const {makePacket}=await import('../lib/drafting.ts'),{recordDraft,latestDraft,materialsOf}=await import('../lib/materials.ts');
  const company={id:'c1',name:'Fictional Air',region:'',state:'NJ',industry:'HVAC'};
  const v1=[[2024,'revenue',850000,'f1',1,'2c Balance 850,000']],v2=[[2024,'revenue',950000,'f1',1,'2c Balance 950,000']];
  const a=await makePacket('recast',company,{documents:[],years:[2024],forms:v1,formPages:['f1#1']}),b=await makePacket('recast',company,{documents:[],years:[2024],forms:v2,formPages:['f1#1']});
  assert.notEqual(a.id,b.id);assert.notEqual(a.inputHash,b.inputHash);
  const forms={lines:[{year:2024,field:'revenue',amount:850000,fileId:'f1',name:'r.pdf',page:1,excerpt:'2c Balance 850,000',label:'x',confidence:'high'}],pages:['f1#1']};
  const w2=recordDraft({firm:{},companies:[{id:'c1',name:'Fictional Air'}]},'c1',{id:a.id,kind:'recast',inputHash:a.inputHash,forms},'Fictional Advisor');
  assert.deepEqual(latestDraft(materialsOf(w2.companies[0]),'recast').forms,forms,'the draft keeps the figures it was made from');
});

test('fifth review of #115: table cells keep their places; a small amount is an amount; a blank is blank',()=>{
  const p941=row=>readTaxPages(doc(['| Form 941 for 2025: Employer\'s QUARTERLY Federal Tax Return |','Report for this Quarter of 2025',row].join('\n')))[0];
  assert.deepEqual(p941('| Number of employees who received wages, tips, or other compensation for the pay period | 1 | |').figures,[],'the line number in its own cell, the count cell empty');
  assert.deepEqual(p941('| 1 | Number of employees who received wages, tips, or other compensation for the pay period | 1 | 1 |').figures.map(f=>f.amount),[1],'one employee, written in the count cell');
  const f1065=['| Form 1065 U.S. Return of Partnership Income |','| For calendar year 2025, or tax year beginning , 2025, ending , 20 . |',
    '| 1a | Gross receipts or sales | 1a | 900,000 |','| b | Returns and allowances | 1b | 50 |','| c | Balance. Subtract line 1b from line 1a | 1c | |'].join('\n');
  const pages=readTaxPages(doc(f1065));
  assert.equal(pages[0].figures.find(f=>f.key==='returns')?.amount,50);
  assert.equal(taxRecastLines(pages).find(l=>l.field==='revenue'),undefined,'$50 returned and no balance: revenue waits for a person');
});

test('sixth review of #115: a small amount in plain text, an unreadable returns line, and the printed line kept from a table',()=>{
  const f1065=(ret)=>['Form 1065 U.S. Return of Partnership Income','For calendar year 2025, or tax year beginning , 2025, ending , 20 .',
    '1a Gross receipts or sales 1a 900,000',`1b Returns and allowances ${ret}`,'c Balance. Subtract line 1b from line 1a 1c'].join('\n');
  const p=readTaxPages(doc(f1065('50')));
  assert.equal(p[0].figures.find(f=>f.key==='returns')?.amount,50);
  assert.equal(taxRecastLines(p).find(l=>l.field==='revenue'),undefined,'$50 returned, no balance: revenue waits');
  const smudged=readTaxPages(doc(f1065('(illegible)')));
  assert.deepEqual(smudged[0].unread,['returns']);
  assert.equal(readTaxPages(doc(f1065('1b')))[0].unread,undefined,'a blank line is not unread');
  assert.equal(taxRecastLines(smudged).find(l=>l.field==='revenue'),undefined,'an unreadable returns line is never taken as zero');
  const clean=readTaxPages(doc(f1065('1b')));
  assert.equal(taxRecastLines(clean).find(l=>l.field==='revenue')?.amount,900000,'a blank returns line (only its number) is zero');
  assert.equal(readTaxPages(doc(['Form 1120-S U.S. Income Tax Return for an S Corporation','For calendar year 2025','21 Ordinary business income (loss). Subtract line 20 from line 6 21'].join('\n')))[0].figures.length,0,'the line number is never an amount');
  const table=readTaxPages(doc(['| Form 1065 U.S. Return of Partnership Income |','| For calendar year 2025 |','| 2a | Gross receipts or sales | 2a | 900,000 |','| c | Balance. Subtract line 2b from line 2a | 2c | 850,000 |'].join('\n')));
  const bal=taxRecastLines(table).find(l=>l.field==='revenue');
  assert.equal(bal.amount,850000);assert.match(bal.label,/line 2c/);
});

test('seventh review of #115: an amount grouped with spaces is unread, never zero and never its last group',()=>{
  const f1065=(ret)=>['Form 1065 U.S. Return of Partnership Income','For calendar year 2025, or tax year beginning , 2025, ending , 20 .',
    '1a Gross receipts or sales 1a 900,000',`1b Returns and allowances ${ret}`,'c Balance. Subtract line 1b from line 1a 1c'].join('\n');
  for(const ret of ['5 000','5\u00A0000','12 500','5 000.00','5\u00A0000.00','12 500,00']){
    const p=readTaxPages(doc(f1065(ret)));
    assert.equal(p[0].figures.find(f=>f.key==='returns'),undefined,ret);
    assert.deepEqual(p[0].unread,['returns'],ret);
    assert.equal(taxRecastLines(p).find(l=>l.field==='revenue'),undefined,ret);
  }
  assert.equal(readTaxPages(doc(f1065('50')))[0].figures.find(f=>f.key==='returns')?.amount,50);
});

test('eighth review of #115: the repeated line number before a small amount is still the form layout',()=>{
  const t=['Form 1120-S U.S. Income Tax Return for an S Corporation','For calendar year 2025','2 Cost of goods sold (attach Form 1125-A) 2 500'].join('\n');
  assert.equal(readTaxPages(doc(t))[0].figures.find(f=>f.key==='cogs')?.amount,500);
});

test('Codex review of #115: Schedule C returns, returns that disagree, and a Unicode minus',async()=>{
  const {formConflicts}=await import('../lib/taxForms.ts');
  const sc=['Schedule C (Form 1040) Profit or Loss From Business 2025','1 Gross receipts or sales 1 900,000','2 Returns and allowances 2 50,000'].join('\n');
  const p=readTaxPages(doc(sc));
  assert.equal(p[0].figures.find(f=>f.key==='returns')?.amount,50000);
  assert.equal(taxRecastLines(p).find(l=>l.field==='revenue'),undefined,'$50,000 returned: gross receipts are not revenue');
  const ret=(inc)=>['Form 1120-S U.S. Income Tax Return for an S Corporation','For calendar year 2025',`21 Ordinary business income (loss). Subtract line 20 from line 6 21 ${inc}`].join('\n');
  const both=[...readTaxPages({fileId:'orig',name:'original.pdf',pages:[{page:1,text:ret('100,000')}]}),...readTaxPages({fileId:'amd',name:'amended.pdf',pages:[{page:1,text:ret('200,000')}]})];
  assert.equal(taxRecastLines(both).find(l=>l.field==='taxIncome'),undefined,'neither is proposed');
  assert.deepEqual(formConflicts(both).map(c=>[c.year,c.field,c.figures.map(f=>f.amount)]),[[2025,'taxIncome',[100000,200000]]]);
  const same=[...readTaxPages({fileId:'a',name:'a.pdf',pages:[{page:1,text:ret('100,000')}]}),...readTaxPages({fileId:'b',name:'b.pdf',pages:[{page:1,text:ret('100,000')}]})];
  assert.equal(taxRecastLines(same).find(l=>l.field==='taxIncome').amount,100000);assert.deepEqual(formConflicts(same),[]);
  const loss=readTaxPages(doc(ret('\u221212,500')));
  assert.equal(loss[0].figures.find(f=>f.key==='income').amount,-12500);
  assert.match(loss[0].figures.find(f=>f.key==='income').excerpt,/\u221212,500/,'the excerpt keeps the page’s own minus');
});
test('Codex review of #115: stored form figures need a document accepted now',async()=>{
  const {liveFormLines}=await import('../lib/taxForms.ts');
  const stored=[{fileId:'ret',field:'taxIncome'},{fileId:'pl',field:'revenue'}];
  assert.deepEqual(liveFormLines(stored,[{fileId:'pl'}]).map(l=>l.fileId),['pl']);
  assert.deepEqual(liveFormLines(stored,[]),[]);
});
test('Codex review (round 2) of #115: a loss in brackets with spaces keeps its sign',()=>{
  const t=n=>['Form 1120-S U.S. Income Tax Return for an S Corporation','For calendar year 2025',`21 Ordinary business income (loss) 21 ${n}`].join('\n');
  for(const n of ['(12,500 )','( 12,500)','( 12,500 )','| (12,500 ) |'])assert.equal(readTaxPages(doc(t(n)))[0].figures.find(f=>f.key==='income').amount,-12500,n);
});
test('Codex review (round 3) of #115: a signed or bracketed amount grouped with spaces is unread, never its last group',()=>{
  const t=n=>['Form 1120-S U.S. Income Tax Return for an S Corporation','For calendar year 2025',`21 Ordinary business income (loss) 21 ${n}`].join('\n');
  for(const n of ['(12 500.00)','-12 500.00','$12 500','( 12 500 )','| (12 500.00) |','(21 500.00)','-21 500.00','21 500.00','$21 500']){
    const p=readTaxPages(doc(t(n)))[0];
    assert.equal(p.figures.find(f=>f.key==='income'),undefined,n);assert.deepEqual(p.unread,['income'],n);
  }
  assert.equal(readTaxPages(doc(t('(12,500)')))[0].figures.find(f=>f.key==='income').amount,-12500);
});
test('Codex review (round 4) of #115: dollars and cents cells are one amount; a row with another field or several numbers is left for a person',()=>{
  const f941=row=>readTaxPages(doc(['| Form 941 for 2025: Employer\'s QUARTERLY Federal Tax Return |','Report for this Quarter of 2025',row].join('\n')))[0];
  assert.equal(f941('| 2 | Wages, tips, and other compensation | 2 | 212,400 | 00 |').figures.find(f=>f.key==='wages').amount,212400);
  assert.equal(f941('| 2 | Wages, tips, and other compensation | 2 | 212,400 | 55 |').figures.find(f=>f.key==='wages').amount,212400.55);
  const sc=row=>readTaxPages(doc(['Schedule C (Form 1040) Profit or Loss From Business 2025',row].join('\n')))[0];
  const two=sc('| 13 | Depreciation and section 179 expense deduction | 13 | 19,800 | 22 | Supplies | 22 | 6,000 |');
  assert.equal(two.figures.find(f=>f.key==='depreciation'),undefined);assert.ok(two.unread.includes('depreciation'));
  const many=sc('| 13 | Depreciation and section 179 expense deduction | 13 | 19,800 | 6,000 |');
  assert.equal(many.figures.find(f=>f.key==='depreciation'),undefined);assert.ok(many.unread.includes('depreciation'));
  assert.equal(sc('| 13 | Depreciation and section 179 expense deduction | 13 | 19,800 |').figures.find(f=>f.key==='depreciation').amount,19800);
});
test('Follow-up from review of #115: a minus set apart from the amount or after the dollar sign is a loss',async()=>{
  const {signs}=await import('../lib/taxForms.ts');
  const t=n=>['Form 1120-S U.S. Income Tax Return for an S Corporation','For calendar year 2025',`21 Ordinary business income (loss) 21 ${n}`].join('\n');
  for(const n of ['- $12,500','-  $12,500','- 12,500','$-12,500','$ -12,500','$ - 12,500','\u2212 $12,500','| - $12,500 |','(- $12,500)'])
    assert.equal(readTaxPages(doc(t(n)))[0].figures.find(f=>f.key==='income').amount,-12500,n);
  assert.equal(readTaxPages(doc(t('$12,500')))[0].figures.find(f=>f.key==='income').amount,12500,'a plain amount stays a gain');
  assert.equal(lineAmount(' . . . 21 - $8,500','21').amount,-8500,'lineAmount, used by the books check, reads it too');
  assert.equal(signs('Form 1120-S'),'Form 1120-S','a hyphen inside a word is not a sign');
  assert.equal(signs('line 16a-b'),'line 16a-b');
});
test('Follow-up from review of #115: a fiscal year whose dates sit in table cells is left for a person',()=>{
  for(const row of ['| For calendar year 2025 or tax year beginning | 07/01/2025 | ending | 06/30/2026 |','| tax year beginning | July 1, 2025 | , ending | June 30, 2026 |',
    'For calendar year 2025 or tax year beginning\n07/01/2025\nending 06/30/2026','| tax year beginning | 2025-07-01 | ending | 2026-06-30 |']){
    const page=['Form 1120-S U.S. Income Tax Return for an S Corporation',row,'| 21 | Ordinary business income (loss) | 21 | 12,500 |'].join('\n');
    assert.equal(pageYear(page),0,row);assert.deepEqual(readTaxPages(doc(page)),[],row);
  }
  assert.equal(pageYear('| For calendar year 2025 or tax year beginning | | , 2025, ending | | , 20 |'),2025,'blank fiscal cells on a calendar-year return');
});
