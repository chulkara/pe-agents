// Verification telemetry (benchmark doc, matrix 4): the buyer always sees where their evidence
// stands, who holds the next move, and the stated response-time promise - the silent wait after
// submitting is what reads as rejection. Pure functions over the verification record; every
// date and day count is computed here, never written by a model.
import type {Verification,VerificationBadge} from './buyerVerification.ts';

export type TelemetryStep={label:string;state:'done'|'current'|'todo';detail?:string};
export type VerificationTelemetry={steps:TelemetryStep[];holder:'you'|'kalling'|'nobody';line:string;daysWaiting:number|null};

/** The stated response-time promise. The number is Karan's to set; one place to change it. */
export const REVIEW_PROMISE='one business day';

const nyDate=(at:number)=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).format(at);
// Timestamps (submittedAt, review.at) are converted to the New York calendar before any date is
// shown or counted, so a 2am UTC submission counts from the New York evening it happened in.
// Date-only values (until, validUntil) are already calendar dates and pass through unchanged.
const nyDay=(iso:string)=>iso.length>10?nyDate(Date.parse(iso)):iso.slice(0,10);
const days=(fromIso:string,at:number)=>Math.max(0,Math.round((Date.parse(nyDate(at)+'T00:00:00Z')-Date.parse(nyDay(fromIso)+'T00:00:00Z'))/864e5));
const show=(day:string)=>new Date(day+'T00:00:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'});
const nice=(iso:string)=>show(nyDay(iso));
const niceDay=(iso:string)=>show(iso.slice(0,10));

export function verificationTelemetry(v:Verification|undefined,badge:VerificationBadge,at=Date.now()):VerificationTelemetry{
 const step=(label:string,state:TelemetryStep['state'],detail?:string):TelemetryStep=>({label,state,...detail?{detail}:{}});
 if(!v||v.status==='Draft'||v.status==='Withdrawn'){
  const line=!v?'With you: add a proof-of-funds document or a lender letter. Nothing starts until you submit.':
   v.status==='Draft'?'With you: files saved as a draft. Submit the version and the review clock starts.':
   'With you: the previous version was withdrawn. Submit fresh evidence when ready.';
  return {steps:[step('Evidence submitted',v?.status==='Draft'?'current':'todo'),step('Kalling review','todo'),step('Verified','todo')],holder:'you',line,daysWaiting:null};
 }
 const submitted=v.submittedAt||v.updatedAt;
 if(v.status==='Submitted'||v.status==='In review'){
  const waiting=days(submitted,at);
  return {steps:[step('Evidence submitted','done',nice(submitted)),step('Kalling review','current',`With Kalling since ${nice(submitted)}`),step('Verified','todo')],
   holder:'kalling',line:`With Kalling: we answer within ${REVIEW_PROMISE} of a submission. The result shows right here.`,daysWaiting:waiting};
 }
 if(v.status==='Changes needed')return {steps:[step('Evidence submitted','done',nice(submitted)),step('Kalling review','current','Changes asked for'),step('Verified','todo')],
  holder:'you',line:'With you: Kalling asked for changes - the note from the reviewer is below. Update the evidence and resubmit.',daysWaiting:null};
 if(badge.status==='Verified')return {steps:[step('Evidence submitted','done',nice(submitted)),step('Kalling review','done',badge.reviewedAt?nice(badge.reviewedAt):undefined),step('Verified','done',badge.until?'Until '+niceDay(badge.until):undefined)],
  holder:'nobody',line:`Verified${badge.until?' until '+niceDay(badge.until):''}. Sellers see the badge, never your files.`,daysWaiting:null};
 if(badge.status==='Expired')return {steps:[step('Evidence submitted','done',nice(submitted)),step('Kalling review','done'),step('Verified','current',badge.until?'Expired '+niceDay(badge.until):'Expired')],
  holder:'you',line:`With you: the review expired${badge.until?' on '+niceDay(badge.until):''}. Submit fresh evidence to renew the badge.`,daysWaiting:null};
 // Revoked, or any review state the badge calls Needs review.
 return {steps:[step('Evidence submitted','done',nice(submitted)),step('Kalling review','current'),step('Verified','todo')],
  holder:v.status==='Revoked'?'you':'kalling',
  line:v.status==='Revoked'?'With you: the verification was revoked - the note from the reviewer is below. Submit fresh evidence when ready.':`With Kalling: we answer within ${REVIEW_PROMISE} of a submission.`,
  daysWaiting:v.status==='Revoked'?null:days(submitted,at)};
}
