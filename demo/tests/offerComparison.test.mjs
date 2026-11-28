import test from 'node:test';import assert from 'node:assert/strict';
import {archivedOfferIds,visibleOffers,comparisonRows,ownerComparisonRows} from '../lib/offerComparison.ts';
const offer=(over={},terms={})=>({id:'o',version:1,label:'Buyer',status:'Shared',current:true,updatedTermsPending:false,actions:[],receivedAt:'2026-11-20T12:00:00Z',sharedAt:'',note:'',verification:{status:'Not reviewed'},
  terms:{kind:'Letter of intent',price:1000000,cashAtClose:900000,sellerNote:100000,earnout:0,financing:'',closeDays:60,conditions:'',expiresOn:'',noteInterest:'',noteTerm:'',noteRepayment:'',noteSecurity:'',earnoutPeriod:'',earnoutConditions:'',earnoutPayment:'',financingConditions:'',financingDeadline:'',transition:'',...terms},...over});
const labels=rows=>rows.map(([l])=>l);

test('owners see plain row names; advisors keep every row and their terms',()=>{
  const owner=labels(ownerComparisonRows([offer()]));
  for(const l of ['Most it could pay, with the full earnout','Price, not counting any earnout','Cash at closing','Seller note','Earnout, the most it can pay'])assert.ok(owner.includes(l),l);
  for(const l of ['Headline maximum consideration','Fixed consideration','Maximum contingent earnout'])assert.ok(!owner.includes(l),l);
  assert.equal(comparisonRows.length,labels(comparisonRows).length);assert.ok(labels(comparisonRows).includes('Headline maximum consideration'));
});

test('a row stays when any shared offer fills it in, and goes only when none does (Codex review of #40)',()=>{
  const a=offer({id:'a'},{financing:'SBA 7(a), pre-qualified',noteInterest:'6% a year'}),b=offer({id:'b'});
  const both=labels(ownerComparisonRows([a,b]));
  assert.ok(both.includes('Financing method'),'kept: offer a states it, even though b does not');
  assert.ok(both.includes('Seller-note interest'),'kept for the same reason');
  assert.ok(!both.includes('Earnout period'),'left out: no offer states it');
  assert.ok(!both.includes('Advisor note shared with you'),'left out: no note on any offer');
  const only=labels(ownerComparisonRows([b]));assert.ok(!only.includes('Financing method'),'with only b shown, its empty row goes');
  // Rows kept for one offer still read "Not provided" for the other, so nothing is hidden for either.
  const fin=ownerComparisonRows([a,b]).find(([l])=>l==='Financing method')[1];assert.equal(fin(b),'Not provided');assert.match(fin(a),/SBA/);
});

// Codex reviews 3 and 4 of #40: only a finished sale's listing folds away, and a saved choice cannot hide a group.
test('offers fold by the listing whose sale closed, not by date',()=>{
  const closed={state:'Closed',offerId:'won',listingId:'L-old'};
  const won={id:'won',listingId:'L-old'},backup={id:'backup',listingId:'L-old'},early={id:'early',listingId:'L-new'},legacy={id:'legacy'};
  assert.deepEqual([...archivedOfferIds([won,backup,early,legacy],[])],[],'no closed sale: nothing folds');
  assert.deepEqual([...archivedOfferIds([won,backup,early,legacy],[closed])].sort(),['backup','won'],'the finished listing folds, backup offers included; the other listing stays open whenever its offer arrived');
  assert.deepEqual([...archivedOfferIds([{id:'won'},legacy],[closed])],['won'],'without a recorded listing, only the closed sale\'s own offer folds');
  assert.deepEqual([...archivedOfferIds([won],[{...closed,state:'Abandoned'}])],[],'a stopped sale folds nothing');
});
test('a saved comparison choice never hides a whole group',()=>{
  const a={id:'a'},b={id:'b'};
  assert.deepEqual(visibleOffers([a,b],null),[a,b]);
  assert.deepEqual(visibleOffers([a,b],['b']),[b]);
  assert.deepEqual(visibleOffers([a],['archived-only']),[a],'a choice naming only another group shows this group in full');
});
