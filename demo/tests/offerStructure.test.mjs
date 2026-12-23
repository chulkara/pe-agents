import test from 'node:test';import assert from 'node:assert/strict';
import {offerStructure,saysSba} from '../lib/offerStructure.ts';
// Plain-words structure cards: the label and parts come only from the offer's stated terms,
// every amount passes through unchanged, and every risk reads like a label.
const base={kind:'Letter of intent',price:2000000,cashAtClose:2000000,sellerNote:0,earnout:0,financing:'',closeDays:60,conditions:''};

test('all cash is called all cash, one part, the stated amount',()=>{
  const s=offerStructure(base);
  assert.equal(s.label,'All cash at closing');
  assert.equal(s.parts.length,1);
  assert.equal(s.parts[0].amount,2000000);
  assert.match(s.parts[0].plain,/100% of the headline price/);
});

test('a mix is named part by part, amounts pass through',()=>{
  const s=offerStructure({...base,cashAtClose:1400000,sellerNote:400000,earnout:200000});
  assert.equal(s.label,'Cash, a seller note plus an earnout');
  assert.deepEqual(s.parts.map(p=>p.name),['Cash on closing day','A seller note','An earnout, only if earned']);
  assert.deepEqual(s.parts.map(p=>p.amount),[1400000,400000,200000]);
  assert.match(s.parts[0].plain,/^70% of the headline price/);
  assert.match(s.parts[1].risk,/payments can come late or stop/);
  assert.match(s.parts[2].risk,/Count on the fixed parts/);
});

test('SBA is read from the buyer’s own words, anywhere they stated financing',()=>{
  for(const t of [{...base,financing:'SBA 7(a) loan'},{...base,financingConditions:'Subject to sba approval'},{...base,conditions:'Closing subject to SBA loan approval.'}]){
    assert.equal(saysSba(t),true);
    const s=offerStructure(t);
    assert.equal(s.label,'All cash at closing, SBA-financed');
    const loan=s.parts.find(p=>p.name==='An SBA loan pays part of it');
    assert.ok(loan&&!('amount' in loan&&loan.amount!==undefined),'the loan part states no figure of its own');
    assert.match(loan.risk,/delayed or fall through/);
  }
  assert.equal(saysSba({...base,financing:'Asbal Partners fund'}),false,'only the word SBA counts, not letters inside a name');
});

test('other stated financing gets the to-be-arranged part, not the SBA one',()=>{
  const s=offerStructure({...base,financing:'Conventional bank loan'});
  assert.equal(s.label,'All cash at closing, financing to be arranged');
  assert.ok(s.parts.some(p=>p.name==='A loan still to be arranged'));
});

test('a stated transition becomes the stay-on part; silence adds nothing',()=>{
  const s=offerStructure({...base,transition:'Owner consults 20 hours a week for 6 months.'});
  const stay=s.parts.find(p=>p.name==='You stay involved for a time');
  assert.ok(stay);assert.match(stay.risk,/in writing before you sign/);
  assert.equal(offerStructure(base).parts.some(p=>p.name==='You stay involved for a time'),false);
  assert.equal(offerStructure({...base,transition:'   '}).parts.some(p=>p.name==='You stay involved for a time'),false,'blank words are not a stated term');
});

test('no card text uses jargon or double dashes',()=>{
  const s=offerStructure({...base,cashAtClose:1000000,sellerNote:600000,earnout:400000,financing:'SBA loan',transition:'3 months'});
  const text=s.label+' '+s.parts.map(p=>p.name+' '+p.plain+' '+p.risk).join(' ');
  assert.doesNotMatch(text,/--/);
  assert.doesNotMatch(text,/\bEBITDA\b|\bconsideration\b|\bcontingent\b/i);
});

test('the builder’s own all-cash offer never reads as financing to arrange',async()=>{
  const {structuresFor}=await import('../lib/offerBuilder.ts');
  const all=structuresFor({askingPrice:2000000,sde:450000,sellerFinancing:true},{}).find(x=>x.key==='all-cash');
  assert.ok(all,'the builder offers an all-cash structure');
  const s=offerStructure(all.terms);
  assert.equal(s.label,'All cash at closing');
  assert.equal(s.parts.some(p=>p.name==='A loan still to be arranged'),false,'own funds are not outstanding financing');
  // Words that deny financing are read as such; a separately stated condition still counts.
  assert.equal(offerStructure({...all.terms,financing:'Cash purchase from own funds, no lender'}).parts.some(p=>p.name==='A loan still to be arranged'),false);
  assert.equal(offerStructure({...all.terms,financingConditions:'Subject to investor committee approval'}).parts.some(p=>p.name==='A loan still to be arranged'),true,'a stated condition outweighs the all-cash words');
});

test('transition words that say the owner is not needed are not a stay-on ask',()=>{
  for(const words of ['No owner involvement required after closing.','None','Buyer expects no transition help.','Not required.']){
    assert.equal(offerStructure({...base,transition:words}).parts.some(p=>p.name==='You stay involved for a time'),false,words);
  }
  assert.equal(offerStructure({...base,transition:'Owner stays 3 months for handover.'}).parts.some(p=>p.name==='You stay involved for a time'),true);
});

test('all-cash wording with a stated loan keeps the loan part',()=>{
  const s=offerStructure({...base,financing:'All cash at closing, funded by a conventional bank loan'});
  assert.equal(s.parts.some(p=>p.name==='A loan still to be arranged'),true,'stated bank funding outweighs the all-cash words');
  assert.equal(offerStructure({...base,financing:'All cash; no financing condition'}).parts.some(p=>p.name==='A loan still to be arranged'),false);
  assert.equal(offerStructure({...base,financing:'Own funds, no lender involved'}).parts.some(p=>p.name==='A loan still to be arranged'),false);
});

test('a denial that names SBA is not SBA financing',()=>{
  const t={...base,financing:'Own funds; no SBA loan or other borrowing required'};
  assert.equal(saysSba(t),false);
  const s=offerStructure(t);
  assert.equal(s.label,'All cash at closing');
  assert.equal(s.parts.length,1,'no loan part and no SBA part');
});

test('a loan stated only under diligence conditions still warns; the company’s own debts do not',()=>{
  const s=offerStructure({...base,conditions:'Subject to conventional bank loan approval.'});
  assert.equal(s.parts.some(p=>p.name==='A loan still to be arranged'),true,'financing stated in conditions counts');
  const own=offerStructure({...base,conditions:'Payoff of the company’s truck loans at closing.'});
  assert.equal(own.parts.some(p=>p.name==='A loan still to be arranged'),false,'the business’s own debts are not buyer financing');
});

test('a negation cuts only its own words, not the rest of the sentence',()=>{
  const s=offerStructure({...base,conditions:'Subject to bank loan approval, no seller note required.'});
  assert.equal(s.parts.some(p=>p.name==='A loan still to be arranged'),true,'the loan approval survives an unrelated denial');
  const t={...base,financing:'SBA 7(a) loan with no seller note'};
  assert.equal(saysSba(t),true,'the SBA loan survives an unrelated denial');
  assert.equal(offerStructure(t).parts.some(p=>p.name==='An SBA loan pays part of it'),true);
  assert.equal(saysSba({...base,financing:'Without an SBA loan; buyer funds from savings'}),false,'a denial before the words still denies them');
});

test('an obligation before a later no-involvement clause keeps the stay-on part',()=>{
  assert.equal(offerStructure({...base,transition:'Owner provides three months of training; no involvement required thereafter.'}).parts.some(p=>p.name==='You stay involved for a time'),true);
  assert.equal(offerStructure({...base,transition:'Flexible, to be agreed'}).parts.some(p=>p.name==='You stay involved for a time'),false,'words that assert no time ask for none');
});
