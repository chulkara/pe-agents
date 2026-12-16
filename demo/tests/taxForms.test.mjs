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
