// The next letter to an owner, by situation. Like the first letter, each one says only neutral public facts,
// keeps Kalling's opt-out sentence word for word, and is a draft for a firm owner or admin to approve.
import {OPT_OUT,type LetterDetails,type LicenseRecord,type Decision} from './sourcing.ts';
import {noReplyDue,nextStep,type ReplyClass} from './replies.ts';

export type FollowUpKind='second'|'last'|'not now'|'interested'|'question';
type From={name:string;firm:string;phone?:string;email?:string};

const month=(iso:string)=>new Date(iso.slice(0,10)+'T12:00:00Z').toLocaleDateString('en-US',{month:'long',year:'numeric',timeZone:'UTC'});
const greeting=(r:LicenseRecord)=>r.business&&r.business.toLowerCase()===r.name.toLowerCase()?`Dear owner of ${r.business},`:`Dear ${r.name},`;
const reach=(f:From)=>{const c=[f.phone,f.email].filter(Boolean).join(' or ');return c?`You can reach me at ${c}.`:'You can reply to this letter.';};

export function followUpLetter(kind:FollowUpKind,r:LicenseRecord,from:From,details:LetterDetails,ctx:{firstMailedAt?:string;repliedOn?:string}={}){
  const business=details.business||'your business',when=ctx.firstMailedAt?` in ${month(ctx.firstMailedAt)}`:'';
  const body:Record<FollowUpKind,string[]>={
    'second':[`I wrote to you${when} about a free, private sale-ready check for ${business}: what it is worth today and the few things that would raise its value.`,
      `If the timing wasn't right, that's fine. The offer stands whenever it's useful, with no cost and no commitment. ${reach(from)}`],
    'last':[`This is my last letter about a free sale-ready check for ${business}. I won't keep writing.`,
      `If you ever want to know what the business is worth, or how a sale would work for your team and customers, I'd be glad to help. ${reach(from)}`],
    'not now':[`When you wrote back${ctx.repliedOn?` in ${month(ctx.repliedOn)}`:''}, you said the timing wasn't right yet, so I said I'd check in around now.`,
      `If it would help to know where ${business} stands today, the free, private sale-ready check is still on offer. ${reach(from)}`],
    'interested':[`Thank you for writing back about a sale-ready check for ${business}.`,
      `I'll call you this week to find a time that suits you. It takes about an hour, there is no cost, and nothing is shared without your permission. If another way is easier, ${reach(from).replace(/^You can/,'you can')}`],
    'question':[`Thank you for your question.`,`[Write your answer here]`,`Happy to talk it through on a call. ${reach(from)}`],
  };
  return [greeting(r),'',...body[kind].flatMap(p=>[p,'']),OPT_OUT,'','Sincerely,',from.name,from.firm].join('\n');
}

/** The follow-up that fits where an owner stands, or null when no letter should go. */
/** The reply answers the latest letter only when it came on or after the day that letter was mailed. A reply to an
 *  earlier letter never stops the no-reply follow-ups for a later one (Codex review of #109). */
export function answeredLatest(d:Decision|undefined){
  return !!d?.reply&&(!d.mailedAt||d.reply.receivedOn>=d.mailedAt.slice(0,10));
}
export function followUpKind(d:Decision|undefined):FollowUpKind|null{
  if(!d)return null;
  const k:ReplyClass|undefined=d.status==='Mailed'&&!answeredLatest(d)?undefined:d.reply?.kind;
  if(k==='Interested')return 'interested';if(k==='Question')return 'question';if(k==='Not now')return 'not now';
  if(k)return null;
  if(d.status!=='Mailed'&&d.status!=='Follow up later')return null;
  const n=d.letters||1;return n>=3?null:n===1?'second':'last';
}

/** When the next letter is due, and the plain words for it. */
export function followUpDue(d:Decision|undefined,today:string):{on:string;due:boolean;text:string}|null{
  if(!d)return null;
  if(d.status==='Follow up later'&&d.followUpOn)return {on:d.followUpOn,due:d.followUpOn<=today,text:d.followUpOn<=today?'Follow-up due now':`Follow up on ${d.followUpOn}`};
  if(d.status==='Mailed'&&!answeredLatest(d)&&d.mailedAt){
    const on=noReplyDue(d.mailedAt,d.letters||1);
    if(!on)return {on:'',due:false,text:`No reply to ${d.letters} letters. Close this owner.`};
    return {on,due:on<=today,text:on<=today?'Follow-up due now':`${(d.letters||1)===1?'Second':'Last'} letter due ${on} if they don't reply`};
  }
  return null;
}
export {nextStep};
