import {test} from 'node:test';import assert from 'node:assert/strict';
import * as A from '../lib/listingAlerts.ts';import * as B from '../lib/brokerage.ts';import {sampleListings} from '../lib/brokerageSamples.ts';
const advisor={kind:'advisor',name:'Fictional advisor',canWrite:true},buyer={kind:'buyer',email:'buyer@fictional.invalid'};
const profile={name:'Fictional Buyer',type:'Owner-operator',funds:'Under $250K',financing:[],phone:'',company:'',experience:'Fictional software test buyer, no real contact.',regions:['Central Jersey'],maxPrice:1000000};
const input={frequency:'Individual alerts',minPrice:100,maxPrice:1000000,regions:['Central Jersey'],allRegions:false,consent:true};
const base=()=>({...B.registerBuyer(B.emptyBrokerDb(),buyer.email,profile),listings:[{...sampleListings[0],id:'L',sample:false,askingPrice:1000000,confidential:{businessName:'PRIVATE NAME',city:'PRIVATE TOWN',details:'PRIVATE TEXT',website:'private.invalid'}}]});
const prepared=()=>A.prepareAlerts(A.saveAlertPreference(base(),buyer,input),advisor);
test('one exact matcher handles price limits, missing preferences, sample and availability',()=>{const p={...A.blankPreference(),...input},l=base().listings[0];assert.equal(A.matchListing(p,l).match,true);assert.equal(A.matchListing(p,{...l,askingPrice:100}).match,true);for(const price of [99,1000001,1100000,0,NaN])assert.equal(A.matchListing(p,{...l,askingPrice:price}).match,false);for(const status of ['Draft','Under LOI','Sold','Withdrawn'])assert.equal(A.matchListing(p,{...l,status}).match,false);assert.equal(A.matchListing(p,{...l,sample:true}).match,false);assert.equal(A.matchListing(p,{...l,sample:true},true).match,true);assert.equal(A.matchListing(A.blankPreference(),l).match,false);assert.equal(B.matchesBuyBox(base().buyers[0],{...l,askingPrice:1050000}),false);});
test('subscriptions require explicit consent and queue public fields only, without duplicate replay',()=>{let d=base();assert.equal(d.buyers[0].alerts,false);assert.equal(A.prepareAlerts({...d,buyers:d.buyers.map(b=>({...b,alerts:true}))},advisor).alertOutbox.length,0);assert.throws(()=>A.saveAlertPreference(d,buyer,{...input,consent:false}),/Confirm consent/);d=prepared();assert.equal(d.alertOutbox.length,1);const m=d.alertOutbox[0];for(const text of ['PRIVATE NAME','PRIVATE TOWN','PRIVATE TEXT','private.invalid','Under $250K'])assert.equal(JSON.stringify(m).includes(text),false);assert.equal(A.prepareAlerts(d,advisor).alertOutbox.length,1);assert.equal(A.prepareAlerts({...d,listings:d.listings.map(l=>({...l,updatedAt:'changed'}))},advisor).alertOutbox.length,1);assert.equal(A.prepareAlerts({...d,listings:d.listings.map(l=>({...l,status:'Sold'}))},advisor).alertOutbox.length,1);});
test('exact preview review, consent and content are rechecked before a simulated send',()=>{let d=prepared(),m=d.alertOutbox[0];assert.throws(()=>A.approveAlert(d,advisor,m.id,'forged'),/content changed/);d=A.approveAlert(d,advisor,m.id,A.alertSnapshot(m));const changed={...d,listings:d.listings.map(l=>({...l,summary:'new public text'}))};assert.equal(A.claimAlert(changed,m.id).db.alertOutbox[0].status,'Suppressed');const stopped=A.unsubscribeAlerts(d,d.alertPreferences[0].token);assert.equal(stopped.alertPreferences[0].frequency,'Off');assert.equal(A.claimAlert(stopped,m.id).token,null);assert.throws(()=>A.simulateAlert(stopped,advisor,m.id),/Approve/);d=A.simulateAlert(d,advisor,m.id);assert.equal(d.alertOutbox[0].status,'Simulated');assert.match(d.alertOutbox[0].notice,/No email was sent/);});
test('claims are fenced, known failures back off, and interrupted delivery becomes uncertain',()=>{let d=prepared(),m=d.alertOutbox[0];d=A.approveAlert(d,advisor,m.id,A.alertSnapshot(m));const at=Date.now()+1000,c=A.claimAlert(d,m.id,at);assert.ok(c.token);assert.equal(A.claimAlert(c.db,m.id,at).token,null);assert.throws(()=>A.finishAlert(c.db,m.id,'stale','Simulated','',at),/lease/);const failed=A.finishAlert(c.db,m.id,c.token,'Known transient failure','',at);assert.equal(A.claimAlert(failed,m.id,at+100).token,null);const retry=A.claimAlert(failed,m.id,at+200000);assert.ok(retry.token);const uncertain=A.finishAlert(retry.db,m.id,retry.token,'Uncertain','',at+200001);assert.equal(A.claimAlert(uncertain,m.id,at+999999).token,null);assert.equal(A.claimAlert(c.db,m.id,at+61000).db.alertOutbox[0].status,'Delivery uncertain');});
test('the box honors the directory filters, one reason per miss, and old boxes stay valid',()=>{
 const d=base(),l={...d.listings[0],focus:'Residential service & replacement',sde:860000,recurringPct:58,sellerFinancing:true,realEstate:'Leased facility'};
 const p={...A.blankPreference(),...input};
 // A box with none of the new fields set matches exactly as before, including one read back from storage without the keys.
 assert.equal(A.matchListing(p,l).match,true);
 const stored={regions:['Central Jersey'],allRegions:false,minPrice:100,maxPrice:1000000};
 assert.equal(A.matchListing(stored,l).match,true);
 // Each filter blocks on its own, with a reason an owner-operator can read.
 assert.equal(A.matchListing({...p,focus:'Commercial HVAC/R'},l).reason,'A different kind of work: Residential service & replacement.');
 assert.equal(A.matchListing({...p,minSde:900000},l).reason,'Earnings below your minimum.');
 assert.equal(A.matchListing({...p,minSde:900000},{...l,sde:0}).reason,'Earnings are not disclosed yet.');
 assert.equal(A.matchListing({...p,recurringOnly:true},{...l,recurringPct:40}).reason,'Less than half the revenue is recurring.');
 assert.equal(A.matchListing({...p,sellerFinancing:true},{...l,sellerFinancing:false}).reason,'No seller financing is offered.');
 assert.equal(A.matchListing({...p,realEstate:true},l).reason,'No real estate with this one.');
 // A full box that fits names what fit, so the feed line explains itself.
 const fit=A.matchListing({...p,focus:'Residential service & replacement',minSde:800000,recurringOnly:true,sellerFinancing:true},l);
 assert.equal(fit.match,true);
 assert.ok(fit.reason.includes('Residential service & replacement')&&fit.reason.includes('58% recurring revenue')&&fit.reason.includes('seller financing offered'),fit.reason);
 // Saving validates the new fields and persists them; an input without them saves the open box.
 const saved=A.saveAlertPreference(d,buyer,{...input,focus:'Commercial HVAC/R',minSde:500000,recurringOnly:true,sellerFinancing:false,realEstate:false}).alertPreferences[0];
 assert.deepEqual([saved.focus,saved.minSde,saved.recurringOnly],['Commercial HVAC/R',500000,true]);
 const open_=A.saveAlertPreference(d,buyer,input).alertPreferences[0];
 assert.deepEqual([open_.focus,open_.minSde,open_.recurringOnly,open_.sellerFinancing,open_.realEstate],[null,null,false,false,false]);
 assert.throws(()=>A.saveAlertPreference(d,buyer,{...input,focus:'Plumbing'}),/real kind of work/);
 assert.throws(()=>A.saveAlertPreference(d,buyer,{...input,minSde:12.5}),/whole-dollar minimum earnings/);
});
test('the box at the door seeds once, keeps an existing box, and never breaks the profile save',async()=>{
 const calls=[];
 const store=(pref,saveErr)=>({async preference(){if(pref instanceof Error)throw pref;return pref;},async save(i){calls.push(i);if(saveErr)throw saveErr;}});
 const blank=A.blankPreference('b1');
 // No box yet + a usable profile: seeded with email off and no consent.
 assert.equal(await A.seedBoxFromProfile(store(blank),['Central Jersey'],3000000),'seeded');
 assert.deepEqual(calls.pop(),{regions:['Central Jersey'],allRegions:false,minPrice:null,maxPrice:3000000,frequency:'Off',consent:false});
 // An existing box (any saved version) is kept untouched, whatever the profile says.
 assert.equal(await A.seedBoxFromProfile(store({...blank,version:3}),['North Jersey'],9000000),'kept');
 assert.equal(calls.length,0);
 // A profile without regions or without a positive budget seeds nothing.
 for(const [r,m] of [[[],3000000],[['Central Jersey'],null],[['Central Jersey'],0]])
  assert.equal(await A.seedBoxFromProfile(store(blank),r,m),'skipped');
 assert.equal(calls.length,0);
 // Read or write failures are swallowed: the profile save already succeeded.
 assert.equal(await A.seedBoxFromProfile(store(Error('read failed')),['Central Jersey'],3000000),'skipped');
 assert.equal(await A.seedBoxFromProfile(store(blank,Error('write failed')),['Central Jersey'],3000000),'skipped');
});
