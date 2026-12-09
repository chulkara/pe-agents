import test from 'node:test';
import assert from 'node:assert/strict';
import * as B from '../lib/brokerage.ts';
import {localBrokerStore} from '../lib/brokerStore.ts';
import {matchListing} from '../lib/listingAlerts.ts';

// Fictional buyers and company only.
function kv(){const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};}
const advisor={kind:'advisor',name:'Karan',canWrite:true};
const profile={name:'Alex Morgan',phone:'',type:'Owner-operator',company:'',funds:'$500K to $1M',financing:['SBA 7(a) loan'],experience:'Ten years running field operations for a regional mechanical contractor.',regions:['Central Jersey'],maxPrice:4000000};
const draft={headline:'Central Jersey residential HVAC service company',summary:'A residential service and replacement company with a steady base of maintenance agreements and a trained team of technicians ready for a new owner.',reason:'Owner retiring',askingPrice:1900000,revenue:2600000,sde:500000,region:'Central Jersey',highlights:['850 agreements','Four technicians','Owner stays for a transition'],growth:[],confidential:{businessName:'Maple Ridge Heating',city:'Edison',website:'',details:''}};

test('a private listing is seen only by buyers Kalling invites',async()=>{
  const k=kv(),adv=localBrokerStore(advisor,k),alex=localBrokerStore({kind:'buyer',email:'alex@buyer.test'},k),sam=localBrokerStore({kind:'buyer',email:'sam@buyer.test'},k),anon=localBrokerStore({kind:'public'},k);
  await alex.saveProfile(profile);await sam.saveProfile({...profile,name:'Sam Lee'});
  const id=await adv.saveListing(draft);await adv.setVisibility(id,'Private');await adv.setStatus(id,'Live');
  const number=(await adv.listing(id)).number;
  for(const s of [anon,alex,sam]){assert.ok(!(await s.listings()).some(l=>l.id===id),'not in the list');await assert.rejects(s.listing(number),/not available/);}
  const alexId=(await adv.buyers()).find(b=>b.email==='alex@buyer.test').id;
  await assert.rejects(alex.requestAccess({id,number,headline:draft.headline},'Alex Morgan',true,''),/not available/);
  await adv.invite(id,alexId);await adv.invite(id,alexId);
  assert.equal((await adv.invites()).length,1,'inviting twice is one invitation');
  assert.equal((await alex.listing(number)).visibility,'Private');assert.ok((await alex.listings()).some(l=>l.id===id));
  await assert.rejects(sam.listing(number),/not available/,'other buyers still cannot see it');
  await alex.requestAccess({id,number,headline:draft.headline},'Alex Morgan',true,'');
  await assert.rejects(adv.uninvite(id,alexId),/already asked for details/);
  await assert.rejects(alex.invite(id,alexId),/Only a Kalling advisor/);
});
test('visibility rules: public once published stays public, samples stay public',async()=>{
  const k=kv(),adv=localBrokerStore(advisor,k);
  const pub=await adv.saveListing(draft);await adv.setStatus(pub,'Live');
  await assert.rejects(adv.setVisibility(pub,'Private'),/already been public/);
  const sample=(await adv.listings()).find(l=>l.sample);await assert.rejects(adv.setVisibility(sample.id,'Private'),/Sample listings stay public/);
  await assert.rejects(adv.invite(pub,'x'),/Only private listings need invitations/);
  const p=await adv.saveListing({...draft,headline:'Long Island residential HVAC company'});await adv.setVisibility(p,'Private');await adv.setStatus(p,'Live');
  await adv.setVisibility(p,'Public');assert.ok((await localBrokerStore({kind:'public'},k).listings()).some(l=>l.id===p),'going public shows it');
  await assert.rejects(adv.setVisibility(p,'Private'),/already been public/);
});
test('restricted buyers cannot be invited; alerts and buy-box matches skip private listings',()=>{
  let db=B.emptyBrokerDb();db=B.registerBuyer(db,'r@buyer.test',profile);db={...db,buyers:db.buyers.map(b=>({...b,status:'Restricted'}))};
  const out=B.saveListing(db,advisor,draft);db=B.setListingVisibility(out.db,advisor,out.id,'Private');
  assert.throws(()=>B.inviteBuyer(db,advisor,out.id,db.buyers[0].id),/restricted/);
  const l={...db.listings[0],status:'Live'};
  assert.equal(matchListing({regions:[],allRegions:true,minPrice:0,maxPrice:5e6},l).match,false);
  assert.equal(matchListing({regions:[],allRegions:true,minPrice:0,maxPrice:5e6},{...l,visibility:'Public'}).match,true);
  assert.equal(B.matchesBuyBox({...db.buyers[0]},l),false);
});
