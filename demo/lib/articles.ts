// Articles under Resources. Each is written in Kalling's voice, edited and approved by Karan before it is published,
// with every rule and figure linked to its source. Drafts sit in articleDrafts.ts: never listed, never in the public
// build, and previewed only while the site runs locally. Publishing = moving one here with status 'published' and a date.
// Body text is a small, safe subset of markdown: paragraphs, "1." and "-" lists, pipe tables, **bold** and [links](url).
import type {Audience} from './resources.ts';

export type ArticleSource={title:string;url:string};
export type Article={slug:string;title:string;summary:string;audience:Audience;status:'draft'|'published';published?:string;checkedOn:string;
  sections:{heading:string;body:string}[];sources:ArticleSource[]};

/** Published articles only. Drafts live in articleDrafts.ts, which the public build never includes. */
export const articles:Article[]=[
  {slug:'what-a-buyer-looks-for',title:'What a buyer looks for in an HVAC company',audience:'Owners',status:'published',published:'2026-12-09',checkedOn:'2026-12-06',
    summary:'The eight things every buyer checks, and what to do this year so your company passes.',
    sections:[
      {heading:'What a buyer is really buying',body:`A buyer is not buying your trucks or your phone number. They are buying the next five years of earnings, and the confidence that those earnings will still be there when you are not.

The people who buy HVAC companies in New Jersey and New York fall into a few groups: a technician or manager ready to own, a first-time buyer with an SBA loan, a nearby contractor adding a territory, and investors building a group of companies. Each asks different questions, but they all start from the same list.`},
      {heading:'The eight things every buyer checks',body:`| What they check | What they want to see | Why it matters |
| --- | --- | --- |
| Earnings | What the owner takes home plus pre-tax profit, with one-time costs shown separately and explained | The price is a multiple of these earnings, so every unexplained number lowers it |
| Recurring revenue | A list of maintenance agreements: how many, what each pays, and how many renew each year | Agreements bring customers back every season and make next year predictable |
| Service and installs | How revenue splits between service, maintenance and new equipment, residential and commercial | Service work repeats; big install years can swing |
| How much depends on you | Who sells, who schedules, who the customers call, and what happens when you take a week off | A company that runs without the owner is worth more and is easier to finance |
| Team and license | Who the technicians are, how long they have stayed, and who holds the license | In New Jersey, an HVACR company needs a licensed master HVACR contractor as its bona fide representative ([N.J.S.A. 45:16A-2](https://njconsumeraffairs.gov/Proposals/Pages/HVACR-06172019-proposal.aspx)), and that person must own at least one percent of the business ([N.J.S.A. 45:16A-2](https://law.justia.com/codes/new-jersey/title-45/section-45-16a-2/)). If that is you, the buyer needs a plan |
| Customers | No single customer, builder or property manager making up a large share of revenue | One lost account should not sink the year |
| Records | Three years of profit and loss statements and tax returns that agree with each other, and this year so far | Clean records shorten diligence and keep the price where it started |
| Equipment and refrigerants | Vans, tools and inventory in working order, and technicians trained on the newer refrigerants | EPA rules limit new residential and light commercial air conditioning and heat pump systems to refrigerants with a global warming potential of 700 or less, and EPA revised the deadlines for installing older equipment in May 2026 ([EPA](https://www.epa.gov/hfcs/regulatory-actions-technology-transitions)) |

Buyers who borrow add one more test. For a complete change of ownership, the SBA requires the buyer to put in at least 10% of the project cost ([SBA](https://www.sba.gov/article/2023/08/10/business-loan-program-improvements)), and most change-of-ownership loans need the business's cash flow to cover the loan payments at least 1.25 times ([PilieroMazza](https://www.pilieromazza.com/?p=27593)). Steady, documented earnings are what make those numbers work.`},
      {heading:'What to do this year',body:`Most of the list takes months, not days, so start long before you plan to sell.

1. Put your maintenance agreements in one list, with what each pays and when it renews.
2. Ask your accountant to show one-time costs and what you pay yourself on their own lines.
3. Write down who does what when you are away, and hand one of those jobs to someone else.
4. Decide who will hold the license after you, and talk to them early.
5. Keep three years of statements and returns together, so they are ready when a buyer asks.

Kalling's [free valuation](https://kalling.co/value) shows what your company is worth today and which of these would raise the price most, worked out from your own numbers. The [guide to selling in New Jersey and New York](https://kalling.co/guide) covers licenses, state filings and financing in more detail.`},
    ],
    sources:[
      {title:'NJ Division of Consumer Affairs: HVACR rule proposal citing N.J.S.A. 45:16A-2',url:'https://njconsumeraffairs.gov/Proposals/Pages/HVACR-06172019-proposal.aspx'},
      {title:'N.J.S.A. 45:16A-2, definitions (Justia)',url:'https://law.justia.com/codes/new-jersey/title-45/section-45-16a-2/'},
      {title:'EPA: regulatory actions, technology transitions',url:'https://www.epa.gov/hfcs/regulatory-actions-technology-transitions'},
      {title:'SBA: business loan program improvements',url:'https://www.sba.gov/article/2023/08/10/business-loan-program-improvements'},
      {title:'PilieroMazza: SOP 50 10 8.1 and debt-service coverage',url:'https://www.pilieromazza.com/?p=27593'},
    ]}
];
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
