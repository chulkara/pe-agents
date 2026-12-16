// Letters as emails (Dec 16). The same neutral words as the letter, plus what a business email to an owner must carry
// under the CAN-SPAM Act: an honest subject, a way to opt out, a line saying it is a solicitation, and Kalling's postal
// address (FTC compliance guide). Kalling never sends anything: an approved email is copied or opened in the advisor's
// own email app, then marked sent. The attorney reviews the wording before any real email goes out.
import {OPT_OUT} from './sourcing.ts';
import type {FollowUpKind} from './followUps.ts';

export type Channel='Letter'|'Email';
export const channels:Channel[]=['Letter','Email'];
export type EmailKind='first'|FollowUpKind;

export const isEmailAddress=(s:string)=>s.length<=254&&/^[^\s@,;<>"]+@[^\s@,;<>"]+\.[A-Za-z]{2,}$/.test(s);
export const SOLICITATION='This email is a business solicitation from Kalling.';
/** The solicitation line with Kalling's US postal address on one line: a street number or a PO box, then town, state
 *  and ZIP ("12 Example Road, Edison, NJ 08817"). The database checks the same pattern. */
export const postalPattern=/This email is a business solicitation from Kalling\. Kalling, ([0-9]{1,6} |P\.? ?O\.? Box [0-9]+)[^\n]*, [A-Z]{2} [0-9]{5}(-[0-9]{4})?\./;
const POSTAL_BLANK="[Kalling's postal address]";

export function subjectFor(kind:EmailKind,business?:string){
  const b=business?.trim()||'your business';
  return {first:`A free sale-ready check for ${b}`,second:`Following up: a free sale-ready check for ${b}`,last:`My last note about a sale-ready check for ${b}`,
    'not now':`Checking in about ${b}`,interested:`Your sale-ready check for ${b}`,question:'Your question about the sale-ready check'}[kind];
}

/** The email for a letter: a subject line first, "letter" read as "email", and after the signature the solicitation
 *  line and Kalling's postal address. A missing address stays as a [bracketed] blank, which blocks approval. */
export function toEmail(letter:string,{subject,postal}:{subject:string;postal:string}){
  if(/^Subject: /.test(letter))return letter;
  const body=letter.replace(/\breply to this letter\b/g,'reply to this email').replace(/\bThis is my last letter\b/g,'This is my last email');
  const address=postal.replace(/\s+/g,' ').trim().replace(/\.$/,'')||POSTAL_BLANK;
  return `Subject: ${subject.replace(/\s+/g,' ').trim()}\n\n${body.trimEnd()}\n\n${SOLICITATION} Kalling, ${address}.`;
}
/** Back to a letter: no subject, "email" read as "letter", no email footer. */
export function toLetter(email:string){
  if(!/^Subject: /.test(email))return email;
  return email.replace(/^Subject: [^\n]*\n\n?/,'').replace(/\n*This email is a business solicitation from Kalling\.[^\n]*$/,'')
    .replace(/\breply to this email\b/g,'reply to this letter').replace(/\bThis is my last email\b/g,'This is my last letter').trimEnd();
}
export function emailParts(text:string):{subject:string;body:string}|null{
  const m=text.match(/^Subject: ([^\n]*)\n\n?([\s\S]*)$/);return m?{subject:m[1].trim(),body:m[2]}:null;
}
/** Why an email draft cannot be approved yet, or null when it can. The database checks the same things. */
export function emailProblem(text:string,to:string|undefined):string|null{
  if(!to||!isEmailAddress(to))return "Add the owner's email address before approving.";
  const parts=emailParts(text);
  if(!parts||parts.subject.length<3||parts.subject.length>120)return 'Start the email with a subject line of 3 to 120 characters: "Subject: ...".';
  if(!parts.body.includes(OPT_OUT))return `Keep Kalling's opt-out sentence word for word: "${OPT_OUT}"`;
  if(!parts.body.includes(SOLICITATION))return `Keep the line "${SOLICITATION}"`;
  if(!postalPattern.test(parts.body))return 'After "Kalling," add its postal address on one line, like "12 Main Street, Edison, NJ 08817." Business email must carry one.';
  return null;
}
/** A mailto link for the advisor's own email app. Nothing is sent until they press send there. */
export function mailto(to:string,text:string){
  const p=emailParts(text);if(!p)return '';
  return `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(p.subject)}&body=${encodeURIComponent(p.body)}`;
}
