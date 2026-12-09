import test from 'node:test';
import assert from 'node:assert/strict';
import * as B from '../lib/brokerage.ts';
import {matchBuyers,timelineRank,timelineLabel} from '../lib/matching.ts';

// Fictional buyers only.
const profile={name:'Alex Morgan',phone:'',type:'Owner-operator',company:'',funds:'$500K to $1M',financing:['SBA 7(a) loan'],experience:'Ten years as an HVAC service manager, EPA 608 certified.',regions:['Central Jersey'],maxPrice:3000000};
const listing={id:'l1',number:'KL-2001',status:'Live',sample:false,headline:'x',region:'Central Jersey',focus:'Residential service & replacement',askingPrice:2000000,revenue:2600000,sde:480000,established:2010,employees:10,technicians:6,agreements:500,recurringPct:50,residentialPct:90,vehicles:6,realEstate:'Leased facility',sellerFinancing:true,reason:'',summary:'',highlights:[],growth:[],confidential:{businessName:'',city:'',website:'',details:''},createdAt:'',updatedAt:''};

test('the profile keeps the timeline, and an older form leaves it alone',()=>{
  let db=B.registerBuyer(B.emptyBrokerDb(),'alex@buyer.test',{...profile,timeline:'Within 6 months'});
  assert.equal(db.buyers[0].timeline,'Within 6 months');
  db=B.registerBuyer(db,'alex@buyer.test',profile);assert.equal(db.buyers[0].timeline,'Within 6 months');
  assert.throws(()=>B.registerBuyer(db,'alex@buyer.test',{...profile,timeline:'Someday'}),/Choose when you want to buy/);
  db=B.registerBuyer(db,'sam@buyer.test',{...profile,name:'Sam Lee'});assert.equal(db.buyers[1].timeline,undefined);
});
test('among equally good fits, buyers ready soonest come first; tiers still come first',()=>{
  const mk=(email,name,o)=>({...profile,name,...o});
  let db=B.emptyBrokerDb();
  db=B.registerBuyer(db,'a@buyer.test',mk('a','Ann Looking',{timeline:'Just looking'}));
  db=B.registerBuyer(db,'b@buyer.test',mk('b','Ben Unsaid',{}));
  db=B.registerBuyer(db,'c@buyer.test',mk('c','Cal Ready',{timeline:'Ready now'}));
  db=B.registerBuyer(db,'d@buyer.test',mk('d','Dee Later',{timeline:'6 to 12 months'}));
  db=B.registerBuyer(db,'e@buyer.test',mk('e','Eve Far',{timeline:'Ready now',regions:['Long Island'],experience:'Twenty years in commercial real estate and property management.'}));
  const order=matchBuyers({buyers:db.buyers,access:[]},listing).map(m=>m.buyer.name);
  assert.deepEqual(order.slice(0,4),['Cal Ready','Dee Later','Ben Unsaid','Ann Looking']);
  assert.ok(!order.includes('Eve Far')||order.indexOf('Eve Far')>3,'a weaker fit stays below, however ready');
  assert.deepEqual(['Ready now','Within 6 months','6 to 12 months',undefined,'Just looking'].map(t=>timelineRank({timeline:t})),[0,1,2,3,4]);
  assert.equal(timelineLabel({timeline:'Ready now'}),'Ready to buy now');assert.equal(timelineLabel({}),'Timeline not given');
});
