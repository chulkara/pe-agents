// Replies from owners and what to do next. Code sorts a reply by the words in it and quotes the words it went
// by, so a person can check the call in a second. A request to stop always wins. Nothing here sends anything:
// every next letter is a draft that a firm owner or admin approves, and dates are suggestions a person can change.
export type ReplyClass='Interested'|'Not now'|'Not interested'|'Remove me'|'Question'|'Wrong person'|'Unclear';
export const replyClasses:ReplyClass[]=['Interested','Not now','Not interested','Remove me','Question','Wrong person','Unclear'];
export type ReplyChannel='Letter'|'Email'|'Phone call'|'Voicemail';
export const replyChannels:ReplyChannel[]=['Letter','Email','Phone call','Voicemail'];
export type Sorted={kind:ReplyClass;evidence:string;also:ReplyClass[];followUpOn?:string;timing?:string;by:'rules'};

const rules:[ReplyClass,RegExp][]=[
  ['Remove me',/\b(remove me|take me off|unsubscribe|leave me alone|cease and desist|stop (writing|sending|contacting|mailing|calling)|do not (contact|write|mail|send|call) (me|us|again)|don'?t (contact|write|mail|send)( (me|us))?( (again|anymore|any more))?\b|don'?t call (me|us) (again|anymore)|no more (letters|mail|calls))/i],
  ['Wrong person',/\b(sold (the|my|our) (business|company|shop)|no longer (own|the owner|in business|operating|run)|passed away|deceased|closed (the|my|our) (business|doors|company|shop)|wrong (person|address)|not the owner|went out of business)\b/i],
  ['Not now',/\b(not interested (right now|at (this|the) (time|moment)|yet)|not (right )?now|not yet|not ready|maybe (later|next year|someday|one day|in a (few|couple of) years)|in a (few|couple of|couple) years|next year|down the road|ask me again|check back|try (me )?again|reach out (again )?(later|next year|in)|write (me )?(again|back) (later|next year|in)|after (the )?(summer|winter|season|tax season|holidays|new year)|in \d+ (months?|years?)|in (the )?(spring|summer|fall|autumn|winter)|(in|by|until) (19|20)\d\d)\b/i],
  ['Not interested',/\b(not interested|no interest|no,? thanks?|no thank you|not for sale|not selling|never (sell|selling)|pass on this)\b/i],
  ['Interested',/\b(i'?m interested|we'?re interested|interested in|yes,? please|call me|give me a call|please call|let'?s talk|like to (talk|meet|learn|hear|know)|sounds good|would like (one|the check|a check|to)|set up a (call|time|meeting)|happy to (talk|chat|meet))\b/i],
  ['Question',/\?|\b(how much|what (is|are|do|does|would)|how (does|do|long|would)|who (are|is)|why (do|did|would))\b/i],
];
const sentence=(text:string,at:number)=>{
  const t=text.replace(/\s+/g,' ');const start=Math.max(t.lastIndexOf('.',at-1),t.lastIndexOf('!',at-1),t.lastIndexOf('?',at-1),t.lastIndexOf('\n',at-1))+1;
  const ends=[t.indexOf('.',at),t.indexOf('!',at),t.indexOf('?',at)].filter(i=>i>=0);const end=ends.length?Math.min(...ends)+1:t.length;
  return t.slice(start,end).trim();
};

/** When to write again, from the owner's own words. Computed here; a person can change it. */
export function followUpDate(text:string,receivedOn:string):{on:string;timing:string}{
  const base=new Date(receivedOn+'T12:00:00Z'),y=base.getUTCFullYear(),iso=(d:Date)=>d.toISOString().slice(0,10);
  const plus=(months:number)=>{const d=new Date(base);d.setUTCMonth(d.getUTCMonth()+months);return iso(d);};
  const next=(month:number,day=15)=>{const d=new Date(Date.UTC(y,month,day,12));if(d<=base)d.setUTCFullYear(y+1);return iso(d);};
  const t=text.toLowerCase();let m;
  if((m=t.match(/\bin (\d+) (month|year)s?\b/)))return {on:plus(+m[1]*(m[2]==='year'?12:1)),timing:m[0]};
  if((m=t.match(/\b(a few|a couple of|a couple|couple of) years\b/)))return {on:plus(m[1]==='a few'?36:24),timing:m[0]};
  if((m=t.match(/\b(?:in|by|until) ((?:19|20)\d\d)\b/))&&+m[1]>y)return {on:`${m[1]}-01-15`,timing:m[0]};
  if((m=t.match(/\bnext year\b/)))return {on:plus(12),timing:m[0]};
  if((m=t.match(/\bafter (?:the )?(holidays|new year)\b/)))return {on:next(0,15),timing:m[0]};
  if((m=t.match(/\bafter (?:the )?tax season\b/)))return {on:next(4,1),timing:m[0]};
  if((m=t.match(/\b(?:after (?:the )?|in (?:the )?)(spring|summer|fall|autumn|winter)\b/))){
    const after=m[0].startsWith('after'),s=m[1];
    const month=after?{spring:5,summer:8,fall:11,autumn:11,winter:2}[s]!:{spring:2,summer:5,fall:8,autumn:8,winter:11}[s]!;
    return {on:next(month,after&&s==='winter'?1:15),timing:m[0]};
  }
  return {on:plus(6),timing:''};
}

/** Sorts a reply. The first rule that matches wins, in this order: remove me, wrong person, not now,
 *  not interested, interested, question. `also` lists other rules that matched, so mixed replies show. */
export function sortReply(text:string,receivedOn:string):Sorted{
  const t=text.trim();if(!t)return {kind:'Unclear',evidence:'',also:[],by:'rules'};
  const flat=t.replace(/\s+/g,' ');
  const hits=rules.map(([kind,re])=>{const m=re.exec(flat);return m?{kind,evidence:sentence(flat,m.index)}:null;}).filter((x):x is {kind:ReplyClass;evidence:string}=>!!x);
  if(!hits.length)return {kind:'Unclear',evidence:'',also:[],by:'rules'};
  const [top,...rest]=hits;
  // "Interested, but call me next year" is a not-now; a question beside interest is answered on the call.
  const also=rest.map(h=>h.kind).filter(k=>!(top.kind==='Interested'&&k==='Question')&&!(top.kind==='Not now'&&(k==='Interested'||k==='Not interested'||k==='Question')));
  const out:Sorted={kind:top.kind,evidence:top.evidence,also,by:'rules'};
  if(top.kind==='Not now'){const f=followUpDate(t,receivedOn);out.followUpOn=f.on;out.timing=f.timing;}
  return out;
}

/** Kalling's rule for owners who do not reply: a second letter 45 days after the first, a last one 6 months
 *  after that, then no more. A named rule so the attorney can review it and it can change in one place. */
export const followUpRule={second:45,thirdMonths:6,maxUnanswered:3,label:'A second letter 45 days after the first, a last one 6 months later, then stop.'};
export function noReplyDue(mailedAt:string,lettersMailed:number):string|null{
  if(lettersMailed>=followUpRule.maxUnanswered)return null;
  const d=new Date(mailedAt);
  if(lettersMailed<=1)d.setUTCDate(d.getUTCDate()+followUpRule.second);else d.setUTCMonth(d.getUTCMonth()+followUpRule.thirdMonths);
  return d.toISOString().slice(0,10);
}

/** What the advisor should do with each kind of reply. */
export const nextStep:Record<ReplyClass,string>={
  'Interested':'Call them within one business day. Then add them as an inquiry so the engagement starts from Sellers.',
  'Not now':'Save it and write again on the date below. Change the date if they gave you a better one.',
  'Not interested':'Save it. No more letters.',
  'Remove me':'Mark them do not contact. They never appear again.',
  'Question':'Draft an answer for approval, or answer it on a call.',
  'Wrong person':'Close this owner. No more letters to this address.',
  'Unclear':'Read it yourself and choose what it is.',
};
