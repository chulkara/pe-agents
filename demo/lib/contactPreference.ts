// How a seller wants Kalling to get in touch after asking for a review. A person reads it and follows it; nothing is
// scheduled or sent automatically.
export const contactMethods=['Email','Call'] as const;
export type ContactMethod=typeof contactMethods[number];
export const callTimes=['Weekday mornings','Weekday afternoons','Weekday evenings','Saturday mornings'] as const;
export type CallTime=typeof callTimes[number];
export type ContactPreference={contactBy?:ContactMethod;bestTime?:CallTime|''};

const digits=(s:string)=>s.replace(/\D/g,'');
/** The problem with a preference, in the form's words, or ''. */
export function contactProblem(p:ContactPreference,phone:string):string{
  if(p.contactBy&&!contactMethods.includes(p.contactBy))return 'Choose call or email.';
  if(p.bestTime&&!callTimes.includes(p.bestTime as CallTime))return 'Choose a time to call.';
  if(p.contactBy==='Call'&&digits(phone).length<10)return 'Add a phone number so we can call you.';
  return '';
}
/** What the advisor sees on the lead, and what the owner reads back after sending. */
export function contactLine(p:ContactPreference,phone:string):string{
  if(p.contactBy==='Call')return `Prefers a call${p.bestTime?', '+p.bestTime.replace(/^Weekday/,'weekday'):''}${phone?' at '+phone:''}.`;
  if(p.contactBy==='Email')return 'Prefers email.';
  return '';
}
export function thanksLine(p:ContactPreference):string{
  if(p.contactBy==='Call'&&p.bestTime==='Saturday mornings')return 'An advisor will call you on a Saturday morning to talk through your numbers.';
  if(p.contactBy==='Call')return `An advisor will call you${p.bestTime?' on '+p.bestTime.toLowerCase():''} to talk through your numbers, usually within one business day.`;
  if(p.contactBy==='Email')return 'An advisor will email you within one business day to talk through your numbers.';
  return 'An advisor will call or email within one business day to talk through your numbers.';
}
