// Tax forms read by code (Dec 16). Federal returns print each figure on a numbered line with a fixed label, so the
// first page of a Form 1120-S, Form 1065, Schedule C or Form 941 is read here, line by line, without a model. Each
// figure keeps the line number and label as printed, the page and the exact text it came from. Lines are found by
// their label, never by an assumed line number, because numbers move between form years (the line number shown is the
// one printed on the return). A page that names more than one tax year, or no tax year, is left for a person or the
// model: a figure is never guessed. Nothing here sends anything anywhere.
import type {ExtractedLine,RecastField,DocInput} from './drafting.ts';

export type TaxForm='1120-S'|'1065'|'Schedule C'|'941';
export type TaxKey='revenue'|'grossReceipts'|'cogs'|'grossProfit'|'officers'|'partners'|'interest'|'depreciation'|'income'|'employees'|'wages';
export type TaxFigure={form:TaxForm;year:number;key:TaxKey;line:string;label:string;amount:number;fileId:string;name:string;page:number;excerpt:string};
export type TaxPage={form:TaxForm;year:number;fileId:string;name:string;page:number;figures:TaxFigure[];missing:string[]};

type LineDef={key:TaxKey;label:RegExp;name:string;count?:boolean};
const common:LineDef[]=[
  {key:'grossReceipts',label:/gross receipts or sales/i,name:'Gross receipts or sales'},
  {key:'revenue',label:/balance\.?\s*subtract line 1b/i,name:'Balance (gross receipts less returns)'},
  {key:'cogs',label:/cost of goods sold/i,name:'Cost of goods sold'},
  {key:'grossProfit',label:/gross profit\b/i,name:'Gross profit'},
];
/** The page-one title of each form, and the lines read from it. */
const forms:{form:TaxForm;title:RegExp;lines:LineDef[]}[]=[
  {form:'1120-S',title:/\bform\s+1120-?\s?s\b[\s\S]{0,200}?income tax return for an s corporation/i,lines:[...common,
    {key:'officers',label:/compensation of officers/i,name:'Compensation of officers'},
    {key:'interest',label:/interest\b(?!\s+income)/i,name:'Interest'},
    {key:'depreciation',label:/depreciation\b/i,name:'Depreciation'},
    {key:'income',label:/ordinary business income\s*\(loss\)/i,name:'Ordinary business income (loss)'}]},
  {form:'1065',title:/\bform\s+1065\b[\s\S]{0,200}?return of partnership income/i,lines:[...common,
    {key:'partners',label:/guaranteed payments to partners/i,name:'Guaranteed payments to partners'},
    {key:'interest',label:/interest\b(?!\s+income)/i,name:'Interest'},
    {key:'depreciation',label:/depreciation\b/i,name:'Depreciation'},
    {key:'income',label:/ordinary business income\s*\(loss\)/i,name:'Ordinary business income (loss)'}]},
  {form:'Schedule C',title:/\bschedule\s+c\b[\s\S]{0,80}?profit or loss from business/i,lines:[
    {key:'grossReceipts',label:/gross receipts or sales/i,name:'Gross receipts or sales'},
    {key:'cogs',label:/cost of goods sold/i,name:'Cost of goods sold'},
    {key:'grossProfit',label:/gross profit\b/i,name:'Gross profit'},
    {key:'depreciation',label:/depreciation and section 179/i,name:'Depreciation and section 179 expense deduction'},
    {key:'interest',label:/interest\b(?!\s+income)/i,name:'Interest'},
    {key:'income',label:/net profit or\s*\(loss\)/i,name:'Net profit or (loss)'}]},
  {form:'941',title:/\bform\s+941\b[\s\S]{0,200}?quarterly federal tax return/i,lines:[
    {key:'employees',label:/number of employees who received wages/i,name:'Number of employees who received wages',count:true},
    {key:'wages',label:/wages, tips,? and other compensation/i,name:'Wages, tips, and other compensation'}]},
];

/** The one tax year a page names, or 0 when it names none or several. */
export function pageYear(text:string){
  const years=new Set<number>();
  for(const m of text.matchAll(/\b(?:calendar|tax)\s+year\s+(20\d\d)\b|\bquarter\s+of\s+(20\d\d)\b|\bform\s+[\w-]+(?:\s*-\s*s)?\s*\((20\d\d)\)|profit or loss from business,?\s+(20\d\d)\b|^\s*(20\d\d)\s*$/gim)){
    const y=Number(m[1]||m[2]||m[3]||m[4]||m[5]);if(y>=2000&&y<=2099)years.add(y);
  }
  return years.size===1?[...years][0]:0;
}

const MONEY=/\(?-?\$?\s?\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?\)?|\(?-?\$?\s?\d+\.\d{2}\)?|\(?-?\$?\s?\d{4,}\)?/g;
/** The amount printed on a line: the last money figure after the label. A small bare number counts only right after
 *  the line number repeated at the end ("... 21  850"). Form, line and section numbers in the label never count. */
export function lineAmount(rest:string,line:string,count=false):{amount:number;token:string}|null{
  const toks=[...rest.matchAll(MONEY)].filter(m=>!/(form|line|lines|section|schedule|sec\.)\s*$/i.test(rest.slice(Math.max(0,m.index!-10),m.index!)));
  let token=toks.at(-1)?.[0];
  if(!token&&line){const m=rest.match(new RegExp(String.raw`\b${line}\s+(\(?-?\d{1,3}\)?)\.?\s*$`,'i'));if(m)token=m[1];}
  if(!token&&count){const m=rest.match(/(\d{1,6})\s*\.?\s*$/);if(m)token=m[1];}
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
    const lines=p.text.split('\n').map(raw=>({raw:raw.trim(),flat:raw.replace(/\|/g,' ').replace(/[ \t]+/g,' ').trim()})).filter(l=>l.flat);
    for(const d of def.lines){
      let hit=false;
      for(const {raw,flat} of lines){
        // "Line 21 Ordinary business income (loss) ...", "21 Ordinary ...", "c Balance ..." or the label alone.
        const m=flat.match(new RegExp(String.raw`^(?:line\s+)?(\d{1,2}[a-c]?|[a-c](?=\s))?\.?\s*(?:`+d.label.source+')','i'));
        if(!m)continue;
        const rest=flat.slice(m[0].length),lead=m[1]&&/^\d/.test(m[1])?m[1]:'';
        const a=lineAmount(rest,lead,d.count);
        if(!a)continue;
        // The line as printed: the number before the label, or the one repeated beside the amount ("c Balance ... 1c").
        const tail=rest.match(new RegExp(String.raw`\b(\d{1,2}[a-c]?)\s+`+a.token.replace(/[.*+?^${}()|[\]\\$]/g,'\\$&')+String.raw`\s*\.?\s*$`));
        const line=lead||tail?.[1]||'';
        figures.push({form:def.form,year,key:d.key,line,label:d.name,amount:a.amount,fileId:doc.fileId,name:doc.name,page:p.page,excerpt:raw.slice(0,300)});
        hit=true;break;
      }
      if(!hit&&d.key!=='revenue')missing.push(d.name);
    }
    out.push({form:def.form,year,fileId:doc.fileId,name:doc.name,page:p.page,figures,missing});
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
    const figs=tp.figures.filter(f=>!(f.key==='grossReceipts'&&tp.figures.some(g=>g.key==='revenue')));
    for(const f of figs){
      const field=toField[f.key];if(!field)continue;
      if(out.some(l=>l.year===f.year&&l.field===field))continue;
      out.push({year:f.year,field,label:`${formName(f.form)} (${f.year})${f.line?`, line ${f.line}`:''}: ${f.label}`,amount:f.amount,fileId:f.fileId,name:f.name,page:f.page,excerpt:f.excerpt,confidence:'high'});
    }
  }
  return out;
}

/** The pages read by code, so the model is asked only about the rest. */
export function claimedPages(pages:TaxPage[]){return new Set(pages.map(p=>p.fileId+'#'+p.page));}
export function withoutClaimed<T extends Pick<DocInput,'fileId'|'pages'>>(docs:T[],claimed:Set<string>):T[]{
  return docs.map(d=>({...d,pages:d.pages.filter(p=>!claimed.has(d.fileId+'#'+p.page))})).filter(d=>d.pages.length>0);
}
