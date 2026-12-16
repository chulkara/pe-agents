// Asking the local model what an owner's reply means, for the replies the word rules in replies.ts cannot sort.
// Shared by the browser and the research computer. The model only proposes a kind and must quote the reply word
// for word; anything else is thrown away. A person still chooses and saves. The model sees the reply and its date
// only: no name, business, address or record of any kind.
import {replyClasses,followUpDate,type ReplyClass,type Sorted} from './replies.ts';
import {sha256} from './agentProtocol.ts';
import {workerGeneration} from './drafting.ts';

/** Workers from this generation on understand reply assignments. */
export const REPLY_WORKER=4;
export const supportsReplies=(v?:string|null)=>workerGeneration(v)>=REPLY_WORKER;
export const replyPlaybook='local-reply-v1';
export type ReplyPacket={version:1;playbook:'local-reply-v1';kind:'reply';id:string;scopeId:'sourcing';inputHash:string;data:{text:string;receivedOn:string}};
export type ReplyAnswer={kind:ReplyClass;quote:string;reason:string};
export type ModelReading=ReplyAnswer&{model:string;followUpOn?:string;timing?:string};

const flat=(s:string)=>String(s??'').replace(/\s+/g,' ').trim();
const isDate=(d:string)=>/^\d{4}-\d{2}-\d{2}$/.test(d)&&new Date(d+'T12:00:00Z').toISOString().slice(0,10)===d;

/** Ask the model only when the words alone could not decide, and never when the reply reads, even in part, as a request
 *  to stop. In the app a person also confirms it is not one before the model is asked (review of #110). */
export const needsModel=(s:Sorted)=>s.kind!=='Remove me'&&!s.also.includes('Remove me')&&(s.kind==='Unclear'||s.also.length>0);
/** Tries per reply. Each try is a new assignment with a fresh checkpoint: "reply-<hash>", then "-1", "-2". */
export const MAX_ASKS=3;

export async function replyPacket(text:string,receivedOn:string,attempt=0):Promise<ReplyPacket>{
  if(!Number.isInteger(attempt)||attempt<0||attempt>=MAX_ASKS)throw Error('No more tries for this reply.');
  const t=flat(text);if(!t||t.length>2000)throw Error('Write down what they said, in 2,000 characters or fewer.');
  if(!isDate(receivedOn))throw Error('Use the date the reply arrived.');
  const inputHash=await sha256(JSON.stringify({playbook:replyPlaybook,text:t,receivedOn}));
  // The same reply on the same day is the same assignment, so asking twice does not run the model twice.
  return {version:1,playbook:replyPlaybook,kind:'reply',id:'reply-'+inputHash.slice(0,40)+(attempt?'-'+attempt:''),scopeId:'sourcing',inputHash,data:{text:t,receivedOn}};
}

export function validateReplyPacket(value:unknown):ReplyPacket{
  const p=value as ReplyPacket;
  const ok=!!p&&typeof p==='object'&&p.version===1&&p.playbook===replyPlaybook&&p.kind==='reply'&&p.scopeId==='sourcing'&&/^reply-[0-9a-f]{40}(-[1-9])?$/.test(p.id)&&/^[0-9a-f]{64}$/.test(p.inputHash)&&p.id.slice(0,46)==='reply-'+p.inputHash.slice(0,40)
    &&Object.keys(p).sort().join()==='data,id,inputHash,kind,playbook,scopeId,version'&&!!p.data&&Object.keys(p.data).sort().join()==='receivedOn,text'
    &&typeof p.data.text==='string'&&flat(p.data.text)===p.data.text&&p.data.text.length>=1&&p.data.text.length<=2000&&isDate(p.data.receivedOn);
  if(!ok)throw Error('Unsupported reply assignment. Only the reply and its date may be sent.');
  return p;
}

export const replySchema={type:'object',additionalProperties:false,required:['kind','quote','reason'],properties:{
  kind:{type:'string',enum:replyClasses},quote:{type:'string',maxLength:400},reason:{type:'string',maxLength:240}}};

export const replySystem=[
  'You read one reply that the owner of a small heating and cooling business sent to a business broker, who had written offering a free, private valuation.',
  'Choose the one kind that best describes what the owner wants:',
  '- "Remove me": they ask not to be contacted, written to or called again, in any words. This always wins.',
  '- "Wrong person": the business was sold or closed, the owner died, or the letter reached someone who is not the owner.',
  '- "Not now": they might be open later, or give a time to write again.',
  '- "Not interested": they decline, with no sign they want to hear again.',
  '- "Interested": they want the valuation, a call or a meeting now.',
  '- "Question": they ask something before deciding, with no clear yes or no.',
  '- "Unclear": none of these fits, or you are not sure.',
  'Rules: "quote" must be copied exactly, character for character, from the reply: the shortest part that shows the kind. Use an empty quote only for "Unclear".',
  '"reason" is one plain sentence for the broker, under 30 words. Do not invent facts that are not in the reply. Return only JSON that matches the schema.',
].join('\n');

/** Checks a model answer against the reply. The quote must be in the reply word for word. */
export function validateReplyAnswer(value:unknown,text:string):ReplyAnswer{
  const a=value as ReplyAnswer;
  if(!a||typeof a!=='object'||!replyClasses.includes(a.kind))throw Error('The model did not return one of the reply kinds.');
  const quote=flat(a.quote),reason=flat(a.reason).replace(/--+/g,'-');
  if(a.kind!=='Unclear'&&!quote)throw Error('The model must quote the reply.');
  if(quote.length>400)throw Error('The quote is too long.');
  // Found in the reply itself, ignoring case, so the reply's own spelling comes back. The match runs on the reply's
  // text unchanged: lowercasing first can change lengths ("İ") and shift the words returned (review of #110).
  const hit=quote?flat(text).match(new RegExp(quote.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'iu')):null;
  if(quote&&!hit)throw Error('The quote must be copied exactly from the reply.');
  if(!reason||reason.length>240)throw Error('The model must give one short reason.');
  return {kind:a.kind,quote:hit?hit[0]:'',reason};
}

/** What the browser accepts back from the research computer: the same checks again, for this exact reply. */
export function readReplyResult(result:unknown,packet:ReplyPacket):ModelReading{
  const r=result as {playbook?:string;inputHash?:string;id?:string;provider?:string;kind?:string;model?:string;answer?:unknown};
  if(!r||r.playbook!==replyPlaybook||r.inputHash!==packet.inputHash||r.id!==packet.id||r.kind!=='reply'||r.provider!=='Ollama local')throw Error('The research computer returned a result for a different reply.');
  const a=validateReplyAnswer(r.answer,packet.data.text);
  if(a.kind==='Not now'){const f=followUpDate(packet.data.text,packet.data.receivedOn);return {...a,model:String(r.model||''),followUpOn:f.on,timing:f.timing};}
  return {...a,model:String(r.model||'')};
}
