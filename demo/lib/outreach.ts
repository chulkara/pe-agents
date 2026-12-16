// Outreach to real owners waits for Kalling's attorney (Dec 16). Letters and emails to owners found in real public
// lists can be drafted, but not approved or mailed, until the attorney has reviewed New Jersey and New York rules for
// unsolicited letters and email, the opt-out wording and the fee arrangement. Karan records the clearance here, in a
// reviewed change, once he has it in writing. The fictional sample is never blocked.
export type OutreachClearance={clearedOn:string;by:string;covers:('Letter'|'Email')[];note:string};

/** Null until the attorney clears outreach. */
export const outreachClearance:OutreachClearance|null=null;

export type ListOrigin='sample'|'public lists';
/** Why approving or mailing is blocked for this list and channel, or null when it may go ahead. */
export function outreachBlock(origin:ListOrigin,channel:'Letter'|'Email'='Letter',clearance:OutreachClearance|null=outreachClearance):string|null{
  if(origin==='sample')return null;
  if(!clearance)return 'These owners come from real public lists. Draft letters now; approving and mailing wait until Kalling\'s attorney clears outreach in New Jersey and New York.';
  if(!clearance.covers.includes(channel))return `Kalling's attorney has cleared ${clearance.covers.map(c=>c==='Letter'?'printed letters':'email').join(' and ')} only. ${channel==='Email'?'Send this as a printed letter, or wait for email to be cleared.':'Wait for printed letters to be cleared.'}`;
  return null;
}
