// Accounting as the checker (Dec 16). Code checks that the figures tie: a tax form's lines add up, a statement's items
// add up to its totals and results, the balance sheet balances, the return agrees with the books apart from known
// differences, a figure the model proposed is the line it claims to be, and bank deposits roughly match revenue. The
// model does not have to be right every time: when a figure does not tie, the arithmetic says so and a person decides.
// Every amount shown here has its document and page. Nothing here sends anything anywhere.
import type {ExtractedLine,RecastField,DocInput,DocKind} from './drafting.ts';
import type {Citation} from './recastDraft.ts';
import {readTaxPages,lineAmount,pageYear,formName,type TaxPage,type TaxFigure,type TaxKey} from './taxForms.ts';

/** A check: tied (true), does not tie (false), or cannot be checked yet (null, with what is missing). `pages` and
 *  `fields` say which proposed figures a failed check sends to a person. */
export type Tie={id:string;kind:'form'|'statement'|'balance'|'books'|'figure'|'bank';year:number;ok:boolean|null;what:string;detail:string;cites:Citation[];pages:string[];fields:{year:number;field:RecastField}[]};

/** The named limits, so the attorney, a lender or a buyer can see them and they change in one place. */
export const TIE_RULES={
  books:0.02,bankLow:0.9,bankHigh:1.3,
  label:'Statements and returns agree within 2%, or within 2% once depreciation is set aside, or the return’s own reconciliation starts from the same net income. A year of bank deposits is 90% to 130% of revenue. Totals add up to the dollar, allowing for rounding.',
};
type Doc=Pick<DocInput,'fileId'|'name'|'kind'|'pages'>;

export const usd=(n:number)=>(n<0?'-$':'$')+Math.abs(Math.round(n)).toLocaleString('en-US');
const key=(s:string)=>s.toLowerCase().replace(/&/g,' and ').replace(/[’']/g,'').replace(/^\d{1,2}[a-c]?\s+/,'').replace(/[^a-z0-9 ]+/g,' ').replace(/\s+/g,' ').trim();
const near=(a:number,b:number,tol=1)=>Math.abs(a-b)<=tol;
const pct=(a:number,b:number)=>Math.round(Math.abs(a-b)/Math.abs(a||1)*1000)/10;
const tid=(...parts:(string|number)[])=>parts.join(':');

// ── Tax forms: the lines of page one add up ────────────────────────────────────────────────────
const figCite=(f:TaxFigure):Citation=>({fileId:f.fileId,name:f.name,page:f.page,excerpt:f.excerpt});
const lineOf=(f:TaxFigure)=>f.line?`line ${f.line}`:`“${f.label.toLowerCase()}”`;
export function formTies(pages:TaxPage[]):Tie[]{
  const out:Tie[]=[];
  for(const tp of pages){
    const f=(k:TaxKey)=>tp.figures.find(x=>x.key===k),where=`${formName(tp.form)} for ${tp.year}`,page=`${tp.fileId}#${tp.page}`;
    // parts: [sign, figure]; a blank line counts as zero only where the form allows it (returns, cost of goods sold).
    const check=(name:string,parts:[1|-1,TaxFigure|undefined,boolean?][],result:TaxFigure|undefined)=>{
      if(!result||parts.some(([,x,optional])=>!x&&!optional))return;
      const used=parts.filter((p):p is [1|-1,TaxFigure,boolean?]=>!!p[1]),sum=used.reduce((n,[s,x])=>n+s*x.amount,0);
      const expr=used.map(([s,x],i)=>`${i?s<0?' less ':' plus ':''}${x.label.toLowerCase()} ${usd(x.amount)}`).join('');
      const ok=near(sum,result.amount);
      out.push({id:tid('form',tp.fileId,tp.page,name),kind:'form',year:tp.year,ok,what:`${where}: ${name}`,
        detail:ok?`${expr[0].toUpperCase()+expr.slice(1)} is ${usd(sum)}, as ${lineOf(result)} shows.`:`${expr[0].toUpperCase()+expr.slice(1)} is ${usd(sum)}, but ${lineOf(result)} shows ${usd(result.amount)}. A line may have been misread.`,
        cites:[figCite(result)],pages:[page],fields:[]});
    };
    const gr=f('grossReceipts'),ret=f('returns'),rev=f('revenue'),cogs=f('cogs'),gp=f('grossProfit');
    if(tp.form==='1120-S'||tp.form==='1065'){
      check('receipts less returns',[[1,gr],[-1,ret,true]],rev);
      check('gross profit',rev?[[1,rev],[-1,cogs,true]]:[[1,gr],[-1,ret,!ret],[-1,cogs,true]],gp);
      check('ordinary business income',[[1,f('totalIncome')],[-1,f('deductions')]],f('income'));
    }else if(tp.form==='Schedule C'){
      check('gross profit',[[1,gr],[-1,ret,true],[-1,cogs,true]],gp);
      check('tentative profit',[[1,f('grossIncome')],[-1,f('expenses')]],f('tentative'));
    }
  }
  return out;
}

// ── Statements: rows, items, totals and results ────────────────────────────────────────────────
export type Row={label:string;amounts:number[];fileId:string;name:string;page:number;raw:string;i:number};
const AMT=/^\(?-?\$?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,2})?\)?$/,YEAR=/^(?:19|20)\d\d$/;
const toAmount=(t:string)=>{const n=Number(t.replace(/[^\d.]/g,''));return /^\(.*\)$/.test(t)||t.startsWith('-')?-n:n;};
/** Each line of a statement as a label and the amounts at its end, one per column. Notes in brackets ("46,000 (40,000
 *  one-time settlement)") and percentages are not columns; a year is a heading, never an amount. */
export function statementRows(doc:Pick<Doc,'fileId'|'name'|'pages'>):Row[]{
  const out:Row[]=[];
  for(const p of doc.pages)for(const line of p.text.split('\n')){
    const raw=line.trim();if(!raw)continue;
    const tidy=(s:string)=>s.replace(/\((?=[^)]*\d)(?=[^)]*[A-Za-z])[^)]*\)/g,' ').replace(/-?\d+(?:\.\d+)?\s?%/g,' ').replace(/\$\s+/g,'$').replace(/\s+/g,' ').trim();
    const toks=raw.includes('|')?raw.split('|').map(tidy).filter(Boolean):tidy(raw).split(' ');
    const amounts:number[]=[];
    while(toks.length&&AMT.test(toks[toks.length-1])&&!YEAR.test(toks[toks.length-1]))amounts.unshift(toAmount(toks.pop()!));
    const label=toks.join(' ').replace(/[\s.:$]+$/,'').trim();
    if(!label)continue;
    out.push({label,amounts,fileId:doc.fileId,name:doc.name,page:p.page,raw:raw.slice(0,300),i:out.length});
  }
  return out;
}
const TOTAL=/^total\b/,RESULT=/^(gross (profit|margin)|net (ordinary |operating )?(income|profit|loss|earnings)|net other income|operating (income|profit))\b/;
const NET_OTHER=/^net other income\b/,GROSS=/^gross (profit|margin)\b/;
const REV=/^(total )?(income|revenues?|sales)\b/,COGS=/^(total )?(cost of goods sold|cogs|cost of sales|cost of revenue)\b/;
const plus=(l:string)=>/income|revenue|sales|gain/.test(l)&&!/expense|loss|cost/.test(l);
const rowCite=(r:Row):Citation=>({fileId:r.fileId,name:r.name,page:r.page,excerpt:r.raw});
/** Column by column, when every row has the same columns; null when they cannot be lined up. */
function columns(rows:{amounts:number[];sign:number}[],n:number){
  if(!rows.length||rows.some(r=>r.amounts.length!==n))return null;
  return Array.from({length:n},(_,c)=>rows.reduce((s,r)=>s+r.sign*r.amounts[c],0));
}
const showCols=(xs:number[])=>xs.map(usd).join(' and ');
/** The year a statement page is for: the one year it names, else the one in the file name. */
function rowYear(doc:Pick<Doc,'name'|'pages'>,page:number){
  const ys=(s:string)=>[...new Set([...s.matchAll(/\b20\d\d\b/g)].map(m=>Number(m[0])))];
  const p=ys(doc.pages.find(x=>x.page===page)?.text||'');if(p.length===1)return p[0];
  const n=ys(doc.name.replace(/[_-]/g,' '));return n.length===1?n[0]:0;
}

export function statementTies(doc:Doc):Tie[]{
  const rows=statementRows(doc),out:Tie[]=[],inTotal=new Set<number>();
  // Rounding to whole dollars can leave half a dollar a line.
  const push=(r:Row,what:string,expected:number[]|null,detailOk:string,detailNo:(e:number[])=>string,tol=1.5)=>{
    if(!expected)return;
    const ok=expected.every((e,c)=>near(e,r.amounts[c],tol));
    out.push({id:tid('statement',doc.fileId,r.page,r.i),kind:'statement',year:rowYear(doc,r.page),ok,what:`${doc.name}, page ${r.page}: ${what}`,
      detail:ok?detailOk:detailNo(expected),cites:[rowCite(r)],pages:[`${doc.fileId}#${r.page}`],fields:[]});
  };
  type Group={label:string;items:Row[];since:number};
  const stack:Group[]=[{label:'',items:[],since:0}];
  let pending:Row[]=[],lastMain:Row|null=null,side:Row|null=null;
  for(const r of rows){
    const k=key(r.label);
    if(!r.amounts.length){if(!TOTAL.test(k)&&!RESULT.test(k))stack.push({label:k,items:[],since:0});continue;}
    if(TOTAL.test(k)){
      const name=k.replace(/^total /,'');let at=-1;
      for(let i=stack.length-1;i>0;i--)if(stack[i].label===name){at=i;break;}
      const n=r.amounts.length,tol=(m:number)=>1+0.5*m;
      const sumOf=(items:Row[])=>columns(items.map(x=>({amounts:x.amounts,sign:1})),n);
      const fits=(items:Row[])=>{const s=sumOf(items);return !!s&&s.every((v,c)=>near(v,r.amounts[c],tol(items.length)));};
      let items:Row[];
      if(at>0){items=stack.slice(at).flatMap(g=>g.items);stack.length=at;}
      else{
        // No heading names this total: the items since the last total in this group, else the whole group.
        const top=stack[stack.length-1],seg=top.items.slice(top.since);
        items=fits(seg)||!fits(top.items)?seg:top.items;
        top.items=top.items.slice(0,top.items.length-items.length);
      }
      if(items.length){
        const s=sumOf(items);
        push(r,`“${r.label}”`,s,`The ${items.length} line${items.length===1?'':'s'} above add${items.length===1?'s':''} up to ${showCols(r.amounts)}, as “${r.label}” shows.`,
          e=>`The ${items.length} line${items.length===1?'':'s'} above add${items.length===1?'s':''} up to ${showCols(e)}, but “${r.label}” shows ${showCols(r.amounts)}.`,tol(items.length));
        for(const x of items)inTotal.add(x.i);
      }
      const top=stack[stack.length-1];top.items.push(r);top.since=top.items.length;pending.push(r);
      continue;
    }
    if(RESULT.test(k)){
      const n=r.amounts.length,open=pending.filter(x=>!inTotal.has(x.i));
      if(GROSS.test(k)){
        const before=rows.slice(0,r.i).filter(x=>x.amounts.length===n);
        const pick=(re:RegExp)=>{const m=before.filter(x=>re.test(key(x.label)));return m.filter(x=>TOTAL.test(key(x.label))).at(-1)||m.at(-1);};
        const rev=pick(REV),cogs=pick(COGS);
        if(rev&&cogs)push(r,`“${r.label}”`,columns([{amounts:rev.amounts,sign:1},{amounts:cogs.amounts,sign:-1}],n),
          `“${rev.label}” less “${cogs.label}” is ${showCols(r.amounts)}, as “${r.label}” shows.`,e=>`“${rev.label}” less “${cogs.label}” is ${showCols(e)}, but “${r.label}” shows ${showCols(r.amounts)}.`);
        lastMain=r;
      }else if(NET_OTHER.test(k)){
        if(open.length)push(r,`“${r.label}”`,columns(open.map(x=>({amounts:x.amounts,sign:plus(key(x.label))?1:-1})),n),
          `Other income less other expenses is ${showCols(r.amounts)}, as “${r.label}” shows.`,e=>`Other income less other expenses is ${showCols(e)}, but “${r.label}” shows ${showCols(r.amounts)}.`);
        side=r;
      }else{
        const parts=[...(lastMain?[{amounts:lastMain.amounts,sign:1}]:[]),...open.map(x=>({amounts:x.amounts,sign:plus(key(x.label))?1:-1})),...(side?[{amounts:side.amounts,sign:1}]:[])];
        const from=lastMain?`“${lastMain.label}”`:'Income';
        if(parts.length>1||(!lastMain&&parts.length))push(r,`“${r.label}”`,columns(parts,n),
          `${from}${open.length?` less the ${open.length} line${open.length===1?'':'s'} between`:''}${side?` plus “${side.label}”`:''} is ${showCols(r.amounts)}, as “${r.label}” shows.`,
          e=>`${from}${open.length?` less the ${open.length} line${open.length===1?'':'s'} between`:''}${side?` plus “${side.label}”`:''} is ${showCols(e)}, but “${r.label}” shows ${showCols(r.amounts)}.`);
        lastMain=r;side=null;
      }
      pending=[];continue;
    }
    stack[stack.length-1].items.push(r);pending.push(r);
  }
  return out;
}

/** Total assets equal total liabilities and equity, on a balance sheet or a return's Schedule L. */
const ASSETS=/^total assets\b/,LIAB_EQ=/^total liabilities and (stockholders |shareholders |members |owners |owner |partners )?(equity|capital)\b/;
const LIAB=/^total liabilities$/,EQUITY=/^total (stockholders |shareholders |members |owners |owner |partners )?(equity|capital)$/;
export function balanceTies(doc:Doc):Tie[]{
  const rows=statementRows(doc).filter(r=>r.amounts.length),out:Tie[]=[];
  for(const a of rows.filter(r=>ASSETS.test(key(r.label)))){
    const after=rows.slice(rows.indexOf(a)+1),n=a.amounts.length;
    const le=after.find(r=>LIAB_EQ.test(key(r.label))&&r.amounts.length===n);
    const l=after.find(r=>LIAB.test(key(r.label))&&r.amounts.length===n),e=after.find(r=>EQUITY.test(key(r.label))&&r.amounts.length===n);
    const other=le?le.amounts:l&&e?l.amounts.map((x,c)=>x+e.amounts[c]):null;if(!other)continue;
    const ok=other.every((x,c)=>near(x,a.amounts[c]));
    const right=le?`“${le.label}”`:`“${l!.label}” plus “${e!.label}”`;
    out.push({id:tid('balance',doc.fileId,a.page,a.i),kind:'balance',year:rowYear(doc,a.page),ok,what:`${doc.name}, page ${a.page}: the balance sheet balances`,
      detail:ok?`“${a.label}” and ${right} are both ${showCols(a.amounts)}.`:`“${a.label}” is ${showCols(a.amounts)}, but ${right} ${le?'is':'come to'} ${showCols(other)}. The balance sheet does not balance.`,
      cites:[rowCite(a),rowCite(le||l!)],pages:[`${doc.fileId}#${a.page}`],fields:[]});
  }
  return out;
}

// ── Figures the model proposed: the amount is on the line it claims to be ──────────────────────
const FIGURE:Partial<Record<RecastField,{re:RegExp;name:string}>>={
  revenue:{re:/^(total )?(income|revenues?|sales)\b/,name:'Revenue'},
  netIncome:{re:/^net (income|profit|earnings)\b/,name:'Net income'},
  cogs:{re:/^(total )?(cost of goods sold|cogs|cost of sales)\b/,name:'Cost of goods sold'},
};
export function figureTies(lines:ExtractedLine[],docs:Doc[]):Tie[]{
  const out:Tie[]=[],rowsOf=new Map<string,Row[]>();
  for(const l of lines){
    const d=docs.find(x=>x.fileId===l.fileId),rule=FIGURE[l.field];if(!d||!rule||(d.kind!=='pl'&&d.kind!=='ledger'))continue;
    if(!rowsOf.has(d.fileId))rowsOf.set(d.fileId,statementRows(d));
    let m=rowsOf.get(d.fileId)!.filter(r=>r.page===l.page&&r.amounts.length&&rule.re.test(key(r.label)));
    // A total names the figure when there is one: "Total income", never one of the lines above it.
    if(m.some(r=>TOTAL.test(key(r.label))))m=m.filter(r=>TOTAL.test(key(r.label)));
    if(!m.length)continue;
    const hit=m.find(r=>r.amounts.some(a=>Math.round(a*100)===Math.round(l.amount*100))),ok=!!hit;
    out.push({id:tid('figure',l.fileId,l.page,l.year,l.field),kind:'figure',year:l.year,ok,what:`${rule.name} for ${l.year}, ${d.name} page ${l.page}`,
      detail:ok?`The proposed ${usd(l.amount)} is the statement’s “${hit!.label}” line.`:`The model proposed ${usd(l.amount)}, but the statement’s “${m[0].label}” line shows ${showCols(m[0].amounts)}.`,
      cites:[{fileId:l.fileId,name:l.name,page:l.page,excerpt:(hit||m[0]).raw}],pages:[],fields:ok?[]:[{year:l.year,field:l.field}]});
  }
  return out;
}

// ── The return against the books ───────────────────────────────────────────────────────────────
/** "Net income (loss) per books", the first line of the return's own reconciliation (Schedule M-1), by year. */
export function booksIncome(docs:Doc[]){
  const out=new Map<number,{amount:number;cite:Citation}>();
  for(const d of docs.filter(x=>x.kind==='tax'))for(const p of d.pages){
    const year=pageYear(p.text);if(!year||out.has(year))continue;
    for(const raw of p.text.split('\n')){
      const flat=raw.replace(/\|/g,' ').replace(/\s+/g,' ').trim(),m=flat.match(/^(?:(\d{1,2})\s+)?net income \(loss\) per books\b/i);if(!m)continue;
      const a=lineAmount(flat.slice(m[0].length),m[1]||'');if(a){out.set(year,{amount:a.amount,cite:{fileId:d.fileId,name:d.name,page:p.page,excerpt:raw.trim().slice(0,300)}});break;}
    }
  }
  return out;
}
const lineCite=(l:ExtractedLine):Citation=>({fileId:l.fileId,name:l.name,page:l.page,excerpt:l.excerpt});
export function bookTies(lines:ExtractedLine[],docs:Doc[]):Tie[]{
  const kind=(id:string):DocKind|'unknown'=>docs.find(d=>d.fileId===id)?.kind||'unknown',out:Tie[]=[],m1=booksIncome(docs);
  const S=(y:number,f:RecastField)=>lines.find(l=>l.year===y&&l.field===f&&kind(l.fileId)!=='tax');
  const T=(y:number,f:RecastField)=>lines.find(l=>l.year===y&&l.field===f&&kind(l.fileId)==='tax');
  for(const y of [...new Set(lines.map(l=>l.year))].sort()){
    const pair=(field:RecastField,what:string,s?:ExtractedLine,t?:ExtractedLine,explain?:()=>string|null)=>{
      if(!s||!t||!s.amount)return;
      const d=pct(s.amount,t.amount),close=d<=TIE_RULES.books*100,why=close?null:explain?.()||null,ok=close||!!why;
      out.push({id:tid('books',y,field),kind:'books',year:y,ok,what,
        detail:close?`They agree within ${TIE_RULES.books*100}% (${usd(s.amount)} against ${usd(t.amount)}).`:ok?`They differ by ${d}% (${usd(s.amount)} against ${usd(t.amount)}). ${why}`:`The two differ by ${d}% (${usd(s.amount)} against ${usd(t.amount)}), and no known difference explains it.`,
        cites:[lineCite(s),lineCite(t)],pages:[],fields:ok?[]:[{year:y,field}]});
    };
    pair('revenue','Revenue against gross receipts on the return',S(y,'revenue'),T(y,'revenue'));
    const ni=S(y,'netIncome'),ti=T(y,'taxIncome');
    pair('netIncome','Net income against ordinary business income',ni,ti,()=>{
      // Known differences: depreciation taken differently on the return, or the return's own reconciliation.
      const bd=S(y,'depreciation'),td=T(y,'depreciation');
      if(ni&&ti&&bd&&td&&pct(ni.amount+bd.amount,ti.amount+td.amount)<=TIE_RULES.books*100)
        return `Depreciation explains it: ${usd(bd.amount)} in the books and ${usd(td.amount)} on the return. Before depreciation they agree within ${TIE_RULES.books*100}%.`;
      const m=m1.get(y);
      if(ni&&m&&near(m.amount,ni.amount))return `The return’s own reconciliation (Schedule M-1) starts from the same ${usd(ni.amount)} net income per books (${m.cite.name}, page ${m.cite.page}).`;
      return null;
    });
    pair('ownerSalary','Owner salary against officer compensation',S(y,'ownerSalary'),T(y,'taxOfficerComp'));
  }
  return out;
}

// ── Bank deposits against revenue ──────────────────────────────────────────────────────────────
const MONTHS=['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];
const DATE=String.raw`(?:[A-Za-z]{3,9}\.?\s+\d{1,2},?\s+\d{4}|\d{1,2}/\d{1,2}/\d{2,4})`;
const PERIOD=new RegExp(String.raw`(${DATE})\s*(?:-|–|—|to|through|thru)\s*(${DATE})`,'i');
function monthOf(s:string):{year:number;month:number}|null{
  let m=s.match(/^(\d{1,2})\/\d{1,2}\/(\d{2,4})$/);if(m){const y=Number(m[2]);return {year:y<100?2000+y:y,month:Number(m[1])};}
  m=s.match(/^([A-Za-z]{3,9})\.?\s+\d{1,2},?\s+(\d{4})$/);if(m){const i=MONTHS.indexOf(m[1].slice(0,3).toLowerCase());return i<0?null:{year:Number(m[2]),month:i+1};}
  return null;
}
const DEPOSITS=/^(total )?(deposits|credits)( and (other )?(credits|additions|deposits))?$|^deposits credits$/;
export type Deposit={year:number;month:number;account:string;amount:number;cite:Citation};
/** Each statement's total deposits, with the month its period ends and the account's last four digits. */
export function bankDeposits(doc:Doc):Deposit[]{
  const out:Deposit[]=[];let period:{year:number;month:number}|null=null,account='';
  for(const p of doc.pages){
    const pm=p.text.match(PERIOD);if(pm)period=monthOf(pm[2].trim());
    const am=p.text.match(/account\s*(?:number|no\.?|#)?\s*[:#]?\s*[\dXx*•.\- ]*?(\d{4})\b/i);if(am)account=am[1];
    if(!period)continue;
    for(const r of statementRows({...doc,pages:[p]})){
      if(!r.amounts.length||!DEPOSITS.test(key(r.label)))continue;
      if(!out.some(d=>d.account===account&&d.year===period!.year&&d.month===period!.month))
        out.push({...period,account,amount:r.amounts[r.amounts.length-1],cite:rowCite(r)});
      break;
    }
  }
  return out;
}
export function bankTies(lines:ExtractedLine[],docs:Doc[]):Tie[]{
  const deps=docs.filter(d=>d.kind==='bank').flatMap(bankDeposits),out:Tie[]=[];
  const kind=(id:string)=>docs.find(d=>d.fileId===id)?.kind;
  for(const y of [...new Set(deps.map(d=>d.year))].sort()){
    const mine=deps.filter(d=>d.year===y),months=new Set(mine.map(d=>d.month)).size,sum=mine.reduce((n,d)=>n+d.amount,0);
    const rev=lines.find(l=>l.year===y&&l.field==='revenue'&&kind(l.fileId)!=='tax')||lines.find(l=>l.year===y&&l.field==='revenue');
    const base={id:tid('bank',y),kind:'bank' as const,year:y,what:`Bank deposits for ${y} against revenue`,pages:[] as string[]};
    if(months<12){out.push({...base,ok:null,detail:`Bank statements cover ${months} of 12 months. Add the rest to check deposits against revenue.`,cites:mine.slice(0,3).map(d=>d.cite),fields:[]});continue;}
    if(!rev){out.push({...base,ok:null,detail:`Deposits total ${usd(sum)}, but there is no revenue figure for ${y} to compare them with.`,cites:mine.slice(0,3).map(d=>d.cite),fields:[]});continue;}
    const ratio=sum/rev.amount,share=Math.round(ratio*100),ok=ratio>=TIE_RULES.bankLow&&ratio<=TIE_RULES.bankHigh;
    const lead=`Deposits across ${mine.length} statement${mine.length===1?'':'s'} total ${usd(sum)}, ${share}% of revenue (${usd(rev.amount)}).`;
    out.push({...base,ok,detail:ok?`${lead} That is within the ${TIE_RULES.bankLow*100}% to ${TIE_RULES.bankHigh*100}% expected.`
      :ratio<TIE_RULES.bankLow?`${lead} That is less than the ${TIE_RULES.bankLow*100}% expected: revenue may be overstated, or some deposits are in an account we do not have.`
      :`${lead} That is more than the ${TIE_RULES.bankHigh*100}% expected. Transfers between the business’s own accounts, loans and the owner’s own money count as deposits: ask the owner which deposits are not sales.`,
      cites:[lineCite(rev),...mine.slice(0,3).map(d=>d.cite)],fields:ok?[]:[{year:y,field:'revenue'}]});
  }
  return out;
}

// ── All checks, and what they send to a person ─────────────────────────────────────────────────
/** Every check for the figures and documents of a recast. `lines` are the reviewed figures (statements first). */
export function accountingTies(lines:ExtractedLine[],docs:Doc[],years?:number[]):Tie[]{
  const withText=docs.filter(d=>d.pages.length);
  const forms:TaxPage[]=withText.filter(d=>d.kind==='tax'||d.kind==='pl'||d.kind==='ledger').flatMap(d=>readTaxPages(d));
  const all=[...formTies(forms),...withText.filter(d=>d.kind==='pl'||d.kind==='balance').flatMap(statementTies),
    ...withText.filter(d=>d.kind==='pl'||d.kind==='balance'||d.kind==='tax').flatMap(balanceTies),
    ...figureTies(lines,withText),...bookTies(lines,withText),...bankTies(lines,withText)];
  return all.filter(t=>!years||!t.year||years.includes(t.year));
}
/** The failed checks that touch a proposed figure: its page, or its field and year. */
export function untied(p:{year:number;field:RecastField;citation:Citation},ties:Tie[]):Tie[]{
  const page=p.citation.fileId+'#'+p.citation.page;
  return ties.filter(t=>t.ok===false&&(t.pages.includes(page)||t.fields.some(f=>f.year===p.year&&f.field===p.field)));
}
