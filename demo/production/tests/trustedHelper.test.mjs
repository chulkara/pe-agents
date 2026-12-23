import {test,before,after} from 'node:test';import assert from 'node:assert/strict';import {executionFixture} from './execution-helpers.mjs';
// The trusted-helper seat: the owner names what a helper may do (upload documents, draft replies),
// drafts wait for the owner and are unreadable by the brokerage, and approvals never delegate.
// s.seller owns the portal; s.owner runs the brokerage; s.outsider plays the trusted niece.
let s,req,req2,hid,draft;
before(async()=>{s=await executionFixture();
 const r=(title,why)=>s.one(s.owner,'select public.kalling_portal_save_request($1,$2)',[s.portal,{title,needed:'Full-year statement for the business.',why,sharing:'Shared with approved buyers after an NDA.',contact:{name:'Fictional Advisor',email:'fictional-0@marketplace.invalid'},due:'2026-12-15'}]);
 req=await r('2019 tax return','Buyers will ask for the history.');req2=await r('Vendor list','Buyer diligence after a letter of intent.');});
after(()=>s?.db.close());
const helper=()=>s.outsider;

test('the owner names what a helper may do: drafting on, uploads off',async()=>{
 const token=await s.one(s.seller,'select public.kalling_helper_add($1,$2,$3,$4,$5,$6)',[s.portal,'Fictional Priya','fictional-5@marketplace.invalid',90,false,true]);
 await s.one(helper(),'select public.kalling_helper_accept($1)',[token]);
 const list=await s.one(s.seller,'select public.kalling_helper_owner_list($1)',[s.portal]);hid=list[0].helper.id;
 assert.deepEqual(list[0].can,{upload:false,draft:true});
 await s.one(s.seller,'select public.kalling_helper_assign($1,$2)',[hid,[req]]);
 await assert.rejects(s.one(helper(),'select public.kalling_helper_reserve($1,$2,$3,$4,$5,$6,$7)',[hid,req,'t.pdf','application/pdf',100,'a'.repeat(64),'']),/not turned on document uploads/);
 const home=await s.one(helper(),'select public.kalling_helper_home()');
 assert.deepEqual(home[0].can,{upload:false,draft:true});
});

test('a draft waits for the owner; the brokerage cannot read or decide it',async()=>{
 await assert.rejects(s.one(helper(),'select public.kalling_helper_draft($1,$2,$3)',[hid,req2,'The vendor list is attached.']),/not assigned/);
 await assert.rejects(s.one(helper(),'select public.kalling_helper_draft($1,$2,$3)',[hid,req,'Hi']),/5 to 2,000 characters/);
 draft=await s.one(helper(),'select public.kalling_helper_draft($1,$2,$3)',[hid,req,'The 2019 return is with the old accountant. I have asked for a copy.']);
 await assert.rejects(s.one(helper(),'select public.kalling_helper_draft($1,$2,$3)',[hid,req,'Another draft.']),/already sent a draft/);
 await assert.rejects(s.as(s.owner,'select * from kalling_private.helper_drafts'),/permission denied/);
 await assert.rejects(s.as(s.seller,'select * from kalling_private.helper_drafts'),/permission denied/);
 await assert.rejects(s.one(s.owner,'select public.kalling_helper_draft_decide($1,$2,$3)',[draft,'Used','']),/Only the business owner/);
 await assert.rejects(s.one(s.buyer,'select public.kalling_helper_draft_decide($1,$2,$3)',[draft,'Used','']),/Only the business owner/);
 assert.equal((await s.as(s.owner,'select seller_note from public.kalling_portal_requests where id=$1',[req]))[0].seller_note,'','nothing reaches the request before the owner decides');
 assert.equal((await s.one(helper(),'select public.kalling_helper_home()'))[0].requests[0].drafts[0].status,'Waiting for owner');
});

test('using a draft saves it as the owner’s own unsent reply; a draft decides once',async()=>{
 await s.one(s.seller,'select public.kalling_helper_draft_decide($1,$2,$3)',[draft,'Used','']);
 const r=(await s.as(s.owner,'select seller_note,status from public.kalling_portal_requests where id=$1',[req]))[0];
 assert.equal(r.seller_note,'The 2019 return is with the old accountant. I have asked for a copy.');
 assert.equal(r.status,'In progress','saved, not sent: the owner still sends');
 const list=await s.one(s.seller,'select public.kalling_helper_owner_list($1)',[s.portal]);
 assert.equal(list[0].drafts.find(d=>d.id===draft).status,'Used');
 await assert.rejects(s.one(s.seller,'select public.kalling_helper_draft_decide($1,$2,$3)',[draft,'Used','']),/no longer waiting/);
});

test('withdrawing, sending back, and access changes',async()=>{
 const d2=await s.one(helper(),'select public.kalling_helper_draft($1,$2,$3)',[hid,req,'Second note for the same request.']);
 await assert.rejects(s.one(s.other,'select public.kalling_helper_draft_withdraw($1)',[d2]),/own drafts/);
 await s.one(helper(),'select public.kalling_helper_draft_withdraw($1)',[d2]);
 const d3=await s.one(helper(),'select public.kalling_helper_draft($1,$2,$3)',[hid,req,'Third try, wrong year mentioned.']);
 await s.one(s.seller,'select public.kalling_helper_draft_decide($1,$2,$3)',[d3,'Declined','Check the year']);
 const list=await s.one(s.seller,'select public.kalling_helper_owner_list($1)',[s.portal]);
 assert.equal(list[0].drafts.find(d=>d.id===d3).ownerNote,'Check the year');
 assert.equal((await s.as(s.owner,'select seller_note from public.kalling_portal_requests where id=$1',[req]))[0].seller_note,'The 2019 return is with the old accountant. I have asked for a copy.','a declined draft changes nothing');
 // The owner flips what Priya may do: uploads on, drafting off.
 await assert.rejects(s.one(s.owner,'select public.kalling_helper_access($1,$2,$3)',[hid,true,false]),/Only the business owner/);
 await s.one(s.seller,'select public.kalling_helper_access($1,$2,$3)',[hid,true,false]);
 await assert.rejects(s.one(helper(),'select public.kalling_helper_draft($1,$2,$3)',[hid,req,'One more thought.']),/not turned on drafting/);
 const up=await s.one(helper(),'select public.kalling_helper_reserve($1,$2,$3,$4,$5,$6,$7)',[hid,req,'t.pdf','application/pdf',100,'a'.repeat(64),'']);
 assert.ok(up.id,'uploads work once the owner turns them on');
});

test('a submitted request keeps its sent words until the firm sends it back',async()=>{
 await s.one(s.seller,'select public.kalling_helper_access($1,$2,$3)',[hid,true,true]);
 const d=await s.one(helper(),'select public.kalling_helper_draft($1,$2,$3)',[hid,req,'Use me after submission, please.']);
 await s.one(s.seller,'select public.kalling_portal_submit($1)',[req]);
 await assert.rejects(s.one(s.seller,'select public.kalling_helper_draft_decide($1,$2,$3)',[d,'Used','']),/sent for review/);
 await s.one(s.owner,'select public.kalling_portal_review($1,$2,$3)',[req,'Needs changes','Wrong year on the return.']);
 await s.one(s.seller,'select public.kalling_helper_draft_decide($1,$2,$3)',[d,'Used','']);
 const r=(await s.as(s.owner,'select seller_note,status from public.kalling_portal_requests where id=$1',[req]))[0];
 assert.equal(r.seller_note,'Use me after submission, please.');assert.equal(r.status,'In progress');
});

test('removal withdraws waiting drafts',async()=>{
 await s.one(s.seller,'select public.kalling_helper_access($1,$2,$3)',[hid,true,true]);
 const d4=await s.one(helper(),'select public.kalling_helper_draft($1,$2,$3)',[hid,req,'Waiting when the owner removes me.']);
 await s.one(s.seller,'select public.kalling_helper_remove($1)',[hid]);
 await assert.rejects(s.one(helper(),'select public.kalling_helper_draft_withdraw($1)',[d4]),/still waiting/);
 assert.equal((await s.one(helper(),'select public.kalling_helper_home()')).length,0);
});
