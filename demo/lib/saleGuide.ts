// The NJ and NY HVAC sale guide: plain steps for an owner, with every rule, deadline and figure tied to a source.
// Figures Kalling computes (value ranges, the records list) come from the same code the site uses, never typed here.
// Not legal or tax advice: each section says who confirms it.
import {sizeBand} from './hvacValuation.ts';
import {hvacRequestTemplates} from './engagement.ts';
import {SBA_MIN_EQUITY_PCT,SBA_MIN_COVERAGE} from './sba.ts';

export type GuideSource={id:string;title:string;url:string;checkedOn:string};
export type GuideSection={id:string;title:string;summary:string;lede:string;points:{text:string;sources:string[]}[];confirm:string};

const checked='2026-12-05';
export const guideSources:GuideSource[]=[
  {id:'nj-bfr-law',title:'NJ Division of Consumer Affairs: HVACR rule proposal citing N.J.S.A. 45:16A-2',url:'https://njconsumeraffairs.gov/Proposals/Pages/HVACR-06172019-proposal.aspx',checkedOn:checked},
  {id:'nj-bfr-def',title:'N.J.S.A. 45:16A-2, definitions (Justia)',url:'https://law.justia.com/codes/new-jersey/title-45/section-45-16a-2/',checkedOn:checked},
  {id:'nj-bfr-60',title:'N.J.A.C. 13:32A-5.2, bona fide representative reporting (Cornell LII)',url:'https://www.law.cornell.edu/regulations/new-jersey/N-J-A-C-13-32A-5-2',checkedOn:checked},
  {id:'ny-ag-hic',title:'NY Attorney General: hiring a home-improvement contractor',url:'https://ag.ny.gov/publications/hiring-home-improvement-contractor',checkedOn:checked},
  {id:'ny-dos-hic',title:'NY Department of State consumer alert, May 20, 2026',url:'https://dos.ny.gov/news/consumer-alert-nys-department-states-division-consumer-protection-provides-new-yorkers-tips',checkedOn:checked},
  {id:'nj-bulk',title:'NJ Division of Taxation: bulk sale notification and Form C-9600',url:'https://www.nj.gov/treasury/taxation/bulk_sale_act.shtml',checkedOn:checked},
  {id:'nj-bulk-faq',title:'NJ Division of Taxation: bulk sale questions and answers',url:'https://www.nj.gov/treasury/taxation/faqbulksale.shtml',checkedOn:checked},
  {id:'ny-bulk',title:'NY Department of Taxation and Finance: bulk sales (Form AU-196.10)',url:'https://www.tax.ny.gov/pubs_and_bulls/tg_bulletins/st/bulk_sales.htm',checkedOn:checked},
  {id:'sba-equity',title:'SBA: business loan program improvements (10% equity for a change of ownership)',url:'https://www.sba.gov/article/2023/08/10/business-loan-program-improvements',checkedOn:checked},
  {id:'sba-standby',title:'Whiteford: SBA SOP 50 10 8 and seller notes on full standby',url:'https://www.whitefordlaw.com/news-events/client-alert-sba-issues-sop-50-10-8-key-changes-impacting-sba-7a-lending',checkedOn:checked},
  {id:'sba-coverage',title:'PilieroMazza: SOP 50 10 8.1 and debt-service coverage',url:'https://www.pilieromazza.com/?p=27593',checkedOn:checked},
];

const money=(n:number)=>'$'+Math.round(n).toLocaleString('en-US');
/** Kalling's starting ranges, from the valuation code: one row per size band, at the band's sample earnings. */
export function valueRows(){
  return [200000,500000,1000000,2500000].map(sde=>{const b=sizeBand(sde);return {band:b.label,multiples:`${b.lo}× to ${b.hi}×`,example:`${money(sde)} of earnings: ${money(sde*b.lo)} to ${money(sde*b.hi)}`};});
}
/** What to gather first: the same first-round requests the owner portal starts with. */
export function recordsToGather(today:Date|string=new Date()){return hvacRequestTemplates({today}).filter(t=>t.round==='First round').map(t=>t.title);}

export function guideSections():GuideSection[]{return [
  {id:'value',title:'What your company is worth',summary:'Kalling’s starting ranges, and what moves them',lede:'Buyers price an HVAC company as a multiple of its earnings: what the owner takes home plus pre-tax profit, with one-time costs added back.',
    points:[{text:'Kalling starts from the ranges in this table and moves them for service mix, maintenance agreements, how much depends on you, customer concentration and the trend in revenue.',sources:[]},
      {text:'The free valuation page gives your own estimate from your numbers, and shows what would raise it.',sources:[]}],
    confirm:'An advisor checks your estimate against your records before anything is shared.'},
  {id:'records',title:'What to gather first',summary:'Six sets of records that answer most of a buyer’s questions',lede:'Most of a buyer’s questions are answered by six sets of records. You can start with whatever is easiest.',
    points:[{text:'Remove Social Security numbers, full bank account numbers and passwords before uploading. Use Customer A, Customer B instead of names until a buyer is approved.',sources:[]}],
    confirm:'Your records stay in your private owner portal. Buyers see a document only after you approve sharing it.'},
  {id:'nj-license',title:'Your license, in New Jersey',summary:'The bona fide representative, and who holds the license after closing',lede:'In New Jersey the license follows a person, not the company, so the sale needs a plan for who holds it.',
    points:[{text:'A company doing HVACR work in New Jersey must have a bona fide representative who is a licensed master HVACR contractor.',sources:['nj-bfr-law']},
      {text:'That representative must own at least one percent of the business: one percent of the equity, of the net profits and of the net proceeds if the business is sold.',sources:['nj-bfr-def']},
      {text:'If the representative withdraws, the business may keep operating for 60 days while a master HVACR contractor supervises the work.',sources:['nj-bfr-60']},
      {text:'If you are the only license holder, decide early whether the buyer, an employee who holds a master license, or you for a transition period will be the representative after closing.',sources:[]}],
    confirm:'Your attorney and the buyer’s confirm the license plan before signing.'},
  {id:'ny-license',title:'Licenses in New York',summary:'Local licenses, from New York City to Buffalo',lede:'New York has no statewide HVAC contractor license. Licensing is local.',
    points:[{text:'Home-improvement contractors must be licensed in New York City and in Suffolk, Nassau, Westchester, Putnam and Rockland counties.',sources:['ny-ag-hic']},
      {text:'The City of Buffalo licenses them too.',sources:['ny-dos-hic']},
      {text:'List every local license the company holds and who holds it, so the buyer can plan how each one carries on after closing.',sources:[]}],
    confirm:'Your attorney and the buyer’s confirm what each license needs.'},
  {id:'tax',title:'State tax filings before closing',summary:'The bulk-sale notices a buyer files in each state',lede:'When a buyer purchases the company’s assets, both states ask the buyer to tell the tax department before closing, so any sales tax the business owes can be held back.',
    points:[{text:'New Jersey: the buyer files Form C-9600 with a copy of the signed contract, and the Division of Taxation must receive it at least 10 business days before closing.',sources:['nj-bulk','nj-bulk-faq']},
      {text:'New York: the buyer files Form AU-196.10 at least 10 days before paying for or taking possession of the business assets, whichever comes first. The Tax Department answers within 5 business days.',sources:['ny-bulk']},
      {text:'Plan the closing date at least two weeks after the contract is signed, so these filings are not a last-minute delay.',sources:['nj-bulk','ny-bulk']}],
    confirm:'The buyer’s attorney usually files these; your accountant confirms what the business owes.'},
  {id:'financing',title:'How buyers pay',summary:'SBA 7(a) equity, seller notes and loan coverage',lede:'A buyer who borrows may use an SBA 7(a) loan. Its rules shape what they can offer.',
    points:[{text:`For a complete change of ownership, the SBA requires the buyer to put in at least ${SBA_MIN_EQUITY_PCT}% of the project cost.`,sources:['sba-equity']},
      {text:'A seller note can count toward that only if it is on full standby, with no principal or interest paid for the life of the SBA loan, and then for no more than half of the required amount.',sources:['sba-standby']},
      {text:`Under SBA SOP 50 10 8.1, most change-of-ownership loans need the business’s cash flow to cover the loan payments at least ${SBA_MIN_COVERAGE} times.`,sources:['sba-coverage']},
      {text:'Every live listing on Kalling has an SBA check that shows the payments and coverage at its asking price.',sources:[]}],
    confirm:'The buyer’s lender decides eligibility, rate and term.'},
  {id:'kalling',title:'How Kalling runs the sale',summary:'Anonymity, approved buyers and offers you can compare',lede:'You pay only if it sells: Kalling’s fee is paid at closing and nothing before, as your engagement letter sets out.',
    points:[{text:'Your listing is anonymous: no name, town, website or license number.',sources:[]},
      {text:'Buyers sign a confidentiality agreement and an advisor approves each one before they see your name or documents.',sources:[]},
      {text:'You see every offer, and what each one means for you at closing, before you decide.',sources:[]}],
    confirm:'Questions at any step go to your advisor, by call or email, whichever you prefer.'},
];}

export const guideTitle='Selling an HVAC company in New Jersey and New York';
export const guideSubtitle='A guide for owners: what the company is worth, what to gather, licenses, state filings and how buyers pay';
/** The month the sources were last checked, for the cover. */
export const guideEdition=()=>new Date(guideSources[0].checkedOn+'T12:00:00').toLocaleDateString('en-US',{month:'long',year:'numeric'});
/** How the printed guide is laid out: the title page, the contents page, these pages of sections, then the sources
 *  on a page of their own. Each group fits on one Letter or A4 page; the browser test checks the page count. */
export const guidePages:string[][]=[['value','records'],['nj-license','ny-license'],['tax','financing','kalling']];
/** Contents for the printed guide, with the page each section starts on. */
export function guideContents(){
  const s=guideSections(),pageOf=(id:string)=>3+guidePages.findIndex(g=>g.includes(id));
  return [...s.map(x=>({id:x.id,page:pageOf(x.id),title:x.title,summary:x.summary})),{id:'sources',page:3+guidePages.length,title:'Sources',summary:'Where every rule and figure comes from'}];
}
