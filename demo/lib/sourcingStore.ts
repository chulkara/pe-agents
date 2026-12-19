import type {SupabaseClient} from '@supabase/supabase-js';
import type {Channel} from './emails.ts';
import {clearanceFromRow,type OutreachClearance} from './outreach.ts';
import {setChannel,transitionDecision,type ApprovalView,type Decision,type ProspectStatus,type ReplyRecord,type SourcingDecisions} from './sourcing.ts';

/** `expect`: for an approval, how the letter goes and to whom as the approver saw it. */
export type SourcingDecisionInput={status:ProspectStatus;letter?:string;note?:string;reply?:ReplyRecord;followUpOn?:string;expect?:ApprovalView};
/** Statuses the first database version (Nov 27) knows. Replies and follow-ups need the Dec 16 update. */
const firstVersion=new Set<ProspectStatus>(['New','Letter drafted','Letter approved','Mailed','Replied','Not interested','Do not contact']);
export const followUpUpdate='20261216090000_kalling_sourcing_replies';
export const emailUpdate='20261216110000_kalling_sourcing_email';
export type ChannelInput={channel:Channel;emailTo?:string};
export type SourcingDecisionStore={
  mode:'local'|'cloud';
  list():Promise<SourcingDecisions>;
  decide(licenseNo:string,input:SourcingDecisionInput):Promise<Decision>;
  /** How the next letter goes, and to which email address. Only before it is approved. */
  channel(licenseNo:string,input:ChannelInput):Promise<Decision>;
  /** Hosted only: the attorney's clearance the database holds outreach to, or 'missing' before that update. */
  clearance?():Promise<OutreachClearance|null|'missing'>;
};

export function localSourcingStore(actor:string):SourcingDecisionStore{
  let state:SourcingDecisions={decisions:{},doNotContact:[]};
  return {
    mode:'local',
    async list(){return structuredClone(state);},
    async decide(licenseNo,{status,letter,note,reply,followUpOn,expect}){
      const license=licenseNo.replace(/\s+/g,' ').trim().toUpperCase();
      if(!license||[...license].length>40)throw Error('Enter a license number between 1 and 40 characters.');
      if(note!==undefined&&[...note].length>400)throw Error('Keep the note to 400 characters or fewer.');
      state=transitionDecision(state,license,{
        status,updatedBy:actor,
        ...(status==='Letter approved'||status==='Follow-up approved'?{approvedBy:actor}:{}),
        ...(letter!==undefined?{letter}:{}),
        ...(note!==undefined?{note}:{}),
        ...(reply?{reply}:{}),
        ...(followUpOn?{followUpOn}:{}),
        ...(expect?{expect}:{}),
      });
      return {...state.decisions[license]};
    },
    async channel(licenseNo,input){
      const license=licenseNo.replace(/\s+/g,' ').trim().toUpperCase();
      state=setChannel(state,license,input);
      return {...state.decisions[license]};
    },
  };
}

type DecisionRow={
  license_no:string;
  status:ProspectStatus;
  letter:string|null;
  approved_by:string|null;
  approved_at:string|null;
  mailed_at:string|null;
  note:string|null;
  updated_by:string;
  updated_at:string;
  reply_text?:string|null;reply_channel?:ReplyRecord['channel']|null;reply_on?:string|null;reply_kind?:ReplyRecord['kind']|null;reply_evidence?:string|null;reply_by?:ReplyRecord['by']|null;
  follow_up_on?:string|null;letters?:number|null;last_mailed?:string|null;
  earlier_replies?:{text:string;channel:ReplyRecord['channel'];received_on:string;kind:ReplyRecord['kind'];evidence?:string;by:ReplyRecord['by']}[]|null;
  channel?:Channel|null;email_to?:string|null;last_channel?:Channel|null;last_email_to?:string|null;emailed_to?:string[]|null;
};

function decisionFromRow(row:DecisionRow):Decision{
  return {
    status:row.status,
    letter:row.letter??undefined,
    approvedBy:row.approved_by??undefined,
    approvedAt:row.approved_at??undefined,
    mailedAt:row.mailed_at??undefined,
    note:row.note??undefined,
    updatedBy:row.updated_by,
    updatedAt:row.updated_at,
    ...(row.reply_text&&row.reply_channel&&row.reply_on&&row.reply_kind&&row.reply_by?{reply:{text:row.reply_text,channel:row.reply_channel,receivedOn:row.reply_on,kind:row.reply_kind,evidence:row.reply_evidence||'',by:row.reply_by}}:{}),
    ...(row.follow_up_on?{followUpOn:row.follow_up_on}:{}),
    ...(row.earlier_replies?.length?{earlierReplies:row.earlier_replies.map(r=>({text:r.text,channel:r.channel,receivedOn:r.received_on,kind:r.kind,evidence:r.evidence||'',by:r.by}))}:{}),
    ...(row.letters?{letters:row.letters}:{}),
    ...(row.last_mailed?{lastMailed:row.last_mailed}:{}),
    ...(row.channel==='Email'?{channel:'Email' as const}:{}),
    ...(row.email_to?{emailTo:row.email_to}:{}),
    ...(row.last_channel?{lastChannel:row.last_channel}:{}),
    ...(row.last_email_to?{lastEmailTo:row.last_email_to}:{}),
    ...(row.emailed_to?.length?{emailedTo:row.emailed_to}:{}),
  };
}

export function cloudSourcingStore(client:SupabaseClient):SourcingDecisionStore{
  return {
    mode:'cloud',
    async list(){
      const {data,error}=await client.rpc('kalling_sourcing_list');
      if(error)throw Error(error.code==='PGRST202'?'Saved sourcing decisions are not available yet.':error.message);
      if(!Array.isArray(data))throw Error('Could not load saved sourcing decisions. Try again.');
      const rows:DecisionRow[]=data;
      return {
        decisions:Object.fromEntries(rows.map(row=>[row.license_no,decisionFromRow(row)])),
        doNotContact:rows.filter(row=>row.status==='Do not contact').map(row=>row.license_no),
      };
    },
    async decide(licenseNo,{status,letter,note,reply,followUpOn,expect}){
      // An approval names what the approver saw, so a change made meanwhile by someone else is caught (Dec 16 email
      // update). Before that update there is no email, so a plain approval is the same thing.
      if(expect&&(status==='Letter approved'||status==='Follow-up approved')){
        const r=await client.rpc('kalling_sourcing_approve',{p_license:licenseNo,p_status:status,p_letter:letter??null,p_note:note??null,p_channel:expect.channel,p_email:expect.emailTo??null});
        if(!r.error){if(!r.data||r.data.status!==status)throw Error('Could not confirm the sourcing decision. Reload the list and try again.');return decisionFromRow(r.data);}
        if(r.error.code!=='PGRST202')throw Error(r.error.message);
        if(expect.channel==='Email')throw Error(`Email drafts need the database update ${emailUpdate}. Until Karan applies it, letters go on paper.`);
      }
      // The Dec 16 function handles every step. Before Karan applies that update, the first function still
      // saves the steps it knows; replies and follow-ups say what is missing instead of failing quietly.
      let {data,error}=await client.rpc('kalling_sourcing_step',{
        p_license:licenseNo,p_status:status,p_letter:letter??null,p_note:note??null,
        p_reply:reply?{text:reply.text,channel:reply.channel,received_on:reply.receivedOn,kind:reply.kind,evidence:reply.evidence,by:reply.by}:null,
        p_follow_up:followUpOn??null,
      });
      if(error?.code==='PGRST202'){
        if(!firstVersion.has(status)||reply||followUpOn)throw Error(`Replies and follow-ups need the database update ${followUpUpdate}. Until Karan applies it, save the reply as a note.`);
        ({data,error}=await client.rpc('kalling_sourcing_decide',{p_license:licenseNo,p_status:status,p_letter:letter??null,p_note:note??null}));
      }
      if(error)throw Error(error.code==='PGRST202'?'Saved sourcing decisions are not available yet.':error.message);
      if(!data||data.status!==status)throw Error('Could not confirm the sourcing decision. Reload the list and try again.');
      return decisionFromRow(data);
    },
    async clearance(){
      const {data,error}=await client.rpc('kalling_outreach_clearance');
      if(error){if(error.code==='PGRST202')return 'missing';throw Error(error.message);}
      return clearanceFromRow(data);
    },
    async channel(licenseNo,{channel,emailTo}){
      const {data,error}=await client.rpc('kalling_sourcing_channel',{p_license:licenseNo,p_channel:channel,p_email:emailTo??null});
      if(error)throw Error(error.code==='PGRST202'?`Email drafts need the database update ${emailUpdate}. Until Karan applies it, letters go on paper.`:error.message);
      if(!data||(data.channel??'Letter')!==channel)throw Error('Could not confirm how this letter is sent. Reload the list and try again.');
      return decisionFromRow(data);
    },
  };
}
