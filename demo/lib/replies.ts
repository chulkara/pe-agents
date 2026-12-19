// Replies from owners and what to do next. Code sorts a reply by the words in it and quotes the words it went
// by, so a person can check the call in a second. A request to stop always wins. Nothing here sends anything:
// every next letter is a draft that a firm owner or admin approves, and dates are suggestions a person can change.
export type ReplyClass='Interested'|'Not now'|'Not interested'|'Remove me'|'Question'|'Wrong person'|'Unclear';
export const replyClasses:ReplyClass[]=['Interested','Not now','Not interested','Remove me','Question','Wrong person','Unclear'];
export type ReplyChannel='Letter'|'Email'|'Phone call'|'Voicemail';
export const replyChannels:ReplyChannel[]=['Letter','Email','Phone call','Voicemail'];
export type Sorted={kind:ReplyClass;evidence:string;also:ReplyClass[];followUpOn?:string;timing?:string;by:'rules'};

// A request to stop, in any of the usual words. "Please stop." on its own counts; so does "never contact me again".
const stop=/(^|[.!?]\s*)(please\s+)?stop(\s+(it|this|now|please))?\s*[.!]*\s*($|[.!?])|\b(remove (me|us|my name|our name|our address|my address)|take (me|us|my name|our name|our address) off|unsubscribe|leave (me|us) alone|cease and desist|stop (writing|sending|contacting|mailing|calling|e-?mailing|the letters|the e-?mails)|never (contact|write|mail|e-?mail|send|call)|(do not|don'?t) (ever )?(contact|write|mail|e-?mail|send|call)( (to )?(me|us|anything|any more|anymore|again))*|no more (letters|mail|e-?mails|calls|contact)|(do not|don'?t) want (any more|anymore|more) (letters|mail|e-?mails|calls))\b/i;
// Words that make a stop a delay: "don't send anything until January" asks for a later letter, not for none.
const delay=/\b(until|till|'til|before|for now|for the time being|for a (while|bit|few months)|for (the next|another) \w+|this (year|month|season|summer|winter)|right now|at the moment|after (the )?\w+)\b/i;
// Words that make a stop permanent whatever else the sentence says: "never write to me again, even after the holidays".
// Words that always make a stop permanent, and the start of a stop that never ends ("after today", "from now on").
const forever=/\b(never|ever|remove|unsubscribe|off (your|the|this) (list|mailing list)|leave (me|us) alone|cease and desist|from now on|after (today|tonight|this (letter|one|email|note|message|time))|starting (today|now)|until further notice|indefinitely)\b/i;
// A delay needs a time the owner gave: a date, a month, a season, "next year", "a few weeks". "Until I let you know",
// "before I reach out" or "for now" give none, so the stop stands with no follow-up date; "until I'm back on
// January 10" gives one (eighth review of #109).
const ownerTime=/\b(january|february|march|april|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sept?|oct|nov|dec|(?:in|until|till|after|before|by|mid|early|late|next|this) may|may \d{1,2}|monday|tuesday|wednesday|thursday|friday|saturday|sunday|tomorrow|(?:19|20)\d\d|spring|summer|fall|autumn|winter|holidays?|christmas|thanksgiving|new year|tax season|season|next (week|month|year|quarter)|this (week|month|year|quarter|season)|end of (the )?(week|month|year|quarter|season)|(a|one|two|three|four|five|six|few|couple|couple of|\d+) (days?|weeks?|months?|years?))\b|\b\d{1,2}\/\d{1,2}\b|\b\d{1,2}(:\d{2})?\s?(am|pm|a\.m\.|p\.m\.)|\b(noon|morning|afternoon|evening|tonight|weekends?|business hours|work hours|working hours)\b/i;
// "Again" and "any more" are permanent too, unless the same clause gives an end date: "no more letters until January".
const weakForever=/\b(again|any ?more)\b/i;
const untilDate=/\b(until|till|'til|before)\b/i;
// "After" a time, said of a stop, is when the stop starts.
const startAfter=/\bafter\s+(the\s+)?[\w']+(\s+(day|week|month|year|season|holidays?))?/;
// "Please do not unsubscribe me" asks to stay on the list.
const negated=/\b(do not|don'?t|not|never|no need to)\s+(please\s+)?(ever\s+)?$/i;
const stopAll=new RegExp(stop.source,'gi');
/** Every request to stop in a reply, each judged in its own clause: delayed only when its own clause gives a delay and
 *  no word that makes it permanent. */
function stops(flat:string){
  const out:{at:number;len:number;delayed:boolean}[]=[];
  for(const m of flat.matchAll(stopAll)){
    const at=m.index!+(m[1]?.length||0),len=m[0].length-(m[1]?.length||0),words=flat.slice(at,at+len);
    if(/^(remove|take|unsubscribe|leave)/i.test(words)&&negated.test(flat.slice(Math.max(0,at-20),at)))continue;
    const before=flat.slice(0,at),after=flat.slice(at+len);
    const from=Math.max(...[...before.matchAll(/[.!?;,]|\b(and|but)\b/gi)].map(x=>x.index!+x[0].length),0);
    const stopAt=after.search(/[.!?;,]|\b(and|but)\b/i),clause=flat.slice(from,at+len+(stopAt<0?after.length:stopAt));
    // A start that never ends is not a delay: "after today" opens a permanent stop.
    // "Don't write to me after tomorrow" starts a stop that never ends; only "until after…" is a delay.
    const starts=new RegExp(`(?<!\\b(until|till|'til|wait)\\s+)${startAfter.source}`,'gi');
    const timed=delay.test(clause.replace(new RegExp(forever.source,'gi'),' ').replace(starts,' '));
    out.push({at,len,delayed:timed&&ownerTime.test(clause)&&!forever.test(clause)&&(!weakForever.test(clause)||untilDate.test(clause))});
  }
  return out;
}
const rules:[ReplyClass,RegExp][]=[
  ['Wrong person',/\b(sold (the|my|our) (business|company|shop)|no longer (own|the owner|in business|operating|run)|passed away|deceased|closed (the|my|our) (business|doors|company|shop)|wrong (person|address)|not the owner|went out of business)\b/i],
  ['Not now',/\b(not interested (right now|at (this|the) (time|moment)|yet)|not (right )?now|not yet|not ready|maybe (later|next year|someday|one day|in a (few|couple of) years)|in a (few|couple of|couple) years|next year|down the road|ask me again|check back|try (me )?again|reach out (again )?(later|next year|in)|write (me )?(again|back) (later|next year|in)|after (the )?(summer|winter|season|tax season|holidays|new year)|in \d+ (months?|years?)|in (the )?(spring|summer|fall|autumn|winter)|(in|by|until) (19|20)\d\d|(until|till|after|in) (january|february|march|april|may|june|july|august|september|october|november|december))\b/i],
  ['Not interested',/\b(not interested|no interest|no,? thanks?|no thank you|not for sale|not selling|never (sell|selling)|pass on this)\b/i],
  ['Interested',/\b(i'?m interested|we'?re interested|interested in|yes,? please|call me|give me a call|please call|let'?s talk|like to (talk|meet|learn|hear|know)|sounds good|would like (one|the check|a check|to)|set up a (call|time|meeting)|happy to (talk|chat|meet))\b/i],
  ['Question',/\?|\b(how much|what (is|are|do|does|would)|how (does|do|long|would)|who (are|is)|why (do|did|would))\b/i],
];
/** The longest quote the database accepts. Longer sentences are cut to a window around the words matched. */
export const EVIDENCE_MAX=400;
const sentence=(text:string,at:number)=>{
  const t=text.replace(/\s+/g,' ');const start=Math.max(t.lastIndexOf('.',at-1),t.lastIndexOf('!',at-1),t.lastIndexOf('?',at-1),t.lastIndexOf('\n',at-1))+1;
  const ends=[t.indexOf('.',at),t.indexOf('!',at),t.indexOf('?',at)].filter(i=>i>=0);const end=ends.length?Math.min(...ends)+1:t.length;
  return t.slice(start,end).trim();
};

/** A date some months on, kept inside the target month: Jan 31 plus one month is Feb 28, never Mar 3. */
export function addMonths(isoDay:string,months:number){
  const [y,m,d]=isoDay.slice(0,10).split('-').map(Number),target=new Date(Date.UTC(y,m-1+months,1,12));
  const last=new Date(Date.UTC(target.getUTCFullYear(),target.getUTCMonth()+1,0,12)).getUTCDate();
  target.setUTCDate(Math.min(d,last));return target.toISOString().slice(0,10);
}

/** When to write again, from the owner's own words. Computed here; a person can change it. */
export function followUpDate(text:string,receivedOn:string):{on:string;timing:string}{
  const base=new Date(receivedOn+'T12:00:00Z'),y=base.getUTCFullYear(),iso=(d:Date)=>d.toISOString().slice(0,10);
  const plus=(months:number)=>addMonths(receivedOn,months);
  const next=(month:number,day=15)=>{const d=new Date(Date.UTC(y,month,day,12));if(d<=base)d.setUTCFullYear(y+1);return iso(d);};
  const t=text.toLowerCase();let m;
  if((m=t.match(/\bin (\d+) (month|year)s?\b/)))return {on:plus(+m[1]*(m[2]==='year'?12:1)),timing:m[0]};
  if((m=t.match(/\b(a few|a couple of|a couple|couple of) years\b/)))return {on:plus(m[1]==='a few'?36:24),timing:m[0]};
  if((m=t.match(/\b(?:in|by|until) ((?:19|20)\d\d)\b/))&&+m[1]>y)return {on:`${m[1]}-01-15`,timing:m[0]};
  if((m=t.match(/\bnext year\b/)))return {on:plus(12),timing:m[0]};
  // A date the owner named ("back on January 10", "after March 3"): that day, or the day after for "after".
  // A year written with it ("January 10, 2028", "March 2028") is kept, never moved to the next occurrence (Codex review).
  const MONTHS=['january','february','march','april','may','june','july','august','september','october','november','december'];
  if((m=t.match(/\b(january|february|march|april|may|june|july|august|september|october|november|december) (\d{1,2})(?:st|nd|rd|th)?(?:,?\s+((?:19|20)\d\d))?\b/))){
    const month=MONTHS.indexOf(m[1]),day=+m[2],after=/\bafter\s+(?:\w+\s+){0,2}$/.test(t.slice(0,m.index));
    if(day>=1&&day<=31){
      if(m[3]){const d=new Date(Date.UTC(+m[3],month,day+(after?1:0),12));return {on:iso(d<=base?new Date(base.getTime()+864e5):d),timing:m[0]};}
      return {on:next(month,day+(after?1:0)),timing:m[0]};
    }
  }
  // A date in numbers, as Americans write it ("until 1/10/2028", "after 3/15"): month first. Without a year it needs a
  // word of time before it, so "1/2 of the business" is never a date (follow-up from Codex's review of #109).
  if((m=t.match(/\b(\d{1,2})\/(\d{1,2})\/((?:19|20)\d\d|\d\d)\b/)||t.match(/\b(?:until|till|after|on|before|by|around|from|back|past)\s+(?:the\s+)?(\d{1,2})\/(\d{1,2})\b(?!\/)/))){
    const pre=t.slice(0,m.index).match(/\bafter\s+(?:the\s+)?$/)?.[0]||'',after=!!pre||/^after\b/.test(m[0]),timing=pre+m[0];
    const month=+m[1]-1,day=+m[2],year=m[3]?(m[3].length===2?2000+ +m[3]:+m[3]):0;
    // A day the calendar has ("2/30" is not one; "2/29" is, in a leap year).
    const real=new Date(Date.UTC(year||2028,month,day,12)).getUTCDate()===day&&month>=0&&month<12;
    if(real){
      if(year){const d=new Date(Date.UTC(year,month,day+(after?1:0),12));return {on:iso(d<=base?new Date(base.getTime()+864e5):d),timing};}
      // The next year that has this day, so February 29 waits for a leap year instead of becoming March 1 (Codex
      // review of #122); "after" is the day after that.
      for(let Y=y;Y<=y+8;Y++){const d=new Date(Date.UTC(Y,month,day,12));if(d.getUTCMonth()!==month)continue;const e=new Date(d.getTime()+(after?864e5:0));if(e>base)return {on:iso(e),timing};}
    }
  }
  // "March 2028" is mid-March 2028; "after March 2028" is the start of April 2028, like "after March" (follow-up from
  // Codex's review of #109).
  if((m=t.match(/\b(january|february|march|april|may|june|july|august|september|october|november|december),?\s+((?:19|20)\d\d)\b/))&&+m[2]>=y){
    const pre=t.slice(0,m.index).match(/\bafter\s+(?:the\s+)?(?:end\s+of\s+)?$/)?.[0]||'',after=!!pre;
    const d=new Date(Date.UTC(+m[2],MONTHS.indexOf(m[1])+(after?1:0),after?1:15,12));if(d>base)return {on:iso(d),timing:pre+m[0]};
  }
  if((m=t.match(/\b(?:until|till|after|in|by|before) (january|february|march|april|may|june|july|august|september|october|november|december)\b/)))
  {const month=['january','february','march','april','may','june','july','august','september','october','november','december'].indexOf(m[1]),after=m[0].startsWith('after');
    // "Until January" or "in January": mid-January. "After January": the start of February.
    return {on:next(after?month+1:month,after?1:15),timing:m[0]};}
  if((m=t.match(/\bafter (?:the )?(holidays|new year)\b/)))return {on:next(0,15),timing:m[0]};
  if((m=t.match(/\bafter (?:the )?tax season\b/)))return {on:next(4,1),timing:m[0]};
  if((m=t.match(/\b(?:after (?:the )?|in (?:the )?|until (?:the )?|till (?:the )?|before (?:the )?)(spring|summer|fall|autumn|winter)\b/))){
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
  // Curly and other typographic apostrophes match as straight ones; the evidence keeps the reply's own characters
  // (one character for one, so positions agree; fifth review of #109).
  const norm=flat.replace(/[\u2018\u2019\u02BC\u2032`\u00B4]/g,"'");
  const others=rules.map(([kind,re])=>{const m=re.exec(norm);return m?{kind,evidence:quote(flat,m.index,m[0].length)}:null;}).filter((x):x is {kind:ReplyClass;evidence:string}=>!!x);
  // Any request to stop that no delay qualifies wins outright, wherever it is in the reply.
  const st=stops(norm),firm=st.find(x=>!x.delayed),later=st.find(x=>x.delayed);
  if(!firm&&!later&&!others.length)return {kind:'Unclear',evidence:'',also:[],by:'rules'};
  let top:{kind:ReplyClass;evidence:string},rest:{kind:ReplyClass;evidence:string}[];
  if(firm){top={kind:'Remove me',evidence:quote(flat,firm.at,firm.len)};rest=others;}
  else if(later){
    // "Don't send anything until January" asks for a later letter. The next reading wins ("don't call before 5pm, but
    // yes" is interested); with none, it is not now. The possible stop is still flagged for a person to read.
    const stopped={kind:'Remove me' as ReplyClass,evidence:quote(flat,later.at,later.len)};
    top=others[0]||{kind:'Not now',evidence:stopped.evidence};rest=[stopped,...others.slice(others.length?1:0)];
  }
  else [top,...rest]=others;
  // "Interested, but call me next year" is a not-now; a question beside interest is answered on the call.
  // A possible request to stop is always shown.
  // A refusal in its own words beside a Not now ("Not now. Actually, no thanks; I am not selling.") is shown for a person
  // to resolve; only the words Not now itself matched ("not interested right now") are dropped (Codex review of #109).
  const overlaps=(h:{evidence:string})=>h.evidence===top.evidence;
  const also=rest.filter(h=>h.kind==='Remove me'||(!(top.kind==='Interested'&&h.kind==='Question')&&!(top.kind==='Not now'&&(h.kind==='Interested'||h.kind==='Question'||(h.kind==='Not interested'&&overlaps(h)))))).map(h=>h.kind);
  const out:Sorted={kind:top.kind,evidence:top.evidence,also:[...new Set(also)],by:'rules'};
  if(top.kind==='Not now'){const f=followUpDate(t.replace(/[\u2018\u2019\u02BC\u2032`\u00B4]/g,"'"),receivedOn);out.followUpOn=f.on;out.timing=f.timing;}
  return out;
}
/** The sentence around a match, from the reply word for word. A sentence longer than the database allows is cut to
 *  a window around the matched words, still word for word. */
function quote(flat:string,at:number,len:number){
  // Counted in characters as the database counts them, so an emoji never splits or tips a quote over the limit.
  const s=sentence(flat,at);if([...s].length<=EVIDENCE_MAX)return s;
  const cps=[...flat],cpAt=[...flat.slice(0,at)].length,room=Math.max(0,EVIDENCE_MAX-[...flat.slice(at,at+len)].length),from=Math.max(0,cpAt-Math.floor(room/2));
  return cps.slice(from,from+EVIDENCE_MAX).join('').trim();
}

/** Kalling's rule for owners who do not reply: a second letter 45 days after the first, a last one 6 months
 *  after that, then no more. A named rule so the attorney can review it and it can change in one place. */
export const followUpRule={second:45,thirdMonths:6,maxUnanswered:3,label:'A second letter 45 days after the first, a last one 6 months later, then stop.'};
export function noReplyDue(mailedAt:string,lettersMailed:number):string|null{
  if(lettersMailed>=followUpRule.maxUnanswered)return null;
  const d=new Date(mailedAt);
  if(lettersMailed<=1){d.setUTCDate(d.getUTCDate()+followUpRule.second);return d.toISOString().slice(0,10);}
  return addMonths(d.toISOString().slice(0,10),followUpRule.thirdMonths);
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
