// Resources: Kalling's guides and tools, and later insights, news, articles and podcasts, for owners and buyers. Each entry points to a page that
// already exists on the site; nothing here is a figure, so nothing here needs a source of its own.
import {publishedArticles} from './articles.ts';
export type ResourceKind='Guide'|'Tool'|'Insight'|'News'|'Article'|'Podcast';
/** The labels a reader filters by, in this order. A label shows only once something carries it. */
export const resourceLabels:{kind:ResourceKind;label:string}[]=[{kind:'Guide',label:'Guides'},{kind:'Tool',label:'Tools'},{kind:'Insight',label:'Insights'},{kind:'News',label:'News'},{kind:'Article',label:'Articles'},{kind:'Podcast',label:'Podcasts'}];
export const labelsInUse=(list:Resource[]=resources)=>resourceLabels.filter(l=>list.some(r=>r.kind===l.kind));
export type Audience='Owners'|'Buyers';
export type Resource={id:string;kind:ResourceKind;audience:Audience;title:string;summary:string;href:string;published?:string;download?:boolean};

export const resources:Resource[]=[
  {id:'sale-guide',kind:'Guide',audience:'Owners',title:'Selling an HVAC company in New Jersey and New York',summary:'What your company is worth, what to gather, licenses, state tax filings and how buyers pay. Every rule links to its source.',href:'/guide',published:'2026-12-05',download:true},
  {id:'valuation',kind:'Tool',audience:'Owners',title:'Free valuation',summary:'An estimate from your own numbers, with every adjustment shown and what would raise it.',href:'/value'},
  {id:'license-check',kind:'Tool',audience:'Owners',title:'License check',summary:'Who holds your HVAC license after the sale, in four questions, with the New Jersey and New York rules behind each answer.',href:'/license-check'},
  {id:'how-selling-works',kind:'Guide',audience:'Owners',title:'How selling works',summary:'The five steps from first call to closing, and how your name stays private.',href:'/sell'},
  {id:'how-buying-works',kind:'Guide',audience:'Buyers',title:'How buying works',summary:'Your profile, confidentiality agreements, approval and what you see at each step.',href:'/buy'},
  {id:'sba-check',kind:'Tool',audience:'Buyers',title:'SBA check on every listing',summary:'Loan payments and coverage at the asking price, on each live listing.',href:'/listings'},
  // Published articles join the list on their own; drafts never do.
  ...publishedArticles().map(a=>({id:'article-'+a.slug,kind:'Article' as const,audience:a.audience,title:a.title,summary:a.summary,href:'/resources/'+a.slug,published:a.published})),
];
export const audiences:Audience[]=['Owners','Buyers'];
/** Newest dated items first, then the rest in the order above. */
export const resourcesFor=(a:Audience,kind?:ResourceKind|'')=>resources.filter(r=>r.audience===a&&(!kind||r.kind===kind)).map((r,i)=>({r,i})).sort((x,y)=>(y.r.published||'').localeCompare(x.r.published||'')||x.i-y.i).map(x=>x.r);
