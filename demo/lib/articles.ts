// Articles under Resources. Each is written in Kalling's voice, edited and approved by Karan before it is published,
// with every rule and figure linked to its source. Drafts sit in articleDrafts.ts: never listed, never in the public
// build, and previewed only while the site runs locally. Publishing = moving one here with status 'published' and a date.
// Body text is a small, safe subset of markdown: paragraphs, "1." and "-" lists, pipe tables, **bold** and [links](url).
import type {Audience} from './resources.ts';

export type ArticleSource={title:string;url:string};
export type Article={slug:string;title:string;summary:string;audience:Audience;status:'draft'|'published';published?:string;checkedOn:string;
  sections:{heading:string;body:string}[];sources:ArticleSource[]};

/** Published articles only. Drafts live in articleDrafts.ts, which the public build never includes. */
export const articles:Article[]=[];
export const publishedArticles=()=>articles.filter(a=>a.status==='published'&&a.published);
/** The article for an address: published ones always; drafts only when the local site passes them in. */
export const articleFor=(slug:string,drafts:Article[]=[])=>publishedArticles().find(a=>a.slug===slug)||drafts.find(a=>a.slug===slug);

export type Inline={text:string;bold?:boolean;href?:string};
export type BodyBlock={kind:'p';text:Inline[]}|{kind:'ol'|'ul';items:Inline[][]}|{kind:'table';head:Inline[][];rows:Inline[][][]};
/** Inline text: **bold** and [label](url), nothing else; no HTML is ever passed through. */
export function inline(s:string):Inline[]{
  const out:Inline[]=[];const re=/\*\*([^*]+)\*\*|\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g;let i=0,m:RegExpExecArray|null;
  while((m=re.exec(s))){if(m.index>i)out.push({text:s.slice(i,m.index)});out.push(m[1]!==undefined?{text:m[1],bold:true}:{text:m[2],href:m[3]});i=m.index+m[0].length;}
  if(i<s.length)out.push({text:s.slice(i)});return out;
}
export function parseBody(body:string):BodyBlock[]{
  return body.trim().split(/\n\s*\n/).map(block=>{
    const lines=block.split('\n').map(l=>l.trim());
    if(lines[0].startsWith('|')){const cells=(l:string)=>l.replace(/^\||\|$/g,'').split('|').map(c=>inline(c.trim()));
      return {kind:'table' as const,head:cells(lines[0]),rows:lines.slice(2).map(cells)};}
    if(/^\d+\. /.test(lines[0]))return {kind:'ol' as const,items:lines.map(l=>inline(l.replace(/^\d+\. /,'')))};
    if(lines[0].startsWith('- '))return {kind:'ul' as const,items:lines.map(l=>inline(l.slice(2)))};
    return {kind:'p' as const,text:inline(lines.join(' '))};
  });
}
