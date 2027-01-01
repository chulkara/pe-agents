// The Exit Engine concierge's script (Karan, Dec 28 IA; the Harvey concierge pattern, Dec 31).
// A fully scripted guide for the Maximize your valuation page: plain code matches keywords in the
// owner's question to one of the canned answers below, written from the page's own content. No model
// is ever called, in the browser or anywhere else (hard rule 4 and the static public site), and
// nothing the owner types leaves the page: the only way out is a mailto draft the owner sends
// themselves (hard rule 2 - public intake stays off). Every answer ends with a gentle next step.

export const CONTACT_EMAIL='hello@kalling.co';

/** The editable sentence behind "Talk to a person": a mailto draft the owner sends - or rewrites,
 *  or discards - in their own mail app. Nothing is collected or sent by this page. */
export function contactMailto(){
  const subject='Raising my company\u2019s value';
  const body='Hello Kalling - I run an HVAC company and I\u2019d like to talk about raising its value before a sale.';
  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

/** What an answer offers as its next step. The page decides how each kind looks:
 *  plans scrolls to the tiers, estimate links to the free valuation, contact opens the mailto draft. */
export type NextStep={kind:'plans'|'estimate'|'contact';label:string};
export type Answer={text:string;next:NextStep};

const plans=(label='See the plans'):NextStep=>({kind:'plans',label});
const estimate:NextStep={kind:'estimate',label:'Get your free estimate'};
const contact:NextStep={kind:'contact',label:'Talk to a person'};

type Entry={keys:string[];answer:Answer};

// The script, written from the Maximize page: the five services, the three tiers, the free
// estimate and who approves what. Keyword matching is literal and case-insensitive.
const script:Entry[]=[
  {keys:['raise','most','increase','improve','grow','worth more','higher price','multiple'],
    answer:{text:'Recurring revenue is the first thing a buyer prices, so a maintenance plan on your website usually moves the number most. After that: showing up where customers and buyers search, steady posting from your real jobs, and clean, tidy operations. The plans put all of that to work, and you approve every step.',next:plans()}},
  {keys:['monthly','month','pro plan','improvement plan','include','included','subscription','what do i get','comes with'],
    answer:{text:'The monthly Pro plan runs everything at once: a month of social posts drafted from your real jobs for your approval, operations, finance and outreach agents clearing the admin, search tuned so you show up where customers and buyers look - AI answers included - and your website and branding kept fresh. You can cancel any time, and the price is agreed before you start.',next:plans()}},
  {keys:['person','human','someone','call','phone','speak','talk to','email','contact','reach you','get in touch'],
    answer:{text:'Email is the door: write to hello@kalling.co and a person - not an agent - reads it and replies with what fits your company, what it costs and when it can start. The button below opens a draft in your own mail app with a sentence you can edit or replace. Nothing is sent until you press send.',next:contact}},
  {keys:['social','posts','posting','facebook','instagram','post for me'],
    answer:{text:'The social media agent drafts a month of posts from your real jobs and photos - before and afters, the crew, why a maintenance plan pays. You approve the batch in about five minutes and it publishes on schedule. Nothing is posted without your yes. It comes with the Pro plan.',next:plans()}},
  {keys:['agent','agents','streamline','streamlined','office','admin','operations','dispatch','invoices','books','paperwork','back office','evenings'],
    answer:{text:'Operations, finance and outreach agents clear the admin that eats your evenings: dispatch notes filed, schedules tightened, invoices chased, books kept clean, quote follow-ups drafted. Every action lands as a draft a person approves - nothing moves on its own. It comes with the Pro plan.',next:plans()}},
  {keys:['seo','aeo','search','google','ai answer','ai answers','found','ranking','show up'],
    answer:{text:'Search tune-up means showing up where customers and buyers look, including AI answers - more calls now, and a stronger story when you sell. It comes on its own as an Individual project or as part of the monthly Pro plan.',next:plans()}},
  {keys:['brand','branding','logo','trucks','uniforms','look','refresh','proposal'],
    answer:{text:'The branding refresher tightens your name, logo, trucks, uniforms and proposal templates into one look a buyer recognizes as a real business. It comes on its own as an Individual project or as part of the monthly Pro plan.',next:plans()}},
  {keys:['website','web site','site design','web design','online booking','book a visit'],
    answer:{text:'The website is fast, plain-worded and built to book visits - it pays for itself in calls before it ever impresses a buyer. It comes on its own as an Individual project or as part of the monthly Pro plan.',next:plans()}},
  {keys:['price','prices','cost','costs','how much','pricing','fee','fees','pay','expensive','cheap'],
    answer:{text:'There are no prices on this page on purpose: every company is scoped first, and the price is agreed before any work starts. Email us and a person replies with what fits your company, what it costs and when it can start. Nothing begins until you say yes.',next:contact}},
  {keys:['estimate','valuation','worth','value my company','what is my company worth','appraisal','free'],
    answer:{text:'The free estimate takes about two minutes: move three sliders - revenue, owner pay plus profit, and the share from service and maintenance - and the range updates as you go, computed from your own numbers. Nobody sees your numbers unless you ask for a review.',next:estimate}},
  {keys:['approve','approval','approves','control','safe','trust','privacy','my data','who says yes','permission'],
    answer:{text:'A person says yes at every step. Agents only draft - posts, follow-ups, filings - and nothing reaches a customer, a buyer or anyone else until you approve it. Your numbers are computed in code and stay yours. If that sounds right, the plans show how it works day to day.',next:plans()}},
  {keys:['ultra','advisor','dedicated','quarterly','individual','a la carte','one thing','single project','pick one'],
    answer:{text:'There are three ways in. Individual is one thing done well - website, branding or a search tune-up - scoped and priced before work starts. Pro is the monthly plan with everything working at once. Ultra is all of Pro plus a dedicated advisor, quarterly valuation reviews and first place in the build queue.',next:plans('Compare the plans')}},
  {keys:['start','begin','how long','timeline','when can','soon','ready'],
    answer:{text:'Starting is one email: a person replies with what fits your company, what it costs and when it can start. Nothing begins until you say yes.',next:contact}},
];

/** The polite fallback: this guide is scripted, so a question it can't match goes to a person. */
export const fallback:Answer={
  text:'This guide is scripted - it can only answer questions about what\u2019s on this page, and that one needs a person. Email us and a real person reads it and replies. Nothing you type here leaves this page.',
  next:contact};

export const suggestedQuestions=[
  'What would raise my company\u2019s value the most?',
  'What does the monthly improvement plan include?',
  'How do I talk to a person?',
];

/** Plain keyword routing: the entry matching the most keywords wins; ties go to the earlier entry;
 *  no match gets the fallback. No model, no network - just this. */
const norm=(s:string)=>' '+s.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()+' ';
export function answerQuestion(question:string):Answer{
  const q=norm(question);
  let best:Entry|null=null,bestScore=0;
  for(const e of script){
    const score=e.keys.reduce((n,k)=>n+(q.includes(norm(k))?1:0),0);
    if(score>bestScore){best=e;bestScore=score;}
  }
  return best?best.answer:fallback;
}

/** Every line the guide can say, for the tests: plain dashes, a next step on each. */
export const allAnswers=():Answer[]=>[...script.map(e=>e.answer),fallback];
