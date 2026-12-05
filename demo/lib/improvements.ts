// What's improved: the changes owners and buyers would notice, newest first, from the "Updates" table in the
// Kalling Master Document. A `result` is shown only when it was measured; never an estimate or a goal.
export type Improvement={date:string;for:'Owners'|'Buyers'|'Owners and buyers';title:string;body:string;result?:string;pr?:number};

export const improvements:Improvement[]=[
  {date:'2026-12-04',for:'Owners and buyers',pr:64,title:'Better first drafts from Kalling’s AI',
   body:'Research and the cleaned-up earnings summary are now drafted by a stronger open model that still runs on Kalling’s own computer, so documents never go to an outside AI service. A person still checks every draft.',
   result:'On 12 research test cases with fictional companies, it found 82% of the facts a reviewer expected, up from 71%. On earnings summaries, it put every owner expense in the right category, up from 67%.'},
  {date:'2026-12-04',for:'Owners',pr:63,title:'The free valuation is one tap from any page on a phone',
   body:'A small Valuation button now sits in the header next to Menu.'},
  {date:'2026-12-01',for:'Buyers',pr:59,title:'See what it takes to buy one',
   body:'The buying guide has a calculator for the loan, the monthly payment and the cash you need at closing, with the four companies for sale beside it.'},
  {date:'2026-11-30',for:'Owners and buyers',pr:52,title:'Easier to read over photos',
   body:'Every line of text that sits on a photo was checked for contrast.',
   result:'Each measured at 4.5 to 1 or better, the level the accessibility guidelines ask for.'},
  {date:'2026-11-28',for:'Owners and buyers',pr:39,title:'Names stay private until both sides agree',
   body:'Owners and buyers see the signed letter of intent and the closed sale, but each side’s name appears only once both sides are allowed to see it.'},
  {date:'2026-11-28',for:'Owners',pr:41,title:'Plain words, and pages that fit any phone',
   body:'“Confidentiality agreement” instead of legal shorthand, footer links big enough to tap, and the home page checked on screens down to 320 pixels wide.'},
  {date:'2026-11-27',for:'Owners and buyers',pr:34,title:'Offers built on real financing',
   body:'Buyers start an offer from the financing they qualify for: an SBA loan, a seller note or all cash. Owners see what each offer leaves them after Kalling’s fee, from their signed agreement.'},
  {date:'2026-11-26',for:'Buyers',pr:33,title:'Ask the data room a question',
   body:'Buyers who signed the confidentiality agreement get exact quotes, with the page, from the documents they are allowed to see. Owners see how many questions were asked, never the buyer’s searches.'},
  {date:'2026-11-25',for:'Owners',pr:27,title:'See how many buyers fit your business',
   body:'Your sale-ready page shows how many buyers in Kalling’s directory fit, by type and never by name. No buyer is told about your business.'},
  {date:'2026-11-25',for:'Owners',pr:20,title:'Answer the business questions one at a time',
   body:'Like texting: one question, then the next, with a gentle follow-up when an answer is short.'},
  {date:'2026-11-25',for:'Buyers',pr:26,title:'Listings matched to you, with the reason',
   body:'Buyers see the listings that fit their profile, each with a one-line reason.'},
  {date:'2026-11-25',for:'Owners',pr:18,title:'What is holding the price back',
   body:'The sale-ready page shows your value range and ranks what holds the price back by how much each fix could add, worked out in code from your own numbers.'},
  {date:'2026-11-23',for:'Owners',title:'Your CPA and attorney get their own logins',
   body:'You choose exactly which documents they can open, and you can add staff helpers to gather records for you.'},
];

/** Grouped by month for the page, newest first. */
export function byMonth(list:Improvement[]=improvements){
  const out:{month:string;items:Improvement[]}[]=[];
  for(const i of [...list].sort((a,b)=>b.date.localeCompare(a.date))){
    const m=new Date(i.date+'T12:00:00Z').toLocaleDateString('en-US',{month:'long',year:'numeric',timeZone:'UTC'});
    (out.at(-1)?.month===m?out.at(-1)!:(out.push({month:m,items:[]}),out.at(-1)!)).items.push(i);
  }
  return out;
}
