// Outreach to real owners waits for Kalling's attorney (Dec 16). Letters and emails to owners found in real public
// lists can be drafted, but not approved or mailed, until the attorney has reviewed New Jersey and New York rules for
// unsolicited letters and email, the opt-out wording and the fee arrangement. Karan records the clearance here, in a
// reviewed change, once he has it in writing. The fictional sample is never blocked in the local demo.
// In the hosted app every approved letter is real outreach, so the database holds all of them until Karan records the
// clearance there (migration 20261216120000); the app shows that same hold.
export type OutreachClearance={clearedOn:string;by:string;covers:('Letter'|'Email')[];note:string};

/** Null until the attorney clears outreach. */
export const outreachClearance:OutreachClearance|null=null;

export type ListOrigin='sample'|'public lists'|'hosted';
/** Why approving or mailing is blocked for this list and channel, or null when it may go ahead. */
export function outreachBlock(origin:ListOrigin,channel:'Letter'|'Email'='Letter',clearance:OutreachClearance|null=outreachClearance):string|null{
  if(origin==='sample')return null;
  if(!clearance)return origin==='hosted'?'In the hosted app every approved letter is real outreach. Draft letters now; approving and mailing wait until Kalling\'s attorney clears outreach in New Jersey and New York.'
    :'These owners come from real public lists. Draft letters now; approving and mailing wait until Kalling\'s attorney clears outreach in New Jersey and New York.';
  if(!clearance.covers.includes(channel))return `Kalling's attorney has cleared ${clearance.covers.map(c=>c==='Letter'?'printed letters':'email').join(' and ')} only. ${channel==='Email'?'Send this as a printed letter, or wait for email to be cleared.':'Wait for printed letters to be cleared.'}`;
  return null;
}

/** The clearance as the hosted database returns it. */
export function clearanceFromRow(row:unknown):OutreachClearance|null{
  const r=row as {covers?:unknown;cleared_on?:unknown;attorney?:unknown}|null;
  if(!r||!Array.isArray(r.covers))return null;
  return {clearedOn:String(r.cleared_on||''),by:String(r.attorney||''),covers:r.covers.filter((c):c is 'Letter'|'Email'=>c==='Letter'||c==='Email'),note:''};
}
