// Plain-words structure cards (leapfrog plan, Dec 22): each shared offer explained as a way of
// being paid - cash at closing, a seller note, an earnout, a loan still to be approved, a stay-on
// period - each part with "What can go wrong" written like a label. Every figure comes from the
// offer's own stated terms via offerMath; nothing is estimated, and nothing here recommends a
// structure, a legal term or a tax treatment.
import {offerMath, type OfferTerms} from './offerVersions.ts';

export type StructurePart = {name: string; amount?: number; plain: string; risk: string};
export type OfferStructure = {label: string; parts: StructurePart[]};

const said = (s?: string) => String(s ?? '').trim().length > 0;
/** The stated words that assert something. Within each comma- or semicolon-separated segment,
 * everything from a negation word to the segment's end is cut, so "no SBA loan or other borrowing
 * required" asserts nothing, while "subject to bank loan approval, no seller note required" still
 * asserts the loan approval, and "SBA 7(a) loan with no seller note" still asserts the SBA loan. */
const keptClauses = (s?: string) => String(s ?? '').split(/[.;,\u00b7]/)
  .map(c => c.replace(/\b(no|not|without|none)\b[\s\S]*$/i, '')).filter(c => c.trim()).join('; ');
const finText = (t: OfferTerms) => keptClauses([t.financing, t.financingConditions].filter(Boolean).join('. '));
/** Whether the buyer's own words, denials removed, assert an SBA loan. */
export const saysSba = (t: OfferTerms) => /\bsba\b/i.test(finText(t) + ' ' + keptClauses(t.conditions));
/** Asserted borrowing: broad words in the financing fields (they are about the financing method),
 * but in general diligence conditions only with approval context, so "payoff of the company's
 * truck loans at closing" does not read as the buyer borrowing. */
const assertsLoan = (t: OfferTerms) => /\bloan\b|\blender\b|\bborrow|\bfinanced\s+by\b/i.test(finText(t))
  || /\b(subject\s+to|pending|conditional\s+on|contingent\s+on)[^;]*\b(loan|financing|lender)\b|\bloan\s+approval\b|\bfinancing\s+(approval|commitment)\b/i.test(keptClauses(t.conditions));
/** Financing words that say there is nothing to arrange: own funds, no lender, no condition. */
const saysNoFinancing = (s?: string) => /\bno\s+(financing|lender|loan)\b|\ball\s+cash\b|\bown\s+funds\b|\bcash\s+purchase\b|\bwithout\s+financing\b|\bnot\s+financed\b/i.test(String(s ?? ''));
/** Whether the transition words, denials trimmed the same way, still assert the owner's time:
 * "three months of training; no involvement thereafter" does, "no involvement required" does not. */
const staysOn = (s?: string) => /\b(month|week|year|day|hour|train|consult|handover|transition|stay|assist|help|support|involve|advis|introduc|employ)/i.test(keptClauses(s));

export function offerStructure(t: OfferTerms): OfferStructure {
  const m = offerMath(t), parts: StructurePart[] = [];
  // "All cash; no financing condition" states there is no loan: that is not financing to arrange.
  // A separately stated condition or deadline still counts, and the word SBA always does.
  const denies = saysNoFinancing(t.financing) && !saysSba(t) && !assertsLoan(t) && !said(t.financingConditions) && !said(t.financingDeadline);
  const financed = saysSba(t) || assertsLoan(t) || (!denies && (said(t.financing) || said(t.financingConditions) || said(t.financingDeadline)));

  parts.push({name: 'Cash on closing day', amount: t.cashAtClose,
    plain: `${m.cashPercent}% of the headline price, paid when the sale completes. Debts the business owes, taxes and fees come out of your side afterwards.`,
    risk: 'The firmest part of any offer. Until closing day, nothing has been paid.'});

  if (t.sellerNote > 0) parts.push({name: 'A seller note', amount: t.sellerNote,
    plain: 'You lend the buyer this part of the price, and they pay you back over time under the note terms stated above.',
    risk: 'If the business struggles under the new owner, payments can come late or stop. Before you sign, have a lawyer check what secures the note and what happens if payments stop.'});

  if (t.earnout > 0) parts.push({name: 'An earnout, only if earned', amount: t.earnout,
    plain: 'Paid later, and only if the stated conditions are met while the buyer is running the business.',
    risk: 'The conditions may not be met, and this part may come in lower or not at all. Count on the fixed parts; treat this as extra, not as price.'});

  if (financed) parts.push({name: saysSba(t) ? 'An SBA loan pays part of it' : 'A loan still to be arranged',
    plain: saysSba(t) ? 'The buyer is borrowing part of the price through a government-backed bank loan. The bank reviews the business before the money moves.'
      : 'The buyer still needs the financing stated above before they can pay.',
    risk: 'If the lender does not approve, the sale can be delayed or fall through. Ask how far along the approval is and what happens to the deal if it fails.'});

  if (staysOn(t.transition)) parts.push({name: 'You stay involved for a time',
    plain: 'The buyer is asking for your help after closing, as stated under owner transition above.',
    risk: 'Your time after the sale is part of what they are buying. Agree the length, the hours and the pay in writing before you sign.'});

  const mix = [t.cashAtClose > 0 ? 'cash' : '', t.sellerNote > 0 ? 'a seller note' : '', t.earnout > 0 ? 'an earnout' : ''].filter(Boolean);
  const allCash = t.sellerNote <= 0 && t.earnout <= 0;
  let label = allCash ? 'All cash at closing' : mix.length > 1 ? mix.slice(0, -1).join(', ').replace(/^cash/, 'Cash') + ' plus ' + mix[mix.length - 1] : mix.join('') || 'As stated';
  if (financed) label += saysSba(t) ? ', SBA-financed' : ', financing to be arranged';
  return {label, parts};
}
