// Article drafts for Karan to edit and approve. The public build never includes this file: only the local site loads
// it, to preview. Once approved, an article moves to articles.ts with status 'published' and its date.
import type {Article} from './articles.ts';

export const articleDrafts:Article[]=[
  {slug:'what-a-buyer-looks-for',title:'What a buyer looks for in an HVAC company',audience:'Owners',status:'draft',checkedOn:'2026-12-06',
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

Kalling's [free valuation](https://kalling.co/#/value) shows what your company is worth today and which of these would raise the price most, worked out from your own numbers. The [guide to selling in New Jersey and New York](https://kalling.co/#/guide) covers licenses, state filings and financing in more detail.`},
    ],
    sources:[
      {title:'NJ Division of Consumer Affairs: HVACR rule proposal citing N.J.S.A. 45:16A-2',url:'https://njconsumeraffairs.gov/Proposals/Pages/HVACR-06172019-proposal.aspx'},
      {title:'N.J.S.A. 45:16A-2, definitions (Justia)',url:'https://law.justia.com/codes/new-jersey/title-45/section-45-16a-2/'},
      {title:'EPA: regulatory actions, technology transitions',url:'https://www.epa.gov/hfcs/regulatory-actions-technology-transitions'},
      {title:'SBA: business loan program improvements',url:'https://www.sba.gov/article/2023/08/10/business-loan-program-improvements'},
      {title:'PilieroMazza: SOP 50 10 8.1 and debt-service coverage',url:'https://www.pilieromazza.com/?p=27593'},
    ]},
  {slug:'ai-in-your-hvac-business',title:'How to use AI in your HVAC business',audience:'Owners',status:'draft',checkedOn:'2026-12-06',
    summary:'Seven office jobs AI can draft today, four rules that keep you out of trouble, and a first month.',
    sections:[
      {heading:'Start with the paperwork, not the truck',body:`AI is good at first drafts, summaries and sorting. It is not good at being right on its own. The safest way to use it in an HVAC company is on office work, where a person reads what it wrote before anything reaches a customer.

That rule keeps the risk small and the time saved real. It also happens to be what buyers like to see when you sell: work written down, not held in your head.`},
      {heading:'Seven jobs it can help with today',body:`| Job | What AI does | Who checks it |
| --- | --- | --- |
| Office messages | Drafts replies to emails and web form requests, and sorts urgent no-heat or no-cool calls to the top | Your office manager, before sending |
| Job tickets | Turns a call note or voicemail transcript into a clean ticket: address, equipment, problem, access notes | The dispatcher, before booking |
| Quotes | Drafts the scope and wording of a proposal from your price book and the technician's notes | You, for every price |
| Maintenance renewals | Finds agreements coming due and drafts the reminder letters | A person, who sends them |
| Technician questions | Searches equipment manuals and your past job notes for a model or fault | The technician on site |
| Your numbers | Reads the monthly profit and loss and points out what changed from last month | Your accountant |
| Marketing | Drafts posts and replies to reviews from real jobs you describe | You, before posting |

Pick one job, not seven. The office messages and renewals are usually the quickest wins, because the drafts are short and easy to check.`},
      {heading:'Four rules that keep you out of trouble',body:`1. **No AI voices on outbound calls without consent.** In February 2024 the FCC ruled that AI-generated voices count as artificial voices under the federal telephone consumer law, so calls using them need the person's prior consent ([Cooley](https://www.cooley.com/news/insight/2024/2024-02-15-fcc-ai-generated-robocalls-illegal-under-the-tcpa)). A person makes your calls.
2. **No AI-written reviews.** The FTC's rule on reviews and testimonials bans fake reviews, including ones written by AI ([FTC](https://www.ftc.gov/news-events/news/press-releases/2024/08/federal-trade-commission-announces-final-rule-banning-fake-reviews-testimonials)), and lets the agency seek civil penalties of up to $51,744 per violation ([Crowell](https://www.crowell.com/en/insights/client-alerts/final-rule-announced-the-ftc-strengthens-its-enforcement-capacity-against-deceptive-reviews-and-testimonials)). Ask happy customers for real ones instead.
3. **Keep customer details out of tools that keep them.** Before pasting names, addresses or payment details into any AI tool, check its settings for whether it stores your data or uses it for training. When unsure, leave the details out.
4. **A person approves anything a customer sees.** Prices, promises and diagnoses come from you or your technicians, never straight from a draft.`},
      {heading:'Why it matters when you sell, and a first month',body:`Buyers pay more for a company that runs without its owner. Written processes, clean ticket histories and a renewal list that updates itself are exactly that, and AI makes them cheaper to keep. See [what a buyer looks for in an HVAC company](https://kalling.co/#/resources/what-a-buyer-looks-for).

1. Week one: pick one job from the table and one person to own it.
2. Week two: run the AI drafts alongside your usual way, and compare.
3. Week three: keep what saved time, write down the steps, and drop what did not.
4. Week four: count the hours saved and decide on the next job.`},
    ],
    sources:[
      {title:'Cooley: FCC ruling on AI-generated voices',url:'https://www.cooley.com/news/insight/2024/2024-02-15-fcc-ai-generated-robocalls-illegal-under-the-tcpa'},
      {title:'FTC: final rule banning fake reviews and testimonials',url:'https://www.ftc.gov/news-events/news/press-releases/2024/08/federal-trade-commission-announces-final-rule-banning-fake-reviews-testimonials'},
      {title:'Crowell: the FTC reviews rule and civil penalties',url:'https://www.crowell.com/en/insights/client-alerts/final-rule-announced-the-ftc-strengthens-its-enforcement-capacity-against-deceptive-reviews-and-testimonials'},
    ]},
];
