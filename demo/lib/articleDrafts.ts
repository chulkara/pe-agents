// Article drafts for Karan to edit and approve. The public build never includes this file: only the local site loads
// it, to preview. Once approved, an article moves to articles.ts with status 'published' and its date.
import type {Article} from './articles.ts';

export const articleDrafts:Article[]=[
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
      {heading:'Why it matters when you sell, and a first month',body:`Buyers pay more for a company that runs without its owner. Written processes, clean ticket histories and a renewal list that updates itself are exactly that, and AI makes them cheaper to keep. See [what a buyer looks for in an HVAC company](https://kalling.co/resources/what-a-buyer-looks-for).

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
