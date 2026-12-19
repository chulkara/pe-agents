// Accounting as the checker: every check on fictional documents, passing and failing.
import test from 'node:test';import assert from 'node:assert/strict';
import {formTies,statementRows,statementTies,balanceTies,figureTies,bookTies,bankDeposits,bankTies,accountingTies,untied,TIE_RULES} from '../lib/ties.ts';
import {readTaxPages,taxRecastLines} from '../lib/taxForms.ts';
import {proposals,liveDecisions,tiesSeen} from '../lib/recastDraft.ts';
import {classifyDoc} from '../lib/drafting.ts';
import {suggestPlacement} from '../lib/dataRoom.ts';

const doc=(fileId,kind,...pages)=>({fileId,name:fileId+'.pdf',kind,pages:pages.map((text,i)=>({page:i+1,text}))});
const line=(fileId,year,field,amount,page=1,excerpt=String(amount))=>({year,field,label:field,amount,fileId,name:fileId+'.pdf',page,excerpt,confidence:'high'});

test('tax forms: receipts less returns, gross profit and ordinary income add up; a misread line does not',()=>{
  const page=(gp,income)=>['FICTIONAL SAMPLE','Form 1120-S U.S. Income Tax Return for an S Corporation','For calendar year 2025',
    '1a Gross receipts or sales 1a 2,000,000','1b Returns and allowances 1b 20,000','c Balance. Subtract line 1b from line 1a 1c 1,980,000',
    '2 Cost of goods sold (attach Form 1125-A) 2 900,000',`3 Gross profit. Subtract line 2 from line 1c 3 ${gp}`,
    '6 Total income (loss). Add lines 3 through 5 6 1,080,000','20 Total deductions. Add lines 7 through 19 20 880,000',`21 Ordinary business income (loss). Subtract line 20 from line 6 21 ${income}`].join('\n');
  const good=formTies(readTaxPages(doc('ret','tax',page('1,080,000','200,000'))));
  assert.deepEqual(good.map(t=>[t.what,t.ok]),[['Form 1120-S for 2025: receipts less returns',true],['Form 1120-S for 2025: gross profit',true],['Form 1120-S for 2025: ordinary business income',true]]);
  assert.match(good[1].detail,/^Balance \(gross receipts less returns\) \$1,980,000 less cost of goods sold \$900,000 is \$1,080,000, as line 3 shows\.$/);
  const bad=formTies(readTaxPages(doc('ret','tax',page('1,800,000','280,000'))));
  assert.deepEqual(bad.map(t=>t.ok),[true,false,false]);
  assert.match(bad[1].detail,/is \$1,080,000, but line 3 shows \$1,800,000\. A line may have been misread\./);
  assert.deepEqual(bad[1].pages,['ret#1']);
  // The totals are for checking only: not recast figures, and not listed as missing when a return leaves them out.
  const pages=readTaxPages(doc('ret','tax',page('1,080,000','200,000')));
  assert.ok(!taxRecastLines(pages).some(l=>/Total (income|deductions)/.test(l.label)));
  const short=readTaxPages(doc('r2','tax','Form 1120-S U.S. Income Tax Return for an S Corporation\nFor calendar year 2025\n1a Gross receipts or sales 1a 500,000'));
  assert.ok(!short[0].missing.some(m=>/Total/.test(m)));
});

test('tax forms: Schedule C gross profit and tentative profit',()=>{
  const t=['Schedule C (Form 1040) Profit or Loss From Business 2025','1 Gross receipts or sales 1 400,000','2 Returns and allowances 2 4,000','4 Cost of goods sold (from line 42) 4 150,000','5 Gross profit. Subtract line 4 from line 3 5 246,000',
    '7 Gross income. Add lines 5 and 6 7 246,000','28 Total expenses before expenses for business use of home. Add lines 8 through 27 28 180,000','29 Tentative profit or (loss). Subtract line 28 from line 7 29 66,000'].join('\n');
  const ties=formTies(readTaxPages(doc('sc','tax',t)));
  assert.deepEqual(ties.map(x=>[x.what,x.ok]),[['Schedule C (Form 1040) for 2025: gross profit',true],['Schedule C (Form 1040) for 2025: tentative profit',true]]);
  // With returns read, gross receipts no longer stand in for revenue (they would overstate it).
  assert.ok(!taxRecastLines(readTaxPages(doc('sc','tax',t))).some(l=>l.field==='revenue'));
});

const quickbooks=(other='38,000',net='212,000')=>['FICTIONAL SAMPLE, NOT REAL FINANCIAL DATA','Fictional Air LLC','Profit and Loss','January through December 2025',
  'Ordinary Income/Expense','Income','Service revenue 1,200,000','Installation revenue 800,000','Total Income 2,000,000',
  'Cost of Goods Sold','Equipment 700,000','Parts 300,000','Total COGS 1,000,000','Gross Profit 1,000,000',
  'Expense','Payroll Expenses','Wages 500,000','Payroll taxes 40,000','Total Payroll Expenses 540,000','Rent 60,000','Insurance 30,000','Vehicle (fuel and repairs) 45,000','Other '+other,'Depreciation 40,000','Interest 20,000','Total Expense 773,000',
  'Net Ordinary Income 227,000','Other Income/Expense','Other Income','Interest income 3,000','Total Other Income 3,000','Other Expense','Penalties 18,000','Total Other Expense 18,000','Net Other Income -15,000',
  'Net Income '+net].join('\n');

test('statements: items add up to totals, and results follow from them, line by line and column by column',()=>{
  const ok=statementTies(doc('pl25','pl',quickbooks()));
  assert.ok(ok.length>=9,ok.map(t=>t.what).join('\n'));
  assert.deepEqual(ok.filter(t=>!t.ok).map(t=>t.detail),[]);
  assert.ok(ok.every(t=>t.year===2025));
  assert.match(ok.find(t=>/Net Income”$/.test(t.what)).detail,/“Net Ordinary Income” plus “Net Other Income” is \$212,000/);
  // One expense misread: Total Expense no longer adds up, and only that total and what follows from it fail.
  const bad=statementTies(doc('pl25','pl',quickbooks('83,000')));
  assert.deepEqual(bad.filter(t=>!t.ok).map(t=>t.what),['pl25.pdf, page 1: “Total Expense”']);
  assert.match(bad.find(t=>!t.ok).detail,/The 7 lines above add up to \$818,000, but “Total Expense” shows \$773,000\./);
  const wrongNet=statementTies(doc('pl25','pl',quickbooks('38,000','221,000')));
  assert.deepEqual(wrongNet.filter(t=>!t.ok).map(t=>t.what),['pl25.pdf, page 1: “Net Income”']);
  // Two years side by side, with a percent column, a dash-free header row and a note in brackets.
  const two=['Profit and loss 2024 2025','Income','Service 900,000 1,000,000 50.0%','Install 600,000 700,000 41.2%','Total income 1,500,000 1,700,000','Cost of goods sold 700,000 800,000','Gross profit 800,000 900,000','Expenses','Payroll 500,000 520,000','Legal 30,000 70,000 (40,000 one-time settlement)','Total expenses 530,000 590,000','Net income 270,000 310,000'].join('\n');
  const t2=statementTies(doc('two','pl',two));
  assert.ok(t2.length>=4);assert.ok(t2.every(t=>t.ok),t2.map(t=>t.detail).join('\n'));
  assert.equal(t2[0].year,0,'two years on the page: no single year');
  assert.deepEqual(statementRows(doc('two','pl',two))[0].amounts,[],'a heading of years is not a row of amounts');
});

test('statements without totals: net income is gross profit less the lines between (the sample P&L layout)',()=>{
  const t=['FICTIONAL SAMPLE, NOT REAL FINANCIAL DATA','Fictional Heating LLC, Profit and loss, January to December 2025','Revenue, service and installation   2,600,000','Cost of goods sold (equipment and parts)   1,300,000','Gross profit   1,300,000','Operating expenses','Payroll   700,000','Legal and professional fees   46,000 (40,000 one-time settlement)','Other operating expenses   251,000','Depreciation   46,000','Interest expense   14,000','Net income before tax   243,000'].join('\n');
  const ties=statementTies(doc('pl','pl',t));
  assert.deepEqual(ties.map(x=>x.ok),[true,true]);
  assert.match(ties[1].detail,/“Gross profit” less the 5 lines between is \$243,000/);
  assert.deepEqual(statementTies(doc('pl','pl',t.replace('243,000','283,000'))).map(x=>x.ok),[true,false]);
});

test('balance sheets balance; Schedule L too; a statement that does not balance is flagged',()=>{
  const bs=(eq)=>['Fictional Air LLC Balance Sheet','As of December 31, 2025','ASSETS','Current Assets','Checking 150,000','Accounts receivable 250,000','Total Current Assets 400,000','Fixed Assets','Vehicles 300,000','Accumulated depreciation (120,000)','Total Fixed Assets 180,000','TOTAL ASSETS 580,000',
    'LIABILITIES & EQUITY','Liabilities','Accounts payable 90,000','Line of credit 110,000','Total Liabilities 200,000','Equity','Retained earnings 300,000','Owner contributions '+eq,'Total Equity '+(eq==='80,000'?'380,000':'390,000'),'TOTAL LIABILITIES & EQUITY '+(eq==='80,000'?'580,000':'590,000')].join('\n');
  const good=[...statementTies(doc('bs','balance',bs('80,000'))),...balanceTies(doc('bs','balance',bs('80,000')))];
  assert.ok(good.length>=6);assert.ok(good.every(t=>t.ok),good.filter(t=>!t.ok).map(t=>t.detail).join('\n'));
  const bal=balanceTies(doc('bs','balance',bs('90,000')));
  assert.deepEqual(bal.map(t=>t.ok),[false]);
  assert.match(bal[0].detail,/“TOTAL ASSETS” is \$580,000, but “TOTAL LIABILITIES & EQUITY” is \$590,000\. The balance sheet does not balance\./);
  const schedL=['Form 1120-S (2025) Page 4','Schedule L Balance Sheets per Books','15 Total assets 410,000 450,000','21 Mortgages, notes, bonds payable 100,000 90,000','27 Total liabilities and shareholders\' equity 410,000 450,000'].join('\n');
  assert.deepEqual(balanceTies(doc('ret','tax',schedL)).map(t=>[t.ok,t.year]),[[true,2025]]);
});

test('figures the model proposed: the amount must be on the line it claims to be',()=>{
  const d=doc('pl25','pl',quickbooks());
  const ties=figureTies([line('pl25',2025,'revenue',2000000),line('pl25',2025,'netIncome',227000),line('pl25',2025,'cogs',1000000)],[d]);
  assert.deepEqual(ties.map(t=>[t.what,t.ok]),[['Revenue for 2025, pl25.pdf page 1',true],['Net income for 2025, pl25.pdf page 1',false],['Cost of goods sold for 2025, pl25.pdf page 1',true]]);
  assert.match(ties[1].detail,/The model proposed \$227,000, but the statement’s “Net Income” line shows \$212,000 for 2025\./);
  assert.deepEqual(ties[1].fields,[{year:2025,field:'netIncome'}]);
  // A single revenue line, when that is all there is, is the revenue; one of several is not.
  assert.equal(figureTies([line('pl25',2025,'revenue',1200000)],[d])[0].ok,false,'a line above the total is not the total');
});

test('the return against the books: within 2%, or explained by depreciation or Schedule M-1; otherwise to a person',()=>{
  const docs=[doc('pl','pl','x'),doc('tax','tax','Form 1120-S (2024) Page 5\nSchedule M-1 Reconciliation of Income (Loss) per Books With Income (Loss) per Return\n1 Net income (loss) per books 1 300,000\n8 Income (loss) (Schedule K, line 18). Subtract line 7 from line 6 8 250,000')];
  const L=(...xs)=>xs.map(([f,y,field,a])=>line(f,y,field,a));
  const within=bookTies(L(['pl',2025,'netIncome',243000],['tax',2025,'taxIncome',239000]),docs);
  assert.deepEqual(within.map(t=>[t.what,t.ok]),[['Net income against ordinary business income',true]]);
  const dep=bookTies(L(['pl',2025,'netIncome',200000],['pl',2025,'depreciation',40000],['tax',2025,'taxIncome',180000],['tax',2025,'depreciation',60000]),docs);
  assert.equal(dep[0].ok,true);assert.match(dep[0].detail,/Depreciation explains it: \$40,000 in the books and \$60,000 on the return/);
  const m1=bookTies(L(['pl',2024,'netIncome',300000],['tax',2024,'taxIncome',250000]),docs);
  assert.equal(m1[0].ok,true);assert.match(m1[0].detail,/Schedule M-1\) starts from the same \$300,000 net income per books and ends at \$250,000 \(tax\.pdf, page 1\)/);
  const no=bookTies(L(['pl',2023,'netIncome',300000],['tax',2023,'taxIncome',250000],['pl',2023,'revenue',2000000],['tax',2023,'revenue',2300000],['pl',2023,'ownerSalary',150000],['tax',2023,'taxOfficerComp',150000]),docs);
  assert.deepEqual(no.map(t=>[t.what,t.ok]),[['Revenue against gross receipts on the return',false],['Net income against ordinary business income',false],['Owner salary against officer compensation',true]]);
  assert.match(no[1].detail,/^The two differ by 16\.7% \(\$300,000 against \$250,000\), and no known difference explains it\.$/);
});

const stmt=(m,amount,acct='4321')=>`FICTIONAL BANK, NOT A REAL ACCOUNT\nAccount number XXXX${acct}\nStatement period ${m}/01/2025 - ${m}/28/2025\nBeginning balance 40,000.00\nDeposits and other credits 18 $${amount}\nWithdrawals and other debits 22 $150,000.00\nEnding balance 45,000.00`;
test('bank deposits: twelve months against revenue, within 90% to 130%; fewer months is a note, not a failure',()=>{
  const months=Array.from({length:12},(_,i)=>stmt(i+1,'175,000.00'));
  const b=doc('bank','bank',...months);
  const deps=bankDeposits(b);assert.equal(deps.length,12);assert.deepEqual([deps[0].year,deps[0].month,deps[0].account,deps[0].amount],[2025,1,'4321',175000]);
  const rev=[line('pl',2025,'revenue',2000000)],docs=[doc('pl','pl','x'),b];
  const ok=bankTies(rev,docs);assert.deepEqual(ok.map(t=>t.ok),[true]);assert.match(ok[0].detail,/Deposits across 12 statements total \$2,100,000, 105% of revenue \(\$2,000,000\)\./);
  const low=bankTies([line('pl',2025,'revenue',2600000)],docs);assert.equal(low[0].ok,false);assert.match(low[0].detail,/81% of revenue.*less than the 90% expected/);
  assert.deepEqual(low[0].fields,[{year:2025,field:'revenue'}]);
  const high=bankTies([line('pl',2025,'revenue',1500000)],docs);assert.match(high[0].detail,/140% of revenue.*more than the 130% expected/);
  const part=bankTies(rev,[doc('pl','pl','x'),doc('bank','bank',...months.slice(0,7))]);
  assert.deepEqual([part[0].ok,part[0].detail],[null,'Bank statements cover 7 of 12 months. Add the rest to check deposits against revenue.']);
  // The same month twice (a statement uploaded twice) counts once; a second account counts on its own.
  // Every page is read; the very same page twice is counted once by the check itself (eighth review of #116).
  assert.equal(bankDeposits(doc('b2','bank',stmt(1,'10.00'),stmt(1,'10.00'),stmt(1,'5.00','9999'))).length,3);
  assert.ok(TIE_RULES.label.includes('90% to 130%'));
});

test('what does not tie goes to a person: the proposals it touches are marked, and documents are classified for the checks',()=>{
  assert.equal(classifyDoc('Fictional bank statement March 2025.pdf'),'bank');
  assert.equal(classifyDoc('Balance sheet 2025.pdf'),'balance');
  assert.equal(classifyDoc('Profit and loss and balance sheet 2025.pdf'),'pl');
  const d=doc('pl25','pl',quickbooks('83,000'));
  const lines=[line('pl25',2025,'revenue',2000000),line('pl25',2025,'netIncome',212000),line('tax',2025,'taxIncome',211000)];
  const ties=accountingTies(lines,[d,doc('tax','tax','x')],[2025]);
  const props=proposals(lines,[d]);
  const flagged=props.filter(p=>untied(p,ties).length).map(p=>p.field);
  assert.deepEqual(flagged,['revenue','netIncome'],'both figures come from a page whose expenses do not add up');
  const clean=accountingTies(lines,[doc('pl25','pl',quickbooks()),doc('tax','tax','x')],[2025]);
  assert.deepEqual(proposals(lines,[d]).filter(p=>untied(p,clean).length),[]);
  assert.ok(clean.every(t=>t.ok!==false));
  assert.deepEqual(accountingTies(lines,[doc('pl25','pl',quickbooks())],[2024]).filter(t=>t.year===2025),[],'other years are left out');
});

test('review of #116: year columns, blank cells, duplicate statements, Schedule M-1 that does not reach the return, every page cited',()=>{
  // A comparative P&L: the 2025 proposal must be in the 2025 column.
  const cmp=doc('cmp','pl',['| | 2025 | 2024 |','| Total income | 110,000 | 90,000 |','| Net income | 20,000 | 15,000 |'].join('\n'));
  const f=figureTies([line('cmp',2025,'revenue',90000),line('cmp',2025,'netIncome',20000)],[cmp]);
  assert.deepEqual(f.map(t=>t.ok),[false,true]);
  assert.match(f[0].detail,/“Total income” line shows \$110,000 for 2025/);
  // Several columns and no year heading: a person checks which column is the year.
  const bare=doc('bare','pl',['Income','Total income 110,000 90,000'].join('\n'));
  const fb=figureTies([line('bare',2025,'revenue',110000)],[bare]);
  assert.equal(fb[0].ok,false);assert.match(fb[0].detail,/has 2 columns and the page does not say which is 2025/);
  // Blank cells keep their column: a 2024 sale does not add up to a 2025 total.
  const blank=doc('bl','pl',['| | 2024 | 2025 |','| Income | | |','| Sale | 10,000 | |','| Total income | | 10,000 |'].join('\n'));
  assert.deepEqual(statementTies(blank).map(t=>t.ok),[false]);
  // In plain text, a row with fewer amounts than the year columns is not lined up, so it is not summed.
  const short=doc('sh','pl',['Profit and loss 2024 2025','Income','Sale 10,000','Total income 10,000'].join('\n'));
  assert.deepEqual(statementTies(short).map(t=>t.ok),[false],'not summed, and shown to a person (Codex GitHub review)');
  // The same twelve statements uploaded twice count once; two copies that disagree go to a person.
  const months=Array.from({length:12},(_,i)=>stmt(i+1,'5,000.00'));
  const docs=[doc('pl','pl','x'),doc('b1','bank',...months),doc('b2','bank',...months)];
  const once=bankTies([line('pl',2025,'revenue',120000)],docs);
  assert.deepEqual(once.map(t=>[t.ok,t.detail.slice(0,59)]),[[false,'Deposits across 12 statements total $60,000, 50% of revenue']]);
  const conflict=bankTies([line('pl',2025,'revenue',60000)],[...docs,doc('b3','bank',stmt(3,'9,000.00'))]);
  assert.deepEqual(conflict.map(t=>[t.what,t.ok]),[['Two statements for an account ending 4321, Mar 2025',false],['Bank deposits for 2025 against revenue',true]]);
  // Schedule M-1 that starts from the books but does not reach the return explains nothing.
  const m1=doc('tax','tax','Form 1120-S (2025) Page 5\n1 Net income (loss) per books 1 100,000\n8 Income (loss) (Schedule K, line 18). Subtract line 7 from line 6 8 120,000');
  const b=bookTies([line('pl',2025,'netIncome',100000),line('tax',2025,'taxIncome',200000)],[doc('pl','pl','x'),m1]);
  assert.equal(b[0].ok,false);
  // Assets, liabilities and equity on three pages: all three are cited.
  const three=doc('bs3','balance','TOTAL ASSETS 500,000','Total Liabilities 200,000','Total Equity 300,000');
  assert.deepEqual(balanceTies(three)[0].cites.map(c=>c.page),[1,2,3]);
  // File names with hyphens; bank statements are bank statements first, in the data room too.
  assert.equal(classifyDoc('bank-statement-year-to-date.pdf',['Profit and loss statements']),'bank');
  assert.deepEqual(suggestPlacement('Bank statement - equipment reserve.pdf'),{folder:'Financials',tier:'After LOI'});
});

test('review of #116: a line accepted in bulk that newly fails a check waits for a fresh decision',()=>{
  const lines=[line('pl25',2025,'revenue',2000000)],d=doc('pl25','pl',quickbooks());
  const before=proposals(lines,[d]).map(p=>({...p,ties:[]}));
  const dec={[before[0].id]:{decision:'accept',seen:tiesSeen(before[0])}};
  assert.equal(Object.keys(liveDecisions(before,dec)).length,1);
  // A year of bank statements arrives and the revenue no longer ties.
  const after=before.map(p=>({...p,ties:['2025: Bank deposits for 2025 against revenue']}));
  assert.deepEqual(liveDecisions(after,dec),{},'the bulk acceptance no longer counts');
  const again={[after[0].id]:{decision:'accept',seen:tiesSeen(after[0])}};
  assert.equal(Object.keys(liveDecisions(after,again)).length,1,'a decision made with the failure showing counts');
});

test('seventh review of #116: a total that looks like a year, account statements by any name, two banks with the same digits, a changed failure',()=>{
  // "Total income 2025" is $2,025 on an account line; the $1,999 revenue proposal does not tie.
  const p=doc('yr','pl',['Fictional Air LLC Profit and loss','January to December 2025','Income','Sales 1,999','Other income 26','Total income 2025'].join('\n'));
  const rows=statementRows(p);
  assert.deepEqual(rows.find(r=>r.label==='Total income').amounts,[2025]);
  assert.deepEqual(rows.find(r=>/January/.test(r.label)).amounts,[],'a date heading keeps its year');
  assert.deepEqual(statementTies(p).map(t=>t.ok),[true]);
  const f=figureTies([line('yr',2025,'revenue',1999)],[p]);
  assert.equal(f[0].ok,false);assert.match(f[0].detail,/“Total income” line shows \$2,025 for 2025/);
  // Account statements by any usual name are bank statements: read by code, never by the model, shared after LOI.
  for(const n of ['Checking Account Statement - Year-to-date.pdf','Savings statement March 2025.pdf','Fictional Bank statements 2025.pdf','Business account statement - Equipment Reserve.pdf'])
    assert.equal(classifyDoc(n,['Profit and loss statements']),'bank',n);
  assert.deepEqual(suggestPlacement('Checking Account Statement - Equipment Reserve.pdf'),{folder:'Financials',tier:'After LOI'});
  // Two banks, both accounts ending 4321, $5,000 a month each: not merged; a person says whether they are two accounts.
  const bank=(name,m)=>`${name}, NOT A REAL BANK\nAccount number XXXX4321\nStatement period ${m}/01/2025 - ${m}/28/2025\nDeposits and other credits 4 $5,000.00`;
  const docs=[doc('pl','pl','x'),doc('a','bank',...Array.from({length:12},(_,i)=>bank('FICTIONAL FIRST',i+1))),doc('b','bank',...Array.from({length:12},(_,i)=>bank('FICTIONAL SECOND',i+1)))];
  const t=bankTies([line('pl',2025,'revenue',120000)],docs);
  assert.equal(t.filter(x=>/^Two statements/.test(x.what)).length,12);
  assert.ok(t.filter(x=>/^Two statements/.test(x.what)).every(x=>x.ok===false&&x.fields[0].field==='revenue'));
  // The same failure title with a different finding needs a fresh decision.
  const pr={id:'p1',ties:['2025: Bank deposits for 2025 against revenue']};
  const at50={...pr,tieKey:'bank:2025=Deposits … 50% of revenue'},at20={...pr,tieKey:'bank:2025=Deposits … 20% of revenue'};
  assert.equal(Object.keys(liveDecisions([at20],{p1:{decision:'accept',seen:tiesSeen(at50)}})).length,0);
  assert.equal(Object.keys(liveDecisions([at50],{p1:{decision:'accept',seen:tiesSeen(at50)}})).length,1);
});
test('an account line with "(loss)" keeps a year-like amount',()=>{
  assert.deepEqual(statementRows(doc('x','pl','Net income (loss) 2025')).at(-1).amounts,[2025]);
  assert.deepEqual(statementRows(doc('x','pl','Profit and loss 2024 2025'))[0].amounts,[]);
});

test('eighth review of #116: "Total income for the period 2025" is an amount; two banks bundled in one PDF go to a person',()=>{
  const p=doc('yr2','pl',['Fictional Air LLC Profit and loss','January to December 2025','Income','Sales 1,999','Other income 26','Total income for the period 2025'].join('\n'));
  assert.deepEqual(statementRows(p).find(r=>/^Total income/.test(r.label)).amounts,[2025]);
  assert.equal(figureTies([line('yr2',2025,'revenue',1999)],[p])[0].ok,false);
  assert.deepEqual(statementRows(doc('h','pl','Income statement for the period ended December 31, 2025'))[0].amounts,[],'a title keeps its year');
  const bank=(name,m)=>`${name}, NOT A REAL BANK\nAccount number XXXX4321\nStatement period ${m}/01/2025 - ${m}/28/2025\nDeposits and other credits 4 $5,000.00`;
  const pages=[...Array.from({length:12},(_,i)=>bank('FICTIONAL FIRST',i+1)),...Array.from({length:12},(_,i)=>bank('FICTIONAL SECOND',i+1))];
  const t=bankTies([line('pl',2025,'revenue',60000)],[doc('pl','pl','x'),doc('both','bank',...pages)]);
  const amb=t.filter(x=>/^Two statements/.test(x.what));
  assert.equal(amb.length,12);assert.ok(amb.every(x=>x.ok===false&&x.fields[0].field==='revenue'));
  // The same statement page twice in one PDF still counts once, with no question.
  const twice=bankTies([line('pl',2025,'revenue',60000)],[doc('pl','pl','x'),doc('dup','bank',...Array.from({length:12},(_,i)=>bank('FICTIONAL FIRST',i+1)),bank('FICTIONAL FIRST',1))]);
  assert.deepEqual(twice.map(x=>x.ok),[true]);
});

test('Codex review of #116: structure decides what a total covers; unread lines, unaligned columns, per-account coverage and every conflicting statement go to a person',()=>{
  // A total covers the lines since the last total, never whichever set happens to add up.
  const p=doc('st','pl',['Sales 100,000','Total income 100,000','Rent 20,000','Payroll 30,000','Total expenses 150,000'].join('\n'));
  const t=statementTies(p);
  assert.deepEqual(t.map(x=>x.ok),[true,false]);assert.match(t[1].detail,/The 2 lines above add up to \$50,000, but “Total expenses” shows \$150,000/);
  // Returns and cost of goods sold printed but unreadable: the arithmetic is not certified.
  const ret=['Form 1120-S U.S. Income Tax Return for an S Corporation','For calendar year 2025','1a Gross receipts or sales 1a 2,000,000','b Returns and allowances (illegible)','c Balance. Subtract line 1b from line 1a 1c 2,000,000','2 Cost of goods sold (smudged)','3 Gross profit. Subtract line 2 from line 1c 3 2,000,000'].join('\n');
  const ft=formTies(readTaxPages(doc('ret','tax',ret)));
  assert.deepEqual(ft.map(x=>x.ok),[false,false]);assert.match(ft[1].detail,/cost of goods sold line is printed but could not be read/);
  // A comparative balance sheet whose totals fill one column of two: not a pass.
  const bs=doc('bs','balance',['Balance sheet 2024 2025','TOTAL ASSETS 500,000','TOTAL LIABILITIES & EQUITY 500,000'].join('\n'));
  assert.deepEqual(balanceTies(bs).map(x=>x.ok),[false]);
  // Two accounts, six months each, do not make a year.
  const st=(acct,m)=>`FICTIONAL BANK, NOT A REAL ACCOUNT\nAccount number XXXX${acct}\nStatement period ${m}/01/2025 - ${m}/28/2025\nDeposits and other credits 4 $10,000.00`;
  const half=[doc('pl','pl','x'),doc('a','bank',...[1,2,3,4,5,6].map(m=>st('1111',m))),doc('b','bank',...[7,8,9,10,11,12].map(m=>st('2222',m)))];
  const cov=bankTies([line('pl',2025,'revenue',120000)],half);
  assert.deepEqual(cov.map(x=>x.ok),[null]);assert.match(cov[0].detail,/6 of 12 months for the account ending 1111 and 6 of 12 months for the account ending 2222/);
  // A third different statement for the same account and month joins the question and changes it.
  const v=(n,amt)=>`FICTIONAL BANK ${n}\nAccount number XXXX4321\nStatement period 3/01/2025 - 3/28/2025\nDeposits and other credits 4 $${amt}`;
  const two=bankTies([],[doc('c','bank',v('A','5,000.00'),v('B','9,000.00'))]),three=bankTies([],[doc('c','bank',v('A','5,000.00'),v('B','9,000.00'),v('C','100,000.00'))]);
  const q2=two.find(x=>/statements for/.test(x.what)),q3=three.find(x=>/statements for/.test(x.what));
  assert.equal(q3.what,'3 statements for an account ending 4321, Mar 2025');assert.equal(q3.cites.length,3);
  assert.notEqual(q2.detail,q3.detail,'so an earlier decision no longer holds');assert.match(q3.detail,/\$5,000, \$9,000 and \$100,000/);
});

test('Codex GitHub review (round 2) of #116: revenue lines without a total, unaligned operands, a failing balance sheet holds the year',()=>{
  const parts=doc('pt','pl',['Fictional Air LLC Profit and loss','January to December 2025','Sales service 100,000','Sales installations 200,000','Net income 50,000'].join('\n'));
  const f=figureTies([line('pt',2025,'revenue',100000)],[parts]);
  assert.equal(f[0].ok,false);assert.match(f[0].detail,/2 revenue lines .* and no total, so \$100,000 may be only part of it/);
  const un=doc('un','pl',['Profit and loss 2024 2025','Income','Sales 100,000','Total income 100,000 100,000'].join('\n'));
  const st=statementTies(un);
  assert.deepEqual(st.map(t=>t.ok),[false]);assert.match(st[0].detail,/do not fill them/);
  assert.equal(untied({year:2025,field:'revenue',citation:{fileId:'un',page:1}},st).length,1,'proposals from that page wait for a person');
  const bs=doc('bs','balance',['Fictional Air LLC Balance Sheet','As of December 31, 2025','TOTAL ASSETS 500,000','TOTAL LIABILITIES & EQUITY 400,000'].join('\n'));
  const ties=accountingTies([line('pl',2025,'revenue',1000000)],[doc('pl','pl','x'),bs],[2025]);
  const props=[{year:2025,field:'revenue',citation:{fileId:'pl',page:1}},{year:2024,field:'revenue',citation:{fileId:'pl',page:1}}];
  assert.deepEqual(props.map(p=>untied(p,ties).length),[1,0],'the failing 2025 balance sheet holds 2025 proposals only');
});

test('Codex GitHub review (round 3) of #116: a failed subtotal holds the whole statement; new bank evidence voids a decision; a named balance sheet is one',async()=>{
  const {tieKeyOf}=await import('../lib/ties.ts');
  const multi=doc('mp','pl','Gross profit 60,000','Expenses\nRent 20,000\nPayroll 10,000\nTotal expenses 20,000','Net income 40,000');
  const ties=accountingTies([line('mp',2025,'netIncome',40000,3)],[multi],[2025]);
  assert.equal(untied({year:2025,field:'netIncome',citation:{fileId:'mp',page:3}},ties).length,1,'net income on page 3 waits for the failed total on page 2');
  const st=(acct,m)=>`FICTIONAL BANK, NOT A REAL ACCOUNT\nAccount number XXXX${acct}\nStatement period ${m}/01/2025 - ${m}/28/2025\nDeposits and other credits 4 $5,000.00`;
  const k=acct=>tieKeyOf(bankTies([line('pl',2025,'revenue',120000)],[doc('pl','pl','x'),doc('b'+acct,'bank',...Array.from({length:12},(_,i)=>st(acct,i+1)))]).filter(t=>t.ok===false));
  assert.notEqual(k('1111'),k('2222'),'other statements, same finding: a fresh decision');
  for(const [n,titles] of [['Balance sheet year-to-date.pdf',[]],['Balance sheet 2025.pdf',['Profit and loss statements']]])assert.equal(classifyDoc(n,titles),'balance',n);
  assert.equal(classifyDoc('Profit and loss and balance sheet 2025.pdf'),'pl','a combined statement is read as a P&L');
});
test('Follow-up from review of #116: a tax form that does not add up holds that year\'s proposals, not other years\'',()=>{
  const page=['FICTIONAL SAMPLE','Form 1120-S U.S. Income Tax Return for an S Corporation','For calendar year 2025',
    '1a Gross receipts or sales 1a 2,000,000','1b Returns and allowances 1b 20,000','c Balance. Subtract line 1b from line 1a 1c 1,980,000',
    '2 Cost of goods sold (attach Form 1125-A) 2 900,000','3 Gross profit. Subtract line 2 from line 1c 3 1,800,000'].join('\n');
  const ties=accountingTies([line('pl25',2025,'revenue',1980000),line('pl24',2024,'revenue',1700000)],[doc('ret','tax',page)]);
  const failed=ties.filter(t=>t.kind==='form'&&t.ok===false);
  assert.equal(failed.length,1);assert.equal(failed[0].wholeYear,true);
  assert.equal(untied({year:2025,field:'revenue',citation:{fileId:'pl25',page:1}},ties).length,1,'a 2025 figure from the P&L waits for a person');
  assert.equal(untied({year:2024,field:'revenue',citation:{fileId:'pl24',page:1}},ties).length,0,'2024 is not held');
});
test('Follow-ups from review of #116: income taxes are an expense, and each statement in one PDF is checked on its own',()=>{
  // Operating income 100,000 less income taxes 21,000 is a net income of 79,000.
  const taxed=['FICTIONAL SAMPLE','Profit and Loss','January through December 2025','Income','Service 300,000','Total Income 300,000','Expense','Wages 200,000','Total Expense 200,000',
    'Operating Income 100,000','Income taxes 21,000','Net Income 79,000'].join('\n');
  const t=statementTies(doc('tx','pl',taxed));
  assert.deepEqual(t.filter(x=>!x.ok).map(x=>x.detail),[],'income taxes are taken away, not added');
  assert.ok(t.some(x=>/Net Income”$/.test(x.what)&&x.ok));
  const provision=taxed.replace('Income taxes 21,000','Provision for income taxes 21,000');
  assert.deepEqual(statementTies(doc('tx','pl',provision)).filter(x=>!x.ok).map(x=>x.detail),[]);
  // A 2024 statement on page 1 and a 2025 statement on page 2 of the same file: neither borrows the other's lines.
  const year=(y,a,b)=>['FICTIONAL SAMPLE','Profit and Loss',`January through December ${y}`,'Income',`Service ${a}`,'Total Income '+a,'Expense',`Wages ${b}`,'Total Expense '+b,
    'Net Ordinary Income '+(Number(a.replace(/,/g,''))-Number(b.replace(/,/g,''))).toLocaleString('en-US'),'Net Income '+(Number(a.replace(/,/g,''))-Number(b.replace(/,/g,''))).toLocaleString('en-US')].join('\n');
  const both=statementTies(doc('two','pl',year(2024,'250,000','180,000'),year(2025,'300,000','200,000')));
  assert.deepEqual(both.filter(x=>!x.ok).map(x=>x.what+': '+x.detail),[]);
  assert.deepEqual([...new Set(both.map(x=>x.year))].sort(),[2024,2025]);
});
test('Codex review of #125: tax-exempt income is income, income before taxes is a result, and an amount like 2024 is not a new statement',()=>{
  const st=(...lines)=>statementTies(doc('s','pl',['FICTIONAL SAMPLE','Profit and Loss','January through December 2025',...lines].join('\n')));
  const exempt=st('Income','Service 300,000','Total Income 300,000','Expense','Wages 200,000','Total Expense 200,000','Operating Income 100,000','Tax-exempt interest income 1,000','Net Income 101,000');
  assert.deepEqual(exempt.filter(x=>!x.ok).map(x=>x.detail),[],'tax-exempt interest income is added');
  const before=st('Income','Service 300,000','Total Income 300,000','Expense','Wages 200,000','Total Expense 200,000','Operating Income 100,000','Income before income taxes 100,000','Income taxes 21,000','Net Income 79,000');
  assert.deepEqual(before.filter(x=>!x.ok).map(x=>x.detail),[],'income before income taxes is a step, not a line to add');
  const benefit=st('Income','Service 100,000','Total Income 100,000','Expense','Wages 200,000','Total Expense 200,000','Operating Income -100,000','Income tax benefit 21,000','Net Income -79,000');
  assert.deepEqual(benefit.filter(x=>!x.ok).map(x=>x.detail),[],'an income tax benefit is added');
  // One 2025 statement over two pages; the second page has an amount that reads like a year.
  const p1=['FICTIONAL SAMPLE','Profit and Loss','January through December 2025','Income','Service 100,000','Total Income 100,000','Expense','Wages 20,000'].join('\n');
  const p2=['Rent 2024','Total Expense 22,024','Net Income 77,976'].join('\n');
  const two=statementTies(doc('c','pl',p1,p2));
  assert.deepEqual(two.filter(x=>!x.ok).map(x=>x.what+': '+x.detail),[],'a continuation page keeps its lines');
});
