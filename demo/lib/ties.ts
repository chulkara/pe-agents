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
/** `wholeYear`: a failure no proposal cites (a balance sheet), so it holds every proposal for its year (or every
 *  proposal, when the year is not known) for a person (Codex review of #116). */
/** `basis`: the documents and pages a check rests on, beyond what it cites, so a decision held against it ends when the
 *  evidence changes even if the finding reads the same (Codex review of #116). */
export type Tie={id:string;kind:'form'|'statement'|'balance'|'books'|'figure'|'bank';year:number;ok:boolean|null;what:string;detail:string;cites:Citation[];pages:string[];fields:{year:number;field:RecastField}[];wholeYear?:boolean;basis?:string[]};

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
    // parts: [sign, figure]; a blank line counts as zero only where the form allows it (returns, cost of goods sold),
    // and never when the line is printed but could not be read: then a person checks it (Codex review of #116).
    const unreadOf=(x:TaxFigure|undefined,k:TaxKey)=>!x&&!!tp.unread?.includes(k);
    const check=(name:string,parts:[1|-1,TaxFigure|undefined,boolean?,TaxKey?][],result:TaxFigure|undefined)=>{
      if(!result||parts.some(([,x,optional])=>!x&&!optional))return;
      const unread=parts.filter(([,x,,k])=>k&&unreadOf(x,k)).map(([,,,k])=>k!);
      if(unread.length){
        out.push({id:tid('form',tp.fileId,tp.page,name),kind:'form',year:tp.year,ok:false,what:`${where}: ${name}`,
          detail:`The ${unread.map(k=>k==='cogs'?'cost of goods sold':k==='returns'?'returns and allowances':k).join(' and ')} line is printed but could not be read, so this cannot be checked. Read it on the page.`,
          cites:[figCite(result)],pages:[page],fields:[]});
        return;
      }
      const used=parts.filter((p):p is [1|-1,TaxFigure,boolean?]=>!!p[1]),sum=used.reduce((n,[s,x])=>n+s*x.amount,0);
      const expr=used.map(([s,x],i)=>`${i?s<0?' less ':' plus ':''}${x.label.toLowerCase()} ${usd(x.amount)}`).join('');
      const ok=near(sum,result.amount);
      out.push({id:tid('form',tp.fileId,tp.page,name),kind:'form',year:tp.year,ok,what:`${where}: ${name}`,
        detail:ok?`${expr[0].toUpperCase()+expr.slice(1)} is ${usd(sum)}, as ${lineOf(result)} shows.`:`${expr[0].toUpperCase()+expr.slice(1)} is ${usd(sum)}, but ${lineOf(result)} shows ${usd(result.amount)}. A line may have been misread.`,
        cites:[figCite(result)],pages:[page],fields:[]});
    };
    const gr=f('grossReceipts'),ret=f('returns'),rev=f('revenue'),cogs=f('cogs'),gp=f('grossProfit');
    if(tp.form==='1120-S'||tp.form==='1065'){
      check('receipts less returns',[[1,gr],[-1,ret,true,'returns']],rev);
      check('gross profit',rev?[[1,rev],[-1,cogs,true,'cogs']]:[[1,gr],[-1,ret,!ret,'returns'],[-1,cogs,true,'cogs']],gp);
      check('ordinary business income',[[1,f('totalIncome')],[-1,f('deductions')]],f('income'));
    }else if(tp.form==='Schedule C'){
      check('gross profit',[[1,gr],[-1,ret,true,'returns'],[-1,cogs,true,'cogs']],gp);
      check('tentative profit',[[1,f('grossIncome')],[-1,f('expenses')]],f('tentative'));
    }
  }
  return out;
}

// ── Statements: rows, items, totals and results ────────────────────────────────────────────────
/** A row of a statement. `blank` marks empty table cells (kept in place, counted as zero); `years` names each column
 *  when the page's heading row does; `aligned` is false when a row has fewer amounts than the page has year columns,
 *  so which year each amount is for cannot be told (review of #116). */
export type Row={label:string;amounts:number[];blank:boolean[];years:number[]|null;aligned:boolean;fileId:string;name:string;page:number;raw:string;i:number};
const AMT=/^\(?-?\$?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,2})?\)?$/,YEAR=/^(?:19|20)\d\d$/,PCT=/^-?\d+(?:\.\d+)?\s?%$/;
const ACCOUNT_LINE=/^(total|net|gross|sales|revenues?|income|other|cost|cogs|expenses?|operating|interest|depreciation|amortization|taxes|payroll|wages|rent|deposits|withdrawals)\b/i;
const HEADING=/\b(jan(uary)?|feb(ruary)?|mar(ch)?|apr(il)?|may|june?|july?|aug(ust)?|sep(tember)?|oct(ober)?|nov(ember)?|dec(ember)?|years?|ended|ending|through|thru|as of|period|fy|ytd|year-to-date|statements?|profit (and|&) loss|p&l|income statement|balance sheet|for the|comparative|actual|budget)\b/i;
const toAmount=(t:string)=>{const n=Number(t.replace(/[^\d.]/g,''));return /^\(.*\)$/.test(t)||t.startsWith('-')?-n:n;};
/** Each line of a statement as a label and the amounts at its end, one per column. Notes in brackets ("46,000 (40,000
 *  one-time settlement)") and percentages are not columns; a year is a heading, never an amount. In a table, an empty
 *  cell keeps its column. A heading row ending in years ("2024 2025") names the columns below it. */
export function statementRows(doc:Pick<Doc,'fileId'|'name'|'pages'>):Row[]{
  const out:Row[]=[];
  const tidy=(s:string)=>s.replace(/\((?=[^)]*\d)(?=[^)]*[A-Za-z])[^)]*\)/g,' ').replace(/-?\d+(?:\.\d+)?\s?%/g,' ').replace(/\$\s+/g,'$').replace(/\s+/g,' ').trim();
  let colYears:number[]=[];
  for(const p of doc.pages)for(const line of p.text.split('\n')){
    const raw=line.trim();if(!raw)continue;
    let toks:string[];
    if(raw.includes('|')){
      const cells=raw.split('|').map(c=>c.trim());if(raw.startsWith('|'))cells.shift();if(raw.endsWith('|'))cells.pop();
      toks=cells.filter(c=>!PCT.test(c)).map(tidy);
    }else toks=tidy(raw).split(' ');
    const amounts:number[]=[],blank:boolean[]=[];
    // A bare four-digit number like 2025 is a year only on a heading: a row of years alone, or one with date or title
    // words. On an account line ("Total income 2025") it is an amount (seventh review of #116).
    // A line that names an account or a total ("Total income for the period 2025") is never a heading, whatever date
    // words follow (eighth review of #116).
    const account=ACCOUNT_LINE.test(toks.filter(Boolean).join(' '))&&!/\b(statements?|profit (and|&) loss|balance sheet|p&l)\b/i.test(raw);
    const heading=toks.filter(Boolean).every(t=>YEAR.test(t))||(!account&&HEADING.test(raw));
    while(toks.length&&((AMT.test(toks[toks.length-1])&&!(heading&&YEAR.test(toks[toks.length-1])))||(raw.includes('|')&&toks[toks.length-1]===''))){
      const t=toks.pop()!;amounts.unshift(t?toAmount(t):0);blank.unshift(!t);
    }
    const label=toks.filter(Boolean).join(' ').replace(/[\s.:$]+$/,'').trim();
    if(!label&&!blank.length)continue;
    const filled=blank.some(b=>!b);
    if(!filled){
      // A heading: years at its end name the columns below.
      const ys=label.split(' ');let k=ys.length;while(k>0&&YEAR.test(ys[k-1]))k--;
      if(k<ys.length)colYears=ys.slice(k).map(Number);
      if(!label)continue;
      out.push({label,amounts:[],blank:[],years:null,aligned:true,fileId:doc.fileId,name:doc.name,page:p.page,raw:raw.slice(0,300),i:out.length});continue;
    }
    const years=colYears.length===amounts.length?colYears:null,aligned=colYears.length<=1||!!years;
    out.push({label,amounts,blank,years,aligned,fileId:doc.fileId,name:doc.name,page:p.page,raw:raw.slice(0,300),i:out.length});
  }
  return out;
}
const TOTAL=/^total\b/,RESULT=/^(gross (profit|margin)|net (ordinary |operating )?(income|profit|loss|earnings)|net other income|operating (income|profit)|(net )?(income|earnings|profit) before (income )?taxes)\b/;
const NET_OTHER=/^net other income\b/,GROSS=/^gross (profit|margin)\b/;
const REV=/^(total )?(income|revenues?|sales)\b/,COGS=/^(total )?(cost of goods sold|cogs|cost of sales|cost of revenue)\b/;
// Income taxes (and a provision for them) are an expense, though the words say "income" (follow-up from Codex's
// review of #116). Only a tax on income counts: tax-exempt interest income is still income (Codex review of #125).
const INCOME_TAX=/\b(?:income|federal|state|franchise) tax(?:es)?\b|\bprovision for (?:income )?tax(?:es)?\b|\btax (?:expense|provision)\b|\btaxes on income\b/;
// A tax benefit, refund or credit adds to the result (third Codex review of #125).
const plus=(l:string)=>/income|revenue|sales|gain/.test(l)&&!/expense|loss|cost/.test(l)&&!(INCOME_TAX.test(l)&&!/\b(benefit|refund|credit)s?\b/.test(l));
const rowCite=(r:Row):Citation=>({fileId:r.fileId,name:r.name,page:r.page,excerpt:r.raw});
/** Column by column, when every row has the same columns; null when they cannot be lined up. */
function columns(rows:{amounts:number[];aligned?:boolean;sign:number}[],n:number){
  if(!rows.length||rows.some(r=>r.amounts.length!==n||r.aligned===false))return null;
  return Array.from({length:n},(_,c)=>rows.reduce((s,r)=>s+r.sign*r.amounts[c],0));
}
const showCols=(xs:number[])=>xs.map(usd).join(' and ');
/** The year a statement page is for: the one year it names, else the one in the file name. */
/** The year a page's statement heading names ("January through December 2025", "For the year ended December 31,
 *  2025", "2025" alone on a line), or 0. Amounts that look like years ("Rent 2024") are never headings, so a page that
 *  continues the same statement never starts a new one (Codex review of #125). */
function headingYear(text:string){
  const ys=new Set<number>();
  for(const line of text.split('\n').map(l=>l.trim())){
    if(!/^(?:20\d\d)$/.test(line)&&!/\b(january|february|march|april|may|june|july|august|september|october|november|december|year|period|through|ended|ending|as of)\b/i.test(line))continue;
    if(/\d{1,3},\d{3}/.test(line))continue;
    for(const m of line.matchAll(/\b20\d\d\b/g))ys.add(+m[0]);
  }
  return ys.size===1?[...ys][0]:0;
}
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
  let pending:Row[]=[],lastMain:Row|null=null,side:Row|null=null,at={page:0,year:0};
  for(const r of rows){
    // One PDF can hold one statement after another (2024, then 2025). When the page's year changes, the earlier
    // statement's headings, lines and results never count toward the next one (follow-up from Codex's review of #116).
    if(r.page!==at.page){const y=headingYear(doc.pages.find(x=>x.page===r.page)?.text||'');if(at.year&&y&&y!==at.year){stack.length=1;stack[0]={label:'',items:[],since:0};pending=[];lastMain=null;side=null;}at={page:r.page,year:y||at.year};}
    const k=key(r.label);
    if(!r.amounts.length){if(!TOTAL.test(k)&&!RESULT.test(k))stack.push({label:k,items:[],since:0});continue;}
    if(TOTAL.test(k)){
      const name=k.replace(/^total /,'');let at=-1;
      for(let i=stack.length-1;i>0;i--)if(stack[i].label===name){at=i;break;}
      const n=r.amounts.length,tol=(m:number)=>1+0.5*m;
      const sumOf=(items:Row[])=>columns(items.map(x=>({amounts:x.amounts,aligned:x.aligned,sign:1})),n);
      const fits=(items:Row[])=>{const s=sumOf(items);return !!s&&s.every((v,c)=>near(v,r.amounts[c],tol(items.length)));};
      let items:Row[];
      if(at>0){items=stack.slice(at).flatMap(g=>g.items);stack.length=at;}
      else{
        // No heading names this total: the lines since the last total, by the page's structure alone. Which lines a
        // total covers is never chosen by whether they add up; if they don't, a person looks (Codex review of #116).
        const top=stack[stack.length-1];items=top.items.slice(top.since);
        top.items=top.items.slice(0,top.items.length-items.length);
      }
      // Lines that do not fill the page's year columns: which year each amount is cannot be told, so the total is not
      // checked and a person looks, rather than the check quietly disappearing (Codex review of #116).
      if(items.length&&(!r.aligned||items.some(x=>!x.aligned))){
        out.push({id:tid('statement',doc.fileId,r.page,r.i),kind:'statement',year:rowYear(doc,r.page),ok:false,what:`${doc.name}, page ${r.page}: “${r.label}”`,
          detail:`The page has year columns, but some lines above “${r.label}” do not fill them, so which year each amount is for cannot be told. Check this total on the page.`,
          cites:[rowCite(r)],pages:[`${doc.fileId}#${r.page}`],fields:[]});
        for(const x of items)inTotal.add(x.i);
      }else if(items.length){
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
        if(rev&&cogs)push(r,`“${r.label}”`,columns([{amounts:rev.amounts,aligned:rev.aligned,sign:1},{amounts:cogs.amounts,aligned:cogs.aligned,sign:-1}],n),
          `“${rev.label}” less “${cogs.label}” is ${showCols(r.amounts)}, as “${r.label}” shows.`,e=>`“${rev.label}” less “${cogs.label}” is ${showCols(e)}, but “${r.label}” shows ${showCols(r.amounts)}.`);
        lastMain=r;
      }else if(NET_OTHER.test(k)){
        if(open.length)push(r,`“${r.label}”`,columns(open.map(x=>({amounts:x.amounts,aligned:x.aligned,sign:plus(key(x.label))?1:-1})),n),
          `Other income less other expenses is ${showCols(r.amounts)}, as “${r.label}” shows.`,e=>`Other income less other expenses is ${showCols(e)}, but “${r.label}” shows ${showCols(r.amounts)}.`);
        side=r;
      }else{
        const parts=[...(lastMain?[{amounts:lastMain.amounts,aligned:lastMain.aligned,sign:1}]:[]),...open.map(x=>({amounts:x.amounts,aligned:x.aligned,sign:plus(key(x.label))?1:-1})),...(side?[{amounts:side.amounts,aligned:side.aligned,sign:1}]:[])];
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
    const right=le?`“${le.label}”`:`“${l!.label}” plus “${e!.label}”`;
    // Every operand must sit in known columns: with year columns on the page and fewer amounts on a row, which year
    // each amount is cannot be told, so a person checks it instead of a pass (Codex review of #116).
    if([a,le,l,e].some(r=>r&&!r.aligned)){
      out.push({id:tid('balance',doc.fileId,a.page,a.i),kind:'balance',year:rowYear(doc,a.page),ok:false,what:`${doc.name}, page ${a.page}: the balance sheet balances`,
        detail:`The page has year columns, but “${a.label}” and ${right} do not fill them, so which year each amount is for cannot be told. Check the balance on the page.`,
        cites:le?[rowCite(a),rowCite(le)]:[rowCite(a),rowCite(l!),rowCite(e!)],pages:[`${doc.fileId}#${a.page}`],fields:[]});
      continue;
    }
    const ok=other.every((x,c)=>near(x,a.amounts[c]));
    out.push({id:tid('balance',doc.fileId,a.page,a.i),kind:'balance',year:rowYear(doc,a.page),ok,what:`${doc.name}, page ${a.page}: the balance sheet balances`,
      detail:ok?`“${a.label}” and ${right} are both ${showCols(a.amounts)}.`:`“${a.label}” is ${showCols(a.amounts)}, but ${right} ${le?'is':'come to'} ${showCols(other)}. The balance sheet does not balance.`,
      // Every row the arithmetic used is cited, wherever it is in the document (review of #116).
      cites:le?[rowCite(a),rowCite(le)]:[rowCite(a),rowCite(l!),rowCite(e!)],pages:[`${doc.fileId}#${a.page}`],fields:[]});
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
    // Several revenue (or cost) lines and no total: which is the whole figure cannot be told, so a person decides
    // (Codex review of #116).
    if(m.length>1&&!TOTAL.test(key(m[0].label))&&(l.field==='revenue'||l.field==='cogs')){
      out.push({id:tid('figure',l.fileId,l.page,l.year,l.field),kind:'figure',year:l.year,ok:false,what:`${rule.name} for ${l.year}, ${d.name} page ${l.page}`,
        detail:`The statement has ${m.length} ${rule.name.toLowerCase()} lines (${m.map(r=>`“${r.label}”`).join(', ')}) and no total, so ${usd(l.amount)} may be only part of it. Check the whole figure.`,
        cites:m.map(r=>({fileId:l.fileId,name:l.name,page:l.page,excerpt:r.raw})),pages:[],fields:[{year:l.year,field:l.field}]});
      continue;
    }
    // The amount in this year's column: named by the page's year heading, or the only column there is. Several columns
    // with no year heading cannot be told apart, so a person checks which one is this year (review of #116).
    const cell=(r:Row):number|null|undefined=>{
      if(r.years){const c=r.years.indexOf(l.year);return c<0||r.blank[c]?null:r.amounts[c];}
      return r.amounts.length===1&&r.aligned?r.amounts[0]:undefined;
    };
    const same=(a:number)=>Math.round(a*100)===Math.round(l.amount*100);
    const hit=m.find(r=>{const c=cell(r);return c!=null&&same(c);}),ok=!!hit,r0=m[0],c0=cell(r0);
    const why=c0===undefined?`the statement’s “${r0.label}” line has ${r0.amounts.length} columns and the page does not say which is ${l.year}. Check the ${l.year} column`
      :c0===null?`the statement’s “${r0.label}” line has no ${l.year} column${r0.years?` (its columns are ${r0.years.join(' and ')})`:''}`
      :`the statement’s “${r0.label}” line shows ${usd(c0)} for ${l.year}`;
    out.push({id:tid('figure',l.fileId,l.page,l.year,l.field),kind:'figure',year:l.year,ok,what:`${rule.name} for ${l.year}, ${d.name} page ${l.page}`,
      detail:ok?`The proposed ${usd(l.amount)} is the statement’s “${hit!.label}” line${hit!.years&&hit!.years.length>1?`, ${l.year} column`:''}.`:`The model proposed ${usd(l.amount)}, but ${why}.`,
      cites:[{fileId:l.fileId,name:l.name,page:l.page,excerpt:(hit||m[0]).raw}],pages:[],fields:ok?[]:[{year:l.year,field:l.field}]});
  }
  return out;
}

// ── The return against the books ───────────────────────────────────────────────────────────────
/** "Net income (loss) per books", the first line of the return's own reconciliation (Schedule M-1), by year. */
/** Schedule M-1, the return's own reconciliation of book income to tax income: its first line ("Net income (loss) per
 *  books") and its last ("Income (loss)", Schedule K or the Analysis of Net Income), by year. */
export function booksIncome(docs:Doc[]){
  const out=new Map<number,{amount:number;cite:Citation;end?:{amount:number;cite:Citation}}>();
  for(const d of docs.filter(x=>x.kind==='tax'))for(const p of d.pages){
    const year=pageYear(p.text);if(!year||out.has(year))continue;
    let start:{amount:number;cite:Citation}|undefined,end:{amount:number;cite:Citation}|undefined;
    for(const raw of p.text.split('\n')){
      const flat=raw.replace(/\|/g,' ').replace(/\s+/g,' ').trim(),cite={fileId:d.fileId,name:d.name,page:p.page,excerpt:raw.trim().slice(0,300)};
      const s1=flat.match(/^(?:(\d{1,2})\s+)?net income \(loss\) per books\b/i);
      if(s1&&!start){const a=lineAmount(flat.slice(s1[0].length),s1[1]||'');if(a)start={amount:a.amount,cite};continue;}
      const e1=flat.match(/^(?:(\d{1,2})\s+)?income \(loss\)\s*\((?:schedule k|analysis of net income)[^)]*\)[^\d(-]*/i);
      if(e1&&start&&!end){const a=lineAmount(flat.slice(e1[0].length),e1[1]||'');if(a)end={amount:a.amount,cite};}
    }
    if(start)out.set(year,{...start,end});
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
      // Schedule M-1 explains the gap only when it starts from the books' net income and reaches the return's figure
      // (review of #116).
      const m=m1.get(y);
      if(ni&&ti&&m?.end&&near(m.amount,ni.amount)&&near(m.end.amount,ti.amount))return `The return’s own reconciliation (Schedule M-1) starts from the same ${usd(ni.amount)} net income per books and ends at ${usd(ti.amount)} (${m.cite.name}, page ${m.cite.page}).`;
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
/** `print`: the statement page itself, so the same statement uploaded twice is recognised, and two different statements
 *  for an account ending in the same digits are never merged (seventh review of #116). */
export type Deposit={year:number;month:number;account:string;amount:number;cite:Citation;print:string};
/** Each statement's total deposits, with the month its period ends and the account's last four digits. */
export function bankDeposits(doc:Doc):Deposit[]{
  const out:Deposit[]=[];let period:{year:number;month:number}|null=null,account='';
  for(const p of doc.pages){
    const pm=p.text.match(PERIOD);if(pm)period=monthOf(pm[2].trim());
    const am=p.text.match(/account\s*(?:number|no\.?|#)?\s*[:#]?\s*[\dXx*•.\- ]*?(\d{4})\b/i);if(am)account=am[1];
    if(!period)continue;
    for(const r of statementRows({...doc,pages:[p]})){
      if(!r.amounts.length||!DEPOSITS.test(key(r.label)))continue;
      // Every statement page is kept, even for the same digits and month in one PDF: two banks bundled together must
      // reach the check that asks a person, never be dropped here (eighth review of #116).
      out.push({...period,account,amount:r.amounts[r.amounts.length-1],cite:rowCite(r),print:p.text.replace(/\s+/g,' ').trim()});
      break;
    }
  }
  return out;
}
export function bankTies(lines:ExtractedLine[],docs:Doc[]):Tie[]{
  // One deposit total per account and month across every statement: a statement uploaded twice counts once, and two
  // copies that disagree go to a person (review of #116).
  const out:Tie[]=[],deps:Deposit[]=[],clash=new Map<string,Deposit[]>();
  for(const d of docs.filter(x=>x.kind==='bank').flatMap(bankDeposits)){
    const same=deps.find(x=>x.account===d.account&&x.year===d.year&&x.month===d.month);
    if(!same){deps.push(d);continue;}
    // The very same statement page again: counted once. Anything else for the same digits and month could be another
    // account (another bank, the same last four digits) or another version, so a person says which. Every different
    // statement is kept in the question, so a new one changes it (Codex review of #116).
    const k=tid('bank-copy',d.account,d.year,d.month),list=clash.get(k)||[same];
    if(!list.some(x=>x.print===d.print))list.push(d);clash.set(k,list);
  }
  for(const [id,list] of clash){
    if(list.length<2)continue;const d=list[0];
    out.push({id,kind:'bank',year:d.year,ok:false,what:`${list.length===2?'Two':list.length} statements for ${d.account?`an account ending ${d.account}`:'an account'}, ${MONTHS[d.month-1][0].toUpperCase()+MONTHS[d.month-1].slice(1)} ${d.year}`,
      detail:`They are not the same statement (deposits of ${list.map(x=>usd(x.amount)).slice(0,-1).join(', ')} and ${usd(list.at(-1)!.amount)}). Ask the owner whether these are different accounts or versions of one. Until then only the first is counted.`,
      cites:list.map(x=>x.cite),pages:[],fields:[{year:d.year,field:'revenue'}]});
  }
  const kind=(id:string)=>docs.find(d=>d.fileId===id)?.kind;
  for(const y of [...new Set(deps.map(d=>d.year))].sort()){
    const mine=deps.filter(d=>d.year===y),sum=mine.reduce((n,d)=>n+d.amount,0);
    // Twelve months for every account, not twelve months between them (Codex review of #116).
    const accounts=[...new Set(mine.map(d=>d.account))],short=accounts.map(a=>({a,n:new Set(mine.filter(d=>d.account===a).map(d=>d.month)).size})).filter(x=>x.n<12);
    const months=short.length?Math.min(...short.map(x=>x.n)):12;
    const rev=lines.find(l=>l.year===y&&l.field==='revenue'&&kind(l.fileId)!=='tax')||lines.find(l=>l.year===y&&l.field==='revenue');
    // Every statement the total rests on, by document, page and content, so replacing them changes the check.
    const print=(t:string)=>{let h=0;for(let i=0;i<t.length;i++)h=(h*31+t.charCodeAt(i))|0;return (h>>>0).toString(36);};
    const base={id:tid('bank',y),kind:'bank' as const,year:y,what:`Bank deposits for ${y} against revenue`,pages:[] as string[],basis:mine.map(d=>`${d.cite.fileId}#${d.cite.page}:${print(d.print)}`)};
    if(months<12){out.push({...base,ok:null,detail:accounts.length>1
      ?`Bank statements cover ${short.map(x=>`${x.n} of 12 months for ${x.a?`the account ending ${x.a}`:'an account without a number'}`).join(' and ')}. Add the rest to check deposits against revenue.`
      :`Bank statements cover ${months} of 12 months. Add the rest to check deposits against revenue.`,cites:mine.slice(0,3).map(d=>d.cite),fields:[]});continue;}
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
  // Balance sheets and Schedule L are cited by no proposal: their failures hold the year's proposals.
  const whole=(t:Tie)=>t.ok===false?{...t,wholeYear:true}:t;
  // A statement total that fails holds every page of its document: later pages build on it (Codex review of #116).
  const wholeDoc=(d:Doc)=>(t:Tie)=>t.ok===false?{...t,pages:d.pages.map(p=>`${d.fileId}#${p.page}`)}:t;
  // A tax form whose own lines do not add up may have been misread anywhere on it, and the year's other proposals are
  // compared against it, so its failure holds the whole year too (follow-up from Codex's review of #116).
  const all=[...formTies(forms).map(whole),...withText.filter(d=>d.kind==='pl').flatMap(d=>statementTies(d).map(wholeDoc(d))),...withText.filter(d=>d.kind==='balance').flatMap(statementTies).map(whole),
    ...withText.filter(d=>d.kind==='pl'||d.kind==='balance'||d.kind==='tax').flatMap(balanceTies).map(whole),
    ...figureTies(lines,withText),...bookTies(lines,withText),...bankTies(lines,withText)];
  return all.filter(t=>!years||!t.year||years.includes(t.year));
}
/** What a decision is held against: each failed check, what it found, and every document and page it rests on. */
export const tieKeyOf=(ts:Tie[])=>ts.map(t=>`${t.id}=${t.detail}@${[...t.cites.map(c=>`${c.fileId}#${c.page}`),...(t.basis||[])].join(',')}`).join('|');
/** The failed checks that touch a proposed figure: its page, or its field and year. */
export function untied(p:{year:number;field:RecastField;citation:Citation},ties:Tie[]):Tie[]{
  const page=p.citation.fileId+'#'+p.citation.page;
  return ties.filter(t=>t.ok===false&&(t.pages.includes(page)||t.fields.some(f=>f.year===p.year&&f.field===p.field)||(!!t.wholeYear&&(!t.year||t.year===p.year))));
}
