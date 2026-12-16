// Real public lists (Dec 16): New Jersey's HVACR licensee list, New York's "Active Corporations" open data, and New
// York City's DCWP licenses. Files are read in the browser, a line at a time, and only heating and cooling rows are
// kept, so even New York's file of millions of companies never sits in memory whole. Nothing from these files is
// saved: only the advisor's decisions are (status, letter, reply). Kalling's attorney must clear outreach to real
// owners before any letter or email built from them is approved or mailed (see lib/outreach.ts).
import {combineAnchors,hvacName,parseCityLicenses,parseFilingList,type FilingRecord,type ProspectSources} from './prospectSources.ts';
import {parseLicenseList,splitLine,type LicenseRecord} from './sourcing.ts';

export type ListKind='nj-licenses'|'ny-filings'|'nyc-licenses';
export const listNames:Record<ListKind,string>={
  'nj-licenses':'New Jersey HVACR licensee list',
  'ny-filings':'New York Active Corporations (data.ny.gov)',
  'nyc-licenses':'New York City DCWP licenses (NYC Open Data)',
};
/** At most this many rows are kept from one file after filtering; the parsers read no more. */
export const KEEP_LIMIT=50000;

/** Which list a file is, from its header row. Null when it is none of the three. */
export function detectList(header:string):ListKind|null{
  const sep=header.includes('\t')?'\t':',',head=splitLine(header.replace(/^﻿/,''),sep).map((h:string)=>h.trim().toLowerCase());
  const has=(re:RegExp)=>head.some((h:string)=>re.test(h));
  if(has(/^dos\s*id$/)&&has(/entity\s*name/))return 'ny-filings';
  if(has(/^(dca\s*)?licen[cs]e\s*(no|num|number|#)$/)&&has(/^business\s*(name|category)$|^industry$/))return 'nyc-licenses';
  if(has(/licen[cs]e\s*(no|num|number|#)|^lic\s*(no|#|num)/)&&has(/profession|licen[cs]e\s*type|board|occupation/))return 'nj-licenses';
  return null;
}

/** A quick first pass on a whole line, before it is split into columns. It may keep a few rows the parser then drops,
 *  never the reverse: every row the parser would keep passes it. */
export const lineFilter:Record<ListKind,(line:string)=>boolean>={
  'nj-licenses':l=>/master/i.test(l)&&/hvac/i.test(l),
  'ny-filings':l=>hvacName.test(l),
  'nyc-licenses':l=>/home\s*improvement/i.test(l)&&hvacName.test(l),
};

export type FilterResult={header:string;text:string;read:number;kept:number;truncated:boolean};
/** Reads a CSV or tab-separated file a line at a time, keeping the header and the rows that pass. A quoted field may
 *  span lines; a row ends at a line break outside quotes. */
export async function filterRows(stream:ReadableStream<Uint8Array>,keep:(line:string)=>boolean,onProgress?:(read:number)=>void):Promise<FilterResult>{
  const reader=stream.pipeThrough(new TextDecoderStream() as unknown as ReadableWritablePair<string,Uint8Array>).getReader();
  let buf='',pending='',quotes=0,header='',read=0,kept=0,truncated=false;const out:string[]=[];
  const take=(row:string)=>{
    if(!header){header=row.replace(/^﻿/,'');return;}
    if(!row.trim())return;
    read++;if(read%50000===0)onProgress?.(read);
    if(kept>=KEEP_LIMIT){truncated=true;return;}
    if(keep(row)){out.push(row);kept++;}
  };
  for(;;){
    const {value,done}=await reader.read();
    if(value)buf+=value;
    // Walk the chunk with a pointer and trim it once, so a long file is read in one pass, never copied line by line.
    let at:number,pos=0;
    while((at=buf.indexOf('\n',pos))>=0){
      const piece=buf.slice(pos,at+1);pos=at+1;
      pending+=piece;for(let i=0;i<piece.length;i++)if(piece.charCodeAt(i)===34)quotes++;
      if(quotes%2===0){take(pending.replace(/\r?\n$/,''));pending='';quotes=0;}
    }
    buf=buf.slice(pos);
    if(done)break;
  }
  if(buf||pending)take((pending+buf).replace(/\r?\n$/,''));
  onProgress?.(read);
  if(!header)throw Error('The file is empty.');
  return {header,text:[header,...out].join('\n'),read,kept,truncated};
}

export type ListReport={kind:ListKind;file:string;read:number;kept:number;owners:number;skipped:number;truncated:boolean};
export type PublicImport={records:LicenseRecord[];sources:ProspectSources;reports:ListReport[];source:string};

/** Turns the filtered files into owners to consider, each linked to the filings that describe it. */
export function buildFromLists(files:{kind:ListKind;file:string;result:FilterResult}[]):PublicImport{
  const byKind=(k:ListKind)=>files.filter(f=>f.kind===k);
  if(!files.length)throw Error('Choose at least one list.');
  for(const k of Object.keys(listNames) as ListKind[])if(byKind(k).length>1)throw Error(`Choose one file for the ${listNames[k]}.`);
  const reports:ListReport[]=[];let nj:LicenseRecord[]=[],city:LicenseRecord[]=[],ny:FilingRecord[]=[];
  for(const f of files){
    const label=`${listNames[f.kind]}, file ${f.file}`;
    const base={kind:f.kind,file:f.file,read:f.result.read,kept:f.result.kept,truncated:f.result.truncated};
    if(f.result.kept===0){reports.push({...base,owners:0,skipped:0});continue;}
    if(f.kind==='nj-licenses'){const r=parseLicenseList(f.result.text,KEEP_LIMIT);nj=r.records;reports.push({...base,owners:nj.length,skipped:r.skipped});}
    else if(f.kind==='nyc-licenses'){const r=parseCityLicenses(f.result.text,label);city=r.records;reports.push({...base,owners:city.length,skipped:r.skipped});}
    else{const r=parseFilingList(f.result.text,'NY',label);ny=r.filings;reports.push({...base,owners:0,skipped:r.skipped});}
  }
  const records=combineAnchors(nj,city,ny);
  const nyReport=reports.find(r=>r.kind==='ny-filings');
  if(nyReport)nyReport.owners=records.filter(r=>r.kind==='NY business filing').length;
  const labels=files.map(f=>`${listNames[f.kind]}, file ${f.file}`);
  return {records,sources:{filings:ny,websites:[],reviews:[],labels},reports,source:labels.join('; ')};
}

/** Plain words for what each file gave. */
export function reportLine(r:ListReport){
  const n=(x:number)=>x.toLocaleString('en-US'),s=(x:number,one:string,many:string)=>`${n(x)} ${x===1?one:many}`;
  const more=r.truncated?` Only the first ${n(KEEP_LIMIT)} matching rows were read: split the file by county to see the rest.`:'';
  if(!r.kept)return `${listNames[r.kind]}: read ${s(r.read,'row','rows')}, none for heating and cooling.`;
  if(r.kind==='ny-filings')return `${listNames[r.kind]}: read ${s(r.read,'row','rows')}, ${s(r.kept-r.skipped,'heating and cooling filing','heating and cooling filings')}, ${s(r.owners,'owner','owners')} not already on the city list.${more}`;
  return `${listNames[r.kind]}: read ${s(r.read,'row','rows')}, ${s(r.owners,'heating and cooling owner','heating and cooling owners')}.${more}`;
}
