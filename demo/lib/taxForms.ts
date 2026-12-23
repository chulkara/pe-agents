// Tax forms read by code (Dec 16). Federal returns print each figure on a numbered line with a fixed label, so the
// first page of a Form 1120-S, Form 1065, Schedule C or Form 941 is read here, line by line, without a model. Each
// figure keeps the line number and label as printed, the page and the exact text it came from. Lines are found by
// their label, never by an assumed line number, because numbers move between form years (the line number shown is the
// one printed on the return). A page that names more than one tax year, or no tax year, is left for a person or the
// model: a figure is never guessed. Nothing here sends anything anywhere.
import type {ExtractedLine,RecastField,DocInput} from './drafting.ts';

export type TaxForm='1120-S'|'1065'|'Schedule C'|'941';
export type TaxKey='revenue'|'grossReceipts'|'returns'|'cogs'|'grossProfit'|'officers'|'partners'|'interest'|'depreciation'|'income'|'employees'|'wages'
  // Read only so code can check that the form adds up (lib/ties.ts); never a recast figure, never reported missing.
  |'totalIncome'|'deductions'|'grossIncome'|'expenses'|'tentative';
export type TaxFigure={form:TaxForm;year:number;key:TaxKey;line:string;label:string;amount:number;fileId:string;name:string;page:number;excerpt:string};
/** `unread`: lines printed on the page whose amount could not be read; never taken as zero (sixth review of #115). */
export type TaxPage={form:TaxForm;year:number;fileId:string;name:string;page:number;figures:TaxFigure[];missing:string[];unread?:TaxKey[]};

type LineDef={key:TaxKey;label:RegExp;name:string;count?:boolean;check?:boolean};
const common:LineDef[]=[
  {key:'grossReceipts',label:/gross receipts or sales/i,name:'Gross receipts or sales'},
  {key:'returns',label:/returns and allowances/i,name:'Returns and allowances'},
  // "Balance" names the line itself, whatever its number in a given form year ("subtract line 1b", or "2b" if renumbered).
  {key:'revenue',label:/balance\b(?=[.:\s]|$)/i,name:'Balance (gross receipts less returns)'},
  {key:'cogs',label:/cost of goods sold/i,name:'Cost of goods sold'},
  {key:'grossProfit',label:/gross profit\b/i,name:'Gross profit'},
];
/** Lines read only for the accounting checks: not figures of the recast. */
export const checkOnly=(k:TaxKey)=>['totalIncome','deductions','grossIncome','expenses','tentative'].includes(k)||false;
/** Totals on page one of Forms 1120-S and 1065, read so code can check that the form adds up. */
const totals:LineDef[]=[
  {key:'totalIncome',label:/total income\s*\(loss\)/i,name:'Total income (loss)',check:true},
  {key:'deductions',label:/total deductions\b/i,name:'Total deductions',check:true},
];
/** The page-one title of each form, and the lines read from it. */
const forms:{form:TaxForm;title:RegExp;lines:LineDef[]}[]=[
  {form:'1120-S',title:/\bform\s+1120-?\s?s\b[\s\S]{0,200}?income tax return for an s corporation/i,lines:[...common,
    {key:'officers',label:/compensation of officers/i,name:'Compensation of officers'},
    {key:'interest',label:/interest\b(?!\s+income)/i,name:'Interest'},
    {key:'depreciation',label:/depreciation\b/i,name:'Depreciation'},
    {key:'income',label:/ordinary business income\s*\(loss\)/i,name:'Ordinary business income (loss)'},...totals]},
  {form:'1065',title:/\bform\s+1065\b[\s\S]{0,200}?return of partnership income/i,lines:[...common,
    {key:'partners',label:/guaranteed payments to partners/i,name:'Guaranteed payments to partners'},
    {key:'interest',label:/interest\b(?!\s+income)/i,name:'Interest'},
    {key:'depreciation',label:/depreciation\b/i,name:'Depreciation'},
    {key:'income',label:/ordinary business income\s*\(loss\)/i,name:'Ordinary business income (loss)'},...totals]},
  {form:'Schedule C',title:/\bschedule\s+c\b[\s\S]{0,80}?profit or loss from business/i,lines:[
    {key:'grossReceipts',label:/gross receipts or sales/i,name:'Gross receipts or sales'},
    // Read so gross receipts never stand in for revenue when something was returned (Codex review of #115).
    {key:'returns',label:/returns and allowances/i,name:'Returns and allowances',check:true},
    {key:'cogs',label:/cost of goods sold/i,name:'Cost of goods sold'},
    {key:'grossProfit',label:/gross profit\b/i,name:'Gross profit'},
    {key:'grossIncome',label:/gross income\b/i,name:'Gross income',check:true},
    {key:'expenses',label:/total expenses before expenses for business use of home/i,name:'Total expenses',check:true},
    {key:'tentative',label:/tentative profit\s*(?:or\s*)?\(loss\)/i,name:'Tentative profit or (loss)',check:true},
    {key:'depreciation',label:/depreciation and section 179/i,name:'Depreciation and section 179 expense deduction'},
    {key:'interest',label:/interest\b(?!\s+income)/i,name:'Interest'},
    {key:'income',label:/net profit or\s*\(loss\)/i,name:'Net profit or (loss)'}]},
  {form:'941',title:/\bform\s+941\b[\s\S]{0,200}?quarterly federal tax return/i,lines:[
    {key:'employees',label:/number of employees who received wages/i,name:'Number of employees who received wages',count:true},
    {key:'wages',label:/wages, tips,? and other compensation/i,name:'Wages, tips, and other compensation'}]},
];

/** The one calendar tax year a page names, or 0 when it names none or several, or a fiscal period. */
export function pageYear(text:string){
  // A filled-in fiscal period ("tax year beginning July 1, 2025, ending June 30, 2026") is not the calendar year
  // printed on the form: such a page is left for a person (review of #115).
  // Docling can put the dates in table cells of their own ("| tax year beginning | 07/01/2025 | ending |"), so cell bars
  // count as spaces here, and an ISO date ("2025-07-01") counts too (follow-up from review of #115).
  if(/tax year beginning\s*[,:]?\s*(?:[A-Za-z]{3,9}\.?\s+\d{1,2}|\d{1,2}\s*[/-]\s*\d{1,2}|\d{4}-\d{1,2}-\d{1,2})/i.test(text.replace(/\|/g,' ')))return 0;
  const years=new Set<number>();
  for(const m of text.matchAll(/\b(?:calendar|tax)\s+year\s+(20\d\d)\b|\bquarter\s+of\s+(20\d\d)\b|\bform\s+[\w-]+(?:\s*-\s*s)?\s*\((20\d\d)\)|profit or loss from business,?\s+(20\d\d)\b|^\s*(20\d\d)\s*$/gim)){
    const y=Number(m[1]||m[2]||m[3]||m[4]||m[5]);if(y>=2000&&y<=2099)years.add(y);
  }
  return years.size===1?[...years][0]:0;
}

/** Signs as the page writes them, made readable: a Unicode minus is a minus, and a minus set apart from the amount
 *  ("- $12,500", "- 12,500") or after the dollar sign ("$-12,500", "$ -12,500") is a loss, not a gain (Codex review of #115, follow-up). A dash
 *  counts only where it starts a cell or follows a space or bracket, so "1120-S" and "21-a" are untouched. */
export const signs=(t:string)=>t.replace(/[\u2212\uFE63\uFF0D]/g,'-').replace(/(^|[\s(|])-\s+(?=\$|\d)/g,'$1-').replace(/\$\s*-\s*(?=\d)/g,'-$');
const MONEY=/\(?-?\$?\s?\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?\)?|\(?-?\$?\s?\d+\.\d{2}\)?|\(?-?\$?\s?\d{4,}\)?/g;
/** The amount printed on a line: the last money figure after the label. A small bare number counts only right after
 *  the line number repeated at the end ("... 21  850"). Form, line and section numbers in the label never count. */
export function lineAmount(rest:string,line:string,count=false):{amount:number;token:string}|null{
  rest=signs(rest);
  // An amount grouped with spaces at the end ("5 000", "5 000.00", "12 500,00") is never read in part: neither its tail
  // nor its last group. It stays unread for a person, unless the first group is just the repeated line number
  // ("2 Cost of goods sold 2 500"), which is the form's own layout (seventh and eighth reviews of #115).
  // A sign, a dollar sign or brackets around it ("(12 500.00)", "-12 500.00") make it no less grouped (Codex review).
  const grouped=rest.match(/(?:^|\s)([(\-$]*)\s*(\d{1,3})((?:[ \u00A0\u2009\u202F]\d{3})+)([.,]\d{1,2})?(\)?)\s*\.?\s*$/);
  // Only a bare repeated line number is the form's layout: with a sign, a bracket, a dollar sign or cents, the whole
  // thing is one amount, and it stays unread (Codex review of #115).
  const layout=!!grouped&&!!line&&grouped[2]===line&&!grouped[1]&&!grouped[4]&&!grouped[5]&&/^[ \u00A0\u2009\u202F]\d{3}$/.test(grouped[3]);
  if(grouped&&!layout)return null;
  const toks=[...rest.matchAll(MONEY)].filter(m=>!/(form|line|lines|section|schedule|sec\.)\s*$/i.test(rest.slice(Math.max(0,m.index!-10),m.index!)));
  let token=toks.at(-1)?.[0];
  if(!token&&line){const m=rest.match(new RegExp(String.raw`\b${line}\s+(\(?-?\d{1,3}\)?)\.?\s*$`,'i'));if(m)token=m[1];}
  // A count is the number after the repeated line number ("1 ... 1  14"); a lone trailing number that is the line number
  // itself is a blank field, never a count of one (review of #115).
  // "1b Returns and allowances 50": a small amount after the label, when the line number leads and is not repeated
  // (sixth review of #115). The line number itself, or a number after "line" or "form", is never the amount.
  // Never the last group of an amount written with spaces ("5 000"): that is left unread (seventh review of #115).
  if(!token&&line&&!count){const m=rest.match(/(?<!\d[ \u00A0\u2009\u202F])(?:^|(?<=\s))(\(?-?\$?\d{1,3}(?:\.\d{2})?\)?)\s*\.?\s*$/);
    if(m&&m[1]!==line&&!/(form|line|lines|section|schedule|sec\.|part)\s*$/i.test(rest.slice(0,m.index!+m[0].indexOf(m[1]))))token=m[1];}
  if(!token&&count){const m=line?rest.match(new RegExp(String.raw`\b${line}\s+(\d{1,6})\s*\.?\s*$`,'i')):rest.match(/(\d{1,6})\s*\.?\s*$/);if(m&&m[1]!==line)token=m[1];}
  if(!token)return null;
  const neg=/^\(.*\)$/.test(token.trim())||/^\(?-/.test(token.trim());
  const n=Number(token.replace(/[^\d.]/g,''));
  if(!Number.isFinite(n))return null;
  return {amount:neg?-n:n,token:token.trim()};
}

/** Reads the first page of each supported form in a document. Pages that are not a form's first page are skipped. */
export function readTaxPages(doc:{fileId:string;name:string;pages:{page:number;text:string}[]}):TaxPage[]{
  const out:TaxPage[]=[];
  for(const p of doc.pages){
    const def=forms.find(f=>f.title.test(p.text));if(!def)continue;
    const year=pageYear(p.text);if(!year)continue;
    const figures:TaxFigure[]=[],missing:string[]=[];
    // Matched with table bars and runs of spaces tidied; quoted as the page prints it.
    // A Unicode minus (−12,500) is a minus for reading; the excerpt keeps the page's own character (Codex review).
    // Spaces inside brackets ("(12,500 )") are closed up too, so a loss in brackets keeps its sign (Codex review of #115).
    const minus=(t:string)=>signs(t).replace(/\(\s+(?=[\d$])/g,'(').replace(/(?<=\d)\s+\)/g,')');
    const lines=p.text.split('\n').map(raw=>({raw:raw.trim(),flat:minus(raw).replace(/\|/g,' ').replace(/[ \t]+/g,' ').trim()})).filter(l=>l.flat);
    const unread:TaxKey[]=[];
    for(const d of def.lines){
      let hit=false,seen=false,seenRest='',ambiguous=false;
      for(const {raw,flat} of lines){
        // "Line 21 Ordinary business income (loss) ...", "21 Ordinary ...", "c Balance ..." or the label alone.
        const m=flat.match(new RegExp(String.raw`^(?:line\s+)?(\d{1,2}[a-c]?|[a-c](?=\s))?\.?\s*(?:`+d.label.source+')','i'));
        if(!m)continue;
        seen=true;seenRest=flat.slice(m[0].length);
        const lead=m[1]&&/^\d/.test(m[1])?m[1]:'';
        let rest=flat.slice(m[0].length);
        // A table row from Docling keeps its cells: the amount is the last cell, and an empty last cell, or one that is
        // only the line number, is a blank field (review of #115).
        // Cells keep their places: only the bars at the very start and end of the row are dropped, so an empty amount
        // cell stays empty and a small amount ("50") is never taken for a line number (fifth review of #115).
        let a:{amount:number;token:string}|null=null,tableLine='';
        if(raw.includes('|')){
          const cells=minus(raw).split('|').map(c=>c.trim());if(raw.startsWith('|'))cells.shift();if(raw.endsWith('|'))cells.pop();
          const at=cells.findIndex(c=>d.label.test(c));if(at<0)continue;
          const isLine=(c:string)=>/^\d{1,2}[a-c]?$/i.test(c),isAmt=(c:string)=>/^\(?-?\$?\s*(\d{1,3}(?:,\d{3})+|\d+)(\.\d{2})?\)?$/.test(c);
          let after=cells.slice(at+1);
          // Another label after this one: the row holds more than one field (two columns of expenses). A person reads
          // it rather than code giving one field another's number (Codex review of #115).
          if(after.some(c=>c&&!isAmt(c)&&!isLine(c))){ambiguous=true;continue;}
          // Dollars and cents in two cells, as on Form 941 ("212,400 | 00"): one amount.
          let cents='';
          if(after.length>=2&&/^\d{2}$/.test(after.at(-1)!)&&isAmt(after.at(-2)!)&&!isLine(after.at(-2)!)){cents=after.at(-1)!;after=after.slice(0,-1);}
          const last=after.at(-1)||'',filled=after.filter(Boolean);
          // The printed line in its own cell before the amount ("| c | Balance | 2c | 850,000 |") is kept for the citation.
          if(after.length>=2&&isLine(after.at(-2)!))tableLine=after.at(-2)!;
          // [label, 2b]: the only cell after the label is the line number when it has a letter or repeats the leading one.
          if(!last||(after.length===1&&(/^\d{1,2}[a-c]$/i.test(last)||last===lead)))continue;
          // More than a line number and one amount: which number is this field's cannot be told.
          if(filled.length>2||(filled.length===2&&!isLine(filled[0]))){ambiguous=true;continue;}
          const m=last.match(/^\(?-?\$?\s*(\d{1,3}(?:,\d{3})+|\d+)(\.\d{2})?\)?$/);if(!m)continue;
          if(d.count&&(!/^\d{1,6}$/.test(last)||cents))continue;
          const n=Number((m[1]+(m[2]||(cents?'.'+cents:''))).replace(/,/g,''));a={amount:/^\(|^-/.test(last)?-n:n,token:last};
          rest=' '+last;
        }else a=lineAmount(rest,lead,d.count);
        if(!a)continue;
        // The line as printed: the number before the label, or the one repeated beside the amount ("c Balance ... 1c").
        const tail=rest.match(new RegExp(String.raw`\b(\d{1,2}[a-c]?)\s+`+a.token.replace(/[.*+?^${}()|[\]\\$]/g,'\\$&')+String.raw`\s*\.?\s*$`));
        const line=lead||tableLine||tail?.[1]||'';
        figures.push({form:def.form,year,key:d.key,line,label:d.name,amount:a.amount,fileId:doc.fileId,name:doc.name,page:p.page,excerpt:raw.slice(0,300)});
        hit=true;break;
      }
      // Printed but unreadable: something other than the line number, dot leaders and the form's own instructions sits
      // where the amount goes ("(illegible)", a smudge). A line left blank is not unread.
      // An amount grouped with spaces ("5 000") is unread too: it is never taken as zero or as its last group.
      if(!hit&&ambiguous)unread.push(d.key);
      else if(!hit&&seen&&/\d[ \u00A0\u2009\u202F]\d{3}(?![\d])/.test(seenRest))unread.push(d.key);
      else if(!hit&&seen&&seenRest.replace(/\((see|attach)[^)]*\)/gi,'').replace(/\b(subtract|add|line|lines|from|through|and|enter|here|the|of|to|form)\b/gi,'').replace(/\b\d{1,4}[a-c]?\b/gi,'').replace(/[-.\s$|_,:;()]/g,''))unread.push(d.key);
      if(!hit&&d.key!=='revenue'&&!d.check)missing.push(d.name);
    }
    out.push({form:def.form,year,fileId:doc.fileId,name:doc.name,page:p.page,figures,missing,...(unread.length?{unread}:{})});
  }
  return out;
}

/** The form as people write it: "Form 1120-S", "Schedule C (Form 1040)". */
export const formName=(f:TaxForm)=>f==='Schedule C'?'Schedule C (Form 1040)':'Form '+f;
const toField:Partial<Record<TaxKey,RecastField>>={revenue:'revenue',grossReceipts:'revenue',cogs:'cogs',grossProfit:'grossProfit',officers:'taxOfficerComp',partners:'taxOfficerComp',interest:'interest',depreciation:'depreciation',income:'taxIncome'};
/** Tax-form figures as recast lines, one per field and year; the balance after returns wins over gross receipts. */
export function taxRecastLines(pages:TaxPage[]):ExtractedLine[]{
  const out:ExtractedLine[]=[];
  for(const tp of pages){
    // Gross receipts stand in for revenue only when nothing was returned: with returns on the page and no balance read,
    // revenue is left for a person rather than overstated (review of #115).
    const returns=tp.figures.find(f=>f.key==='returns')?.amount||0;
    const figs=tp.figures.filter(f=>!(f.key==='grossReceipts'&&(tp.figures.some(g=>g.key==='revenue')||returns!==0||tp.unread?.includes('returns'))));
    for(const f of figs){
      const field=toField[f.key];if(!field)continue;
      // Two returns that disagree for the same year and field (an amended return, a second Schedule C) propose
      // neither: a person chooses (formConflicts). The same figure twice is one figure (Codex review of #115).
      if(conflicts(pages).some(c=>c.year===f.year&&c.field===field))continue;
      if(out.some(l=>l.year===f.year&&l.field===field))continue;
      out.push({year:f.year,field,label:`${formName(f.form)} (${f.year})${f.line?`, line ${f.line}`:''}: ${f.label}`,amount:f.amount,fileId:f.fileId,name:f.name,page:f.page,excerpt:f.excerpt,confidence:'high'});
    }
  }
  return out;
}

/** Form figures stored with a draft that still have an accepted document: a return sent back for changes is never
 *  applied from an old draft (Codex review of #115). */
export function liveFormLines<L extends {fileId:string}>(stored:L[],accepted:{fileId:string}[]):L[]{return stored.filter(l=>accepted.some(a=>a.fileId===l.fileId));}
/** Plain names for the fields a return can propose. */
export const formFieldName:Partial<Record<RecastField,string>>={revenue:'revenue',cogs:'cost of goods sold',grossProfit:'gross profit',taxOfficerComp:'officer pay',interest:'interest',depreciation:'depreciation',taxIncome:'business income'};
/** Year and field pairs where two code-read returns give different amounts, with both figures. */
export function formConflicts(pages:TaxPage[]){return conflicts(pages);}
function conflicts(pages:TaxPage[]){
  const seen=new Map<string,TaxFigure>(),out:{year:number;field:RecastField;figures:TaxFigure[]}[]=[];
  for(const tp of pages)for(const f of tp.figures){
    const field=toField[f.key];if(!field||f.key==='grossReceipts')continue;
    const k=f.year+'|'+field,first=seen.get(k);
    if(!first){seen.set(k,f);continue;}
    if(first.amount===f.amount)continue;
    const c=out.find(x=>x.year===f.year&&x.field===field);if(c)c.figures.push(f);else out.push({year:f.year,field,figures:[first,f]});
  }
  return out;
}
/** The pages read by code, so the model is asked only about the rest. */
export function claimedPages(pages:TaxPage[]){return new Set(pages.map(p=>p.fileId+'#'+p.page));}
export function withoutClaimed<T extends Pick<DocInput,'fileId'|'pages'>>(docs:T[],claimed:Set<string>):T[]{
  return docs.map(d=>({...d,pages:d.pages.filter(p=>!claimed.has(d.fileId+'#'+p.page))})).filter(d=>d.pages.length>0);
}
