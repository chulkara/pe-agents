// Reply sorting for the research computer: one owner reply in, one proposed kind out, with a quote that must be
// copied from the reply word for word. Uses the shared local-only runner (checkpoints, call budget, model checks).
import {runLocalPlaybook} from './local-agent-runner.mjs';
import {validateReplyPacket,validateReplyAnswer,replySchema,replySystem,replyPlaybook} from '../lib/replyModel.ts';

export function runLocalReply(packet,options={}){
  const p0=validateReplyPacket(packet);
  return runLocalPlaybook(p0,{version:replyPlaybook,maxCalls:3,
    validatePacket:async p=>validateReplyPacket(p),
    validateResult:async r=>{if(!r||r.kind!=='reply')throw Error('Reply result does not match its assignment.');validateReplyAnswer(r.answer,p0.data.text);},
    execute:async(p,step,onProgress)=>{
      const user=JSON.stringify({reply:p.data.text,received:p.data.receivedOn,responseSchema:replySchema});
      let last='';
      for(let attempt=0;attempt<3;attempt++){
        const messages=[{role:'system',content:replySystem},{role:'user',content:user},...(last?[{role:'user',content:'Your previous answer was rejected: '+last+' Copy the quote exactly from the reply and return only JSON that matches the schema.'}]:[])];
        onProgress({step:'reply:try'+attempt,label:'Reading the reply',status:'Running'});
        try{return {kind:'reply',answer:await step('reply:try'+attempt,replySchema,messages,v=>validateReplyAnswer(v,p.data.text))};}
        catch(e){const m=String(e.message||e);if(!/quote|reply kinds|short reason|invalid JSON|incomplete response/i.test(m)||attempt===2)throw Error(attempt===2?'The local model could not sort this reply after three tries: '+m:m);last=m;}
      }
      throw Error('The local model could not sort this reply.');
    }},options);
}
