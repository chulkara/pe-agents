import test from 'node:test';import assert from 'node:assert/strict';
import {importRecords,emptySourcing,draftLetter,OPT_OUT} from '../lib/sourcing.ts';
import {sampleSourcing,sampleSources} from '../lib/sourcingSample.ts';
import {parseFilingList,parseCityLicenses,combineAnchors,readWebsite,linkSources,businessCase,nameKey,emptySources,founding,usState,zipState} from '../lib/prospectSources.ts';
import {rankWithSignals,sizeBand,sizeRange,buyerInterest,revenuePerTechnician} from '../lib/prospects.ts';
import {ownerBrief,letterDetails} from '../lib/ownerBrief.ts';

const today='2026-12-16',at=new Date(today+'T12:00:00Z');
const state=()=>{const {records,sources}=sampleSourcing(at);return {...importRecords(emptySourcing(),records,'Fictional sample lists'),sources};};
const find=(xs,re)=>xs.find(p=>re.test(p.business+' '+p.record.name));

test('state filings: New Jersey and New York shapes, with the columns that matter required',()=>{
  const x=sampleSources(at);
  const nj=parseFilingList(x.njFilingFile,'NJ','NJ file').filings,ny=parseFilingList(x.nyFilingFile,'NY','NY file').filings;
  assert.equal(nj.length,10);assert.equal(ny.length,9);
  const h=ny.find(f=>f.entityId==='1290001');
  assert.deepEqual([h.name,h.principal,h.city,h.county,h.zip,h.state],['Harborview Heating & Cooling Corp','Nadia Kowalczyk','Brooklyn','Kings','11214','NY']);
  assert.match(nj.find(f=>/Comfort Systems/.test(f.name)).status,/Revoked/);
  assert.throws(()=>parseFilingList('Name,Status\nA,Active','NJ','x'),/entity ID/);
  assert.throws(()=>parseFilingList('DOS ID,Current Entity Name\n1,A','NY','x'),/formed/);
  assert.equal(businessCase('MASSAPEQUA MECHANICAL LLC'),'Massapequa Mechanical LLC');assert.equal(businessCase('Already Fine Inc'),'Already Fine Inc');
  assert.equal(nameKey('Bayside Comfort Systems, Inc.'),nameKey('BAYSIDE COMFORT SYSTEMS INC'));
});

test('New York City licenses: only home improvement contractors with a heating or cooling name',()=>{
  const x=sampleSources(at),{records,skipped}=parseCityLicenses(x.cityLicenseFile,'NYC file');
  assert.deepEqual(records.map(r=>r.business),['Atlantic Fictional Heating & Cooling Inc','Bayside Comfort Systems Inc']);
  assert.equal(skipped,2,'the kitchen remodeler and the deli are left out');
  assert.equal(records[0].county,'Kings');assert.equal(records[0].kind,'NYC home improvement license');
  assert.throws(()=>parseCityLicenses('License Number,Business Name\n1,A','x'),/business category/);
});

test('one owner per business: a New York filing already on the city list is not added twice; non-HVAC filings are not owners',()=>{
  const {records}=sampleSourcing(at);
  assert.equal(records.filter(r=>/Bayside/.test(r.business||'')).length,1);
  assert.ok(!records.some(r=>/Bakery|Legal/.test(r.business||'')));
  assert.equal(records.filter(r=>r.kind==='NY business filing').length,6);
  assert.equal(combineAnchors([],[],[]).length,0);
});

test('websites: every fact keeps the exact sentence and page it came from',()=>{
  const x=sampleSources(at);
  for(const w of x.websites)for(const f of readWebsite(w)){
    const page=w.pages.find(p=>p.url===f.url);assert.ok(page,'fact points at a page of this site');
    assert.ok(page.text.replace(/\s+/g,' ').includes(f.quote),`quote is word for word: ${f.quote}`);
  }
  const ostrowski=readWebsite(x.websites[0]),k=key=>ostrowski.filter(f=>f.key===key).map(f=>f.value);
  assert.deepEqual(k('technicians'),['8 technicians']);assert.deepEqual(k('founded'),['1986']);assert.deepEqual(k('copyright'),['2018']);
  assert.deepEqual(k('area'),['Mercer and Middlesex Counties']);
  assert.deepEqual(k('service'),['Installation and replacement','Repair','Boilers and hydronic heat','Maintenance plans']);
  assert.equal(readWebsite(x.websites[1]).filter(f=>f.key==='successor').length,1,'"our son ... now oversees" is a successor');
  assert.deepEqual(readWebsite(x.websites[4]).filter(f=>['trucks','hiring','copyright'].includes(f.key)).map(f=>f.value),['6 service vehicles','Hiring','2021']);
  const latest=readWebsite({site:'https://a.example/',businessName:'A',pages:[{url:'https://a.example/',title:'',retrievedAt:today,text:'© 2015 A. More text here. Copyright 2019 A Heating.'}]}).filter(f=>f.key==='copyright');
  assert.deepEqual(latest.map(f=>f.value),['2019'],'the latest copyright year counts');
});

test('matching: same address first, then the owner named in the filing; two candidates means none',()=>{
  const s=state(),rec=re=>s.records.find(r=>re.test(r.name));
  const byAddr=s.records.filter(r=>linkSources(r,s.sources).filing?.basis==='Same address and owner');
  assert.ok(byAddr.some(r=>/Vandermeer/.test(r.name)),'the same address and the owner named in the filing');
  const lindqvist=s.records.filter(r=>/Lindqvist/.test(r.name)).map(r=>linkSources(r,s.sources)).find(l=>l.notes.length);
  assert.equal(lindqvist.filing,undefined,'a shared address alone never links another business');
  assert.match(lindqvist.notes.join(' '),/A state filing for Rasmussen Mechanical LLC is at the same address but names a different owner/);
  const amb=linkSources(rec(/Zielinski/),s.sources);
  assert.equal(amb.filing,undefined);assert.match(amb.notes[0],/2 state filings could belong to this owner/);
  const tolliver=s.records.filter(r=>/Tolliver/.test(r.name)).map(r=>linkSources(r,s.sources)).find(l=>l.website);
  assert.equal(tolliver.website.basis,'Address on the website');
  assert.deepEqual(linkSources(s.records[0],emptySources()),{filing:undefined,website:undefined,reviews:undefined,notes:[]});
});

test('size: technicians or trucks times a named, sourced input; outside $1M to $5M is hidden unless asked',()=>{
  const f=n=>({key:'technicians',value:n+' technicians',num:n,quote:'q',url:'https://a.example/',retrievedAt:today});
  const b=sizeBand([f(8)]);assert.deepEqual([b.low,b.high,b.unit],[8*revenuePerTechnician.low,8*revenuePerTechnician.high,'technicians']);
  assert.match(revenuePerTechnician.source.url,/^https:\/\//);
  assert.equal(sizeRange(sizeBand([f(3)])),'Likely under $1M');assert.equal(sizeRange(sizeBand([f(40)])),'Likely over $5M');
  assert.equal(sizeRange(sizeBand([f(30)])),'In range','a band that overlaps the range counts');assert.equal(sizeRange(null),'Size unknown');
  const truck=sizeBand([{key:'trucks',value:'6 service vehicles',num:6,quote:'q',url:'https://a.example/',retrievedAt:today}]);
  assert.deepEqual([truck.low,truck.high],[1740000,1860000]);
  const s=state(),{prospects,hiddenBySize}=rankWithSignals(s,today),all=rankWithSignals(s,today,{size:'all'}).prospects;
  assert.equal(hiddenBySize,2);assert.equal(all.length,prospects.length+2);
  assert.ok(!prospects.some(p=>/Mechanical Services|Rasmussen Heating|Szabo Heating/.test(p.business)&&p.range!=='In range'&&p.range!=='Size unknown'));
  // Up to $8M when an owner wants Kalling to run the sale (Karan, Dec 16): shown on request, never first.
  assert.equal(sizeRange(sizeBand([f(60)])),'Likely over $8M');
  const stretch=rankWithSignals(s,today,{size:'stretch'});
  assert.equal(stretch.hiddenBySize,1);
  const big=stretch.prospects.filter(p=>p.range==='Likely over $5M');
  assert.ok(big.length>=1);for(const p of big)assert.equal(p.tier,'Later');
});

test('ranking: every signal is sourced; a revoked filing means check first; a family successor costs points',()=>{
  const {prospects}=rankWithSignals(state(),today);
  for(const p of prospects)for(const x of p.signals){assert.ok(x.source.kind&&x.source.ref,`${x.key} has a source`);if(x.source.kind==='Company website'&&x.key!=='nosuccessor'&&x.key!=='nosite')assert.ok(x.source.quote,`${x.key} keeps its words`);}
  const top=prospects[0];assert.equal(top.tier,'Contact first');assert.equal(top.business,'Ostrowski Heating & Cooling LLC');
  const revoked=find(prospects,/Comfort Systems Inc Gloria/);assert.equal(revoked.tier,'Check first');
  assert.ok(prospects.findIndex(p=>p.tier==='Check first')<prospects.findIndex(p=>p.tier==='Worth a letter'),'checks come right after first letters');
  for(const re of [/Whitcombe & Sons/,/Delgado & Sons/]){const p=find(prospects,re);assert.ok(p.signals.some(x=>x.key==='successor'&&x.points===-20),re+' has a successor');}
  const bayside=find(prospects,/Bayside/);assert.equal(bayside.record.name,'Peter Lindgren');assert.equal(bayside.ownerFromFiling,true);
  assert.ok(prospects.some(p=>p.region==='New York City')&&prospects.some(p=>p.region==='Long Island'),'New York owners get New York regions');
  assert.ok(rankWithSignals(state(),today,{region:'Long Island'}).prospects.every(p=>p.region==='Long Island'));
});

test('the brief: facts, size and buyer counts all cite numbered sources, and quotes are word for word',()=>{
  const s=state(),{prospects}=rankWithSignals(s,today);
  const buyers=[
    {id:'b1',type:'Owner-operator',regions:['Central Jersey'],status:'Verified',timeline:'Ready now'},
    {id:'b2',type:'Search fund',regions:['Central Jersey','North Jersey'],status:'Registered',timeline:'6 to 12 months'},
    {id:'b3',type:'Strategic HVAC operator',regions:['Long Island'],status:'Verified',timeline:'Within 6 months'},
    {id:'b4',type:'Owner-operator',regions:['Central Jersey'],status:'Restricted',timeline:'Ready now'},
  ];
  assert.deepEqual(buyerInterest(buyers,'Central Jersey'),{region:'Central Jersey',total:2,byType:{'Owner-operator':1,'Search fund':1},soon:1,verified:1});
  const texts=s.sources.websites.flatMap(w=>w.pages.map(p=>p.text.replace(/\s+/g,' '))).concat(s.sources.reviews.flatMap(r=>r.excerpts.map(e=>e.text)));
  for(const p of prospects){
    const b=ownerBrief(p,buyers,today),n=b.sources.length;
    for(const c of [...b.whyNow,...b.watch,...b.facts,...b.services,b.size,b.buyers])for(const i of c.src)assert.ok(i>=1&&i<=n,`${c.text||c.label} cites a real source`);
    for(const src of b.sources)if(src.quote)assert.ok(texts.some(t=>t.includes(src.quote)),'quote found: '+src.quote);
    assert.ok(b.questions.length>=2&&b.questions.length<=5);
    assert.doesNotMatch(JSON.stringify(b),/--/);
  }
  const top=ownerBrief(prospects[0],buyers,today);
  assert.match(top.size.text,/^About \$1\.2M to \$2M in revenue: 8 technicians on the website at \$150K to \$250K each/);
  assert.equal(top.buyers.text,'2 registered buyers look in Central Jersey: 1 owner-operator and 1 search fund. 1 plans to buy within 6 months; 1 verified.');
  assert.ok(top.watch.some(w=>/Customers name Maria in 4 of the last 5 reviews/.test(w.text)));
  assert.ok(top.matching.includes('State filing matched by: same address and owner.'));
  const unknown=ownerBrief(prospects.find(p=>!p.size),[],today);
  assert.match(unknown.size.text,/Not enough public information/);assert.ok(unknown.questions.some(q=>/technicians and trucks/.test(q)));
});

test('letters say only neutral public facts: the business, its years, the town; never what flagged the owner',()=>{
  const {prospects}=rankWithSignals(state(),today),from={name:'Karan',firm:'Kalling',email:'karan@kalling.test'};
  for(const p of prospects){
    const d=letterDetails(p),l=draftLetter(p,from,d);
    assert.ok(l.includes(OPT_OUT));assert.doesNotMatch(d.business?l.split(d.business).join('BUSINESS'):l,/--|review|website|successor|\bsons?\b|revoked|retire|\bage\b|\bold\b|technician|revenue/i);
  }
  const top=prospects[0],l=draftLetter(top,from,letterDetails(top));
  assert.match(l,/^Dear Maria Ostrowski,/);
  assert.match(l,/You've held your master HVACR license since 1987, and Ostrowski Heating & Cooling LLC has been in business since 1986\./);
  assert.doesNotMatch(l,/has served/,'a town and a year from different records are never joined');
  assert.ok(letterDetails(top).mentions.every(m=>/\(.+\)$/.test(m)),'every mention names its source');
  const mass=find(prospects,/Massapequa/),ml=draftLetter(mass,from,letterDetails(mass));
  assert.match(ml,/^Dear owner of Massapequa Mechanical LLC,/);assert.match(ml,/Massapequa Mechanical LLC has been in business since 1979\./,'the website says "in business since"');
  const tarry=find(prospects,/Tarrytown/),tl=draftLetter(tarry,from,letterDetails(tarry));
  assert.match(tl,/Tarrytown Boiler & Furnace Co has been registered in New York since 1984\./,'with no website, only what the filing says');
  const atl=find(prospects,/Atlantic Fictional/);assert.match(draftLetter(atl,from,letterDetails(atl)),/has been licensed in New York City since 1997\./);
});

test('review of #108: no link on an address alone or inside a longer house number; whole counts; quotes as written',()=>{
  const r={licenseNo:'L1',name:'Fictional Owner',address:'12 Fictional Road',city:'Edison',state:'NJ',zip:'08817',county:'Middlesex',firstLicensed:'1990-01-01',expires:'2027-12-31',status:'Active'};
  const filing=(over)=>({entityId:'E1',name:'Other Fictional Co LLC',type:'',formed:'1990-01-01',status:'Active',state:'NJ',addressState:'NJ',agent:'Someone Else',principal:'',address:'12 Fictional Rd',city:'Edison',zip:'08817',county:'',lastReport:'',source:'x',...over});
  const page=(text)=>({site:'https://f.example/',businessName:'Fictional Heating LLC',pages:[{url:'https://f.example/',title:'',retrievedAt:'2026-12-01',text}]});
  const src=(over)=>({filings:[],websites:[],reviews:[],labels:[],...over});
  const shared=linkSources(r,src({filings:[filing({})]}));
  assert.equal(shared.filing,undefined);assert.match(shared.notes[0],/names a different owner/);
  assert.equal(linkSources(r,src({filings:[filing({agent:'Fictional Owner'})]})).filing.basis,'Same address and owner');
  assert.equal(linkSources(r,src({websites:[page('Visit us at 112 Fictional Road, Edison, NJ 08817.')]})).website,undefined,'"12" is not part of "112"');
  const stranger=linkSources(r,src({websites:[page('Visit us at 12 Fictional Rd., Edison, NJ 08817.')]}));
  assert.equal(stranger.website,undefined,'an address alone, under another name, is not this owner');assert.match(stranger.notes[0],/at the same address but names a different business/);
  assert.equal(linkSources(r,src({websites:[page('Fictional Owner owns and runs the shop. Visit us at 12 Fictional Rd., Edison, NJ 08817.')]})).website.basis,'Address on the website');
  const named=linkSources({...r,business:'Fictional Heating LLC'},src({websites:[page('Fictional Heating LLC serves Ohio.')]}));
  assert.equal(named.website,undefined,'the same name in another town is not this business');assert.match(named.notes[0],/does not give an address in Edison, NJ or 08817/);
  assert.equal(linkSources({...r,business:'Fictional Heating LLC'},src({websites:[page('Fictional Heating LLC is located in Edison NJ.')],reviews:[{businessName:'Fictional Heating LLC',zip:'08817',listing:'Maps',url:'https://maps.example/x',retrievedAt:'2026-12-01',count:3,rating:5,lastReview:'2026-11-01',excerpts:[]}]})).reviews.basis,'Same business name and town');
  const facts=readWebsite(page('We have 1,003 technicians.\nOur fleet\nof 12 vans covers Edison.'));
  assert.deepEqual(facts.filter(f=>f.key!=='service').map(f=>[f.key,f.num]),[['technicians',1003],['trucks',12]]);
  assert.equal(sizeRange(sizeBand(facts)),'Likely over $8M','1,003 technicians is large, not small');
  for(const f of facts)assert.ok(page('We have 1,003 technicians.\nOur fleet\nof 12 vans covers Edison.').pages[0].text.includes(f.quote),'the quote is the page\'s own text, line break included');
  assert.equal(readWebsite(page('Our 2.5 technicians.')).filter(f=>f.key==='technicians').length,0,'a decimal is not a count');
});

test('re-review of #108: a website needs the business named and a location of its own; start years only for the business',()=>{
  const r={licenseNo:'L2',name:'Fictional Owner',business:'Fictional Heating LLC',address:'12 Fictional Road',city:'Edison',state:'NJ',zip:'08817',county:'Middlesex',firstLicensed:'1990-01-01',expires:'2027-12-31',status:'Active'};
  const site=(name,text)=>({site:name.toLowerCase().replace(/\W+/g,'-')+'.example',businessName:name,pages:[{url:'https://x.example/',title:'',retrievedAt:'2026-12-01',text}]});
  const electric=site('Fictional Electric Co','Fictional Electric Co, 12 Fictional Rd, Edison, NJ 08817.');
  const review={businessName:'Fictional Electric Co',zip:'08817',listing:'Maps',url:'https://maps.example/e',retrievedAt:'2026-12-01',count:9,rating:4,lastReview:'2026-11-01',excerpts:[]};
  const l=linkSources(r,{filings:[],websites:[electric],reviews:[review],labels:[]});
  assert.equal(l.website,undefined,'a different company at the same address is not linked');assert.equal(l.reviews,undefined,'nor are its reviews');
  const away=site('Fictional Heating LLC','Fictional Heating LLC, 4 Fictional Ave, Albany, NY 12207. Serving Edison and all of New Jersey.');
  assert.equal(linkSources(r,{filings:[],websites:[away],reviews:[],labels:[]}).website,undefined,'a town in a service list is not where the business is');
  const home=site('Fictional Heating LLC','Fictional Heating LLC is based in Edison, NJ.');
  assert.equal(linkSources(r,{filings:[],websites:[home],reviews:[],labels:[]}).website.basis,'Same business name and town');
  for(const [text,year] of [['We have offered payment plans since 2020.',''],['NATE certified since 2015.',''],['Since 2020, we have offered financing.',''],
    ['In business since 1979.','1979'],['Family owned and operated since 1986.','1986'],['Established in 1991, we employ 20.','1991'],['Since 1995, Fictional Air has served homes.','1995'],['Your neighborhood heating company since 1988.','1988']])
    assert.equal(founding(text),year,text);
  const facts=readWebsite(site('Fictional Heating LLC','We have offered payment plans since 2020. Edison, NJ.'));
  assert.equal(facts.find(f=>f.key==='founded'),undefined);
});

test('review of #108: New York addresses come from one complete group per row, with that group\'s state',()=>{
  const t=['DOS ID\tCurrent Entity Name\tInitial DOS Filing Date\tLocation Address 1\tLocation City\tLocation State\tLocation Zip\tDOS Process Address 1\tDOS Process City\tDOS Process State\tDOS Process Zip',
    '1\tA HEATING CORP\t01/01/1990\t\t\t\t\t5 MAIN ST\tEDISON\tNJ\t08817',
    '2\tB COOLING INC\t01/01/1991\t7 SHORE RD\tRYE\tNY\t10580\t1 LAW PLAZA\tALBANY\tNY\t12207'].join('\n');
  const [a,b]=parseFilingList(t,'NY','x').filings;
  assert.deepEqual([a.address,a.city,a.zip,a.addressState,a.state],['5 Main St','Edison','08817','NJ','NY'],'blank location falls back to the whole DOS Process address');
  assert.deepEqual([b.address,b.city,b.zip],['7 Shore Rd','Rye','10580'],'the location wins when present');
  const [p]=combineAnchors([],[],parseFilingList(t,'NY','x').filings);assert.equal(p.state,'NJ','a New York filing located in New Jersey is a New Jersey owner');
});
test('re-review of #108: a complete address beats a partial one; a state is kept as written, or left unknown',()=>{
  const t=['DOS ID\tCurrent Entity Name\tInitial DOS Filing Date\tLocation Address 1\tLocation City\tLocation State\tLocation Zip\tDOS Process Address 1\tDOS Process City\tDOS Process State\tDOS Process Zip',
    '1\tA HEATING CORP\t01/01/1990\t9 PARTIAL ST\t\t\t\t5 MAIN ST\tEDISON\tNJ\t08817',
    '2\tB COOLING INC\t01/01/1991\t7 HARBOR ST\tBOSTON\tMA\t02110\t\t\t\t',
    '3\tC AIR INC\t01/01/1992\t8 ODD ST\tSOMEWHERE\tZZ\t99999\t\t\t\t'].join('\n');
  const [a,b,c]=parseFilingList(t,'NY','x').filings;
  assert.deepEqual([a.address,a.city,a.addressState],['5 Main St','Edison','NJ'],'the complete DOS Process address wins over a street with no town');
  assert.deepEqual([b.city,b.addressState],['Boston','MA'],'Boston stays in Massachusetts');
  assert.equal(c.addressState,'','an unreadable state stays unknown');
  assert.deepEqual([usState('Massachusetts'),usState('ma'),usState('Nowhere')],['MA','MA','']);
  const [owner]=combineAnchors([],[],[b]);assert.equal(owner.state,'MA','the owner keeps the filing address state');
});


test('re-review of #114: an owner likely over $5M stays a later letter, even with a filing to check',()=>{
  const rec=(no,name,business,address)=>({licenseNo:no,name,business,address,city:'Edison',state:'NJ',zip:'08817',county:'Middlesex',firstLicensed:'1985-01-01',expires:'2027-12-31',status:'Active'});
  const big=rec('19HC990001','Fictional Bigowner','Fictional Big Heating LLC','1 Example Road'),small=rec('19HC990002','Fictional Smallowner','','2 Example Road');
  const filing={entityId:'E9',name:'Fictional Big Heating LLC',type:'',formed:'1985-01-01',status:'Revoked',state:'NJ',addressState:'NJ',agent:'Fictional Bigowner',principal:'',address:'1 Example Rd',city:'Edison',zip:'08817',county:'',lastReport:'',source:'x'};
  const site={site:'big.example',businessName:'Fictional Big Heating LLC',pages:[{url:'https://big.example/',title:'',retrievedAt:'2026-12-01',text:'Visit Fictional Big Heating LLC at 1 Example Road, Edison, NJ 08817. Our 40 technicians serve the county.'}]};
  const s={...importRecords(emptySourcing(),[big,small],'x'),sources:{filings:[filing],websites:[site],reviews:[],labels:[]}};
  const {prospects}=rankWithSignals(s,today,{size:'stretch'});
  const b=prospects.find(p=>p.record.licenseNo===big.licenseNo),i=prospects.findIndex(p=>p.record.licenseNo===big.licenseNo),j=prospects.findIndex(p=>p.record.licenseNo===small.licenseNo);
  assert.equal(b.range,'Likely over $5M');assert.equal(b.tier,'Later');
  assert.ok(b.signals.some(x=>x.tone==='check'),'the filing check still shows');
  assert.ok(j<i,'the in-range owner comes first');
});

test('third re-review of #108: a site\'s own place and an owner statement; ZIP settles a blank state; a start year is the business\'s own',()=>{
  const r={licenseNo:'L3',name:'Fictional Owner',business:'Fictional Heating LLC',address:'12 Example Road',city:'Edison',state:'NJ',zip:'08817',county:'Middlesex',firstLicensed:'1990-01-01',expires:'2027-12-31',status:'Active'};
  const site=(name,text)=>({site:'x.example',businessName:name,pages:[{url:'https://x.example/',title:'',retrievedAt:'2026-12-01',text}]});
  const src=w=>({filings:[],websites:[w],reviews:[],labels:[]});
  const trenton=site('Fictional Heating LLC','Our office is at 4 Example Ave, Trenton, NJ 08608. We serve Edison, NJ 08817 and nearby towns.');
  assert.equal(linkSources(r,src(trenton)).website,undefined,'a town it serves is not where it is');
  const electric=site('Fictional Electric Co','Visit us at 12 Example Rd, Edison, NJ 08817. We work with Fictional Owner at Fictional Heating.');
  assert.equal(linkSources({...r,business:''},src(electric)).website,undefined,'a mention is not ownership');
  const owned=site('Fictional Electric Co','Fictional Owner owns and runs the company. Visit us at 12 Example Rd, Edison, NJ 08817.');
  assert.equal(linkSources({...r,business:''},src(owned)).website.basis,'Address on the website');
  const t=['DOS ID\tCurrent Entity Name\tInitial DOS Filing Date\tLocation Address 1\tLocation City\tLocation State\tLocation Zip\tDOS Process Address 1\tDOS Process City\tDOS Process State\tDOS Process Zip',
    '1\tA HEATING CORP\t01/01/1990\t12 EXAMPLE ROAD\tBOSTON\t\t02108\t1 LAW PLAZA\tALBANY\tNY\t12207',
    '2\tB HEATING CORP\t01/01/1990\t12 EXAMPLE ROAD\tSOMEWHERE\t\t99999\t1 LAW PLAZA\tALBANY\tNY\t12207'].join('\n');
  const [a,b]=parseFilingList(t,'NY','x').filings;
  assert.deepEqual([a.city,a.addressState],['Boston','MA'],'the ZIP says Massachusetts, never the filing\'s New York');
  assert.deepEqual([b.city,b.addressState],['Albany','NY'],'an address with no state to be had gives way to the complete one');
  assert.equal(founding('Our supplier was founded in 1948.'),'');assert.equal(founding('We were founded in 2004.'),'2004');
  const facts=readWebsite(site('Fictional Heating LLC','Our supplier was founded in 1948. We were founded in 2004. Visit us at 12 Example Rd, Edison, NJ 08817.'));
  assert.deepEqual(facts.filter(f=>f.key==='founded').map(f=>f.value),['2004']);
});

test('third review of #114: within one tier, an owner in range comes before a larger one with a higher score',()=>{
  const rec=(no,name,business,address,first)=>({licenseNo:no,name,business,address,city:'Edison',state:'NJ',zip:'08817',county:'Middlesex',firstLicensed:first,expires:'2027-12-31',status:'Active'});
  const big=rec('19HC990011','Fictional Bigowner','Fictional Big Air LLC','1 Example Road','1980-01-01'),small=rec('19HC990012','Fictional Smallowner','Fictional Small Air LLC','2 Example Road','2018-01-01');
  const site=(name,addr,n)=>({site:name.toLowerCase().replace(/\W+/g,'')+'.example',businessName:name,pages:[{url:'https://x.example/',title:'',retrievedAt:'2026-12-01',text:`Visit ${name} at ${addr}, Edison, NJ 08817. Our ${n} technicians serve the county.`}]});
  const s={...importRecords(emptySourcing(),[big,small],'x'),sources:{filings:[],websites:[site('Fictional Big Air LLC','1 Example Road',40),site('Fictional Small Air LLC','2 Example Road',20)],reviews:[],labels:[]}};
  const {prospects}=rankWithSignals(s,today,{size:'stretch'});
  const b=prospects.find(p=>p.record.licenseNo===big.licenseNo),sm=prospects.find(p=>p.record.licenseNo===small.licenseNo);
  assert.equal(b.range,'Likely over $5M');assert.equal(sm.range,'In range');
  assert.equal(b.tier,sm.tier,'both are later letters');assert.ok(b.score>sm.score,'the larger owner scores higher, so only size can put it second');
  assert.ok(prospects.indexOf(sm)<prospects.indexOf(b),'the in-range owner comes first');
});

test('fourth review of #108: clause by clause for place and ownership; Fishers Island stays New York; another named business\'s year is skipped',()=>{
  const r={licenseNo:'L4',name:'Fictional Owner',business:'Fictional Heating LLC',address:'12 Example Road',city:'Edison',state:'NJ',zip:'08817',county:'Middlesex',firstLicensed:'1990-01-01',expires:'2027-12-31',status:'Active'};
  const site=(name,text)=>({site:'x.example',businessName:name,pages:[{url:'https://x.example/',title:'',retrievedAt:'2026-12-01',text}]});
  const src=w=>({filings:[],websites:[w],reviews:[],labels:[]});
  assert.equal(linkSources(r,src(site('Fictional Heating LLC','Our office is in Trenton, NJ 08608, and we serve Edison, NJ 08817.'))).website,undefined);
  const next=site('Fictional Electric Co','Visit us at 12 Example Rd, Edison, NJ 08817. Fictional Owner founded Fictional Heating next door.');
  assert.equal(linkSources({...r,business:''},src(next)).website,undefined,'founding another business is not owning this one');
  for(const t of ['Fictional Owner founded the company in 1990.','Fictional Owner, owner and president.','Fictional Owner owns Fictional Electric Co.'])
    assert.equal(linkSources({...r,business:''},src(site('Fictional Electric Co','Visit us at 12 Example Rd, Edison, NJ 08817. '+t))).website?.basis,'Address on the website',t);
  assert.deepEqual([zipState('06390'),zipState('06101'),zipState('00501')],['NY','CT','NY']);
  const t=['DOS ID\tCurrent Entity Name\tInitial DOS Filing Date\tLocation Address 1\tLocation City\tLocation State\tLocation Zip','1\tA HEATING CORP\t01/01/1990\t12 EXAMPLE ROAD\tFISHERS ISLAND\t\t06390'].join('\n');
  assert.equal(parseFilingList(t,'NY','x').filings[0].addressState,'NY');
  assert.equal(founding('Fictional Electric was founded in 1948.','Fictional Heating LLC'),'');
  assert.equal(founding('Fictional Heating was founded in 1977.','Fictional Heating LLC'),'1977');
  const facts=readWebsite(site('Fictional Heating LLC','Fictional Electric was founded in 1948. We were founded in 2004.'));
  assert.deepEqual(facts.filter(f=>f.key==='founded').map(f=>f.value),['2004']);
});

test('fifth review of #108: owning the property is not owning the business; a division\'s year is not the company\'s',()=>{
  const r={licenseNo:'L5',name:'Fictional Owner',business:'',address:'12 Example Road',city:'Edison',state:'NJ',zip:'08817',county:'Middlesex',firstLicensed:'1990-01-01',expires:'2027-12-31',status:'Active'};
  const site=(name,text)=>({site:'x.example',businessName:name,pages:[{url:'https://x.example/',title:'',retrievedAt:'2026-12-01',text}]});
  const src=w=>({filings:[],websites:[w],reviews:[],labels:[]});
  for(const t of ['Fictional Owner owns the property.','Fictional Owner, owner of the building.','Fictional Owner started out in 1990.','Fictional Owner founded our installation division.'])
    assert.equal(linkSources(r,src(site('Fictional Electric Co','Visit us at 12 Example Rd, Edison, NJ 08817. '+t))).website,undefined,t);
  for(const t of ['Fictional Owner founded the company in 1990.','Fictional Owner, owner of Fictional Electric Co.','Fictional Owner owns our family business.'])
    assert.equal(linkSources(r,src(site('Fictional Electric Co','Visit us at 12 Example Rd, Edison, NJ 08817. '+t))).website?.basis,'Address on the website',t);
  const facts=readWebsite(site('Fictional Heating LLC','Our installation division was founded in 1948. We were founded in 2004.'));
  assert.deepEqual(facts.filter(f=>f.key==='founded').map(f=>f.value),['2004']);
  assert.deepEqual(readWebsite(site('Fictional Heating LLC','Our company was founded in 1977.')).filter(f=>f.key==='founded').map(f=>f.value),['1977']);
});

test('sixth review of #108: the whole object and the whole subject must be the business',()=>{
  const r={licenseNo:'L6',name:'Fictional Owner',business:'',address:'12 Example Road',city:'Edison',state:'NJ',zip:'08817',county:'Middlesex',firstLicensed:'1990-01-01',expires:'2027-12-31',status:'Active'};
  const site=(name,text)=>({site:'x.example',businessName:name,pages:[{url:'https://x.example/',title:'',retrievedAt:'2026-12-01',text}]});
  const src=w=>({filings:[],websites:[w],reviews:[],labels:[]});
  for(const t of ["Fictional Owner owns the company's building.",'Fictional Owner owns the company’s trucks.','Fictional Owner runs the company store next door.','Fictional Owner, owner of Fictional Electric Co’s warehouse.'])
    assert.equal(linkSources(r,src(site('Fictional Electric Co','Visit us at 12 Example Rd, Edison, NJ 08817. '+t))).website,undefined,t);
  for(const t of ['Fictional Owner founded the company in 1990.','Fictional Owner owns the company.','Fictional Owner founded Fictional Electric Co with his brother.'])
    assert.equal(linkSources(r,src(site('Fictional Electric Co','Visit us at 12 Example Rd, Edison, NJ 08817. '+t))).website?.basis,'Address on the website',t);
  for(const [t,want] of [["The company's installation division was founded in 1948. We were founded in 2004.",['2004']],['Its installation division was founded in 1948.',[]],['We were proudly founded in 2004.',['2004']],['The company was first founded in 1977.',['1977']]])
    assert.deepEqual(readWebsite(site('Fictional Heating LLC',t)).filter(f=>f.key==='founded').map(f=>f.value),want,t);
});

test('seventh review of #108: a former owner is not the owner; a division named with the full name is not the business',()=>{
  const r={licenseNo:'L7',name:'Fictional Owner',business:'',address:'12 Example Road',city:'Edison',state:'NJ',zip:'08817',county:'Middlesex',firstLicensed:'1990-01-01',expires:'2027-12-31',status:'Active'};
  const site=(name,text)=>({site:'x.example',businessName:name,pages:[{url:'https://x.example/',title:'',retrievedAt:'2026-12-01',text}]});
  const src=w=>({filings:[],websites:[w],reviews:[],labels:[]});
  for(const t of ['Fictional Owner no longer owns the company.','Fictional Owner, former owner of the company.','Fictional Owner previously ran the company.','Fictional Owner sold the company in 2019.',"Fictional Owner doesn't own the company."])
    assert.equal(linkSources(r,src(site('Fictional Electric Co','Visit us at 12 Example Rd, Edison, NJ 08817. '+t))).website,undefined,t);
  assert.equal(linkSources(r,src(site('Fictional Electric Co','Visit us at 12 Example Rd, Edison, NJ 08817. Fictional Owner owns the company.'))).website?.basis,'Address on the website');
  const f=t=>readWebsite(site('Fictional Heating LLC',t)).filter(x=>x.key==='founded').map(x=>x.value);
  assert.deepEqual(f("Fictional Heating LLC's installation division was founded in 1948. We were founded in 2004."),['2004']);
  assert.deepEqual(f('Fictional Heating LLC was founded in 1977.'),['1977']);
  assert.deepEqual(f('Fictional Heating LLC was proudly founded in 1977.'),['1977']);
});

test('eighth review of #108: a past role or a relative is not the owner; a predecessor is not the business',()=>{
  const r={licenseNo:'L8',name:'Fictional Owner',business:'',address:'12 Example Road',city:'Edison',state:'NJ',zip:'08817',county:'Middlesex',firstLicensed:'1990-01-01',expires:'2027-12-31',status:'Active'};
  const site=(name,text)=>({site:'x.example',businessName:name,pages:[{url:'https://x.example/',title:'',retrievedAt:'2026-12-01',text}]});
  const src=w=>({filings:[],websites:[w],reviews:[],labels:[]});
  for(const t of ['Fictional Owner was the owner of the company.',"Fictional Owner's brother owns the company.",'The brother of Fictional Owner owns the company.','Fictional Owner had owned the company.'])
    assert.equal(linkSources(r,src(site('Fictional Electric Co','Visit us at 12 Example Rd, Edison, NJ 08817. '+t))).website,undefined,t);
  for(const t of ['Fictional Owner owns the company.','Meet our owner, Fictional Owner, who runs the company.','The company was founded by Fictional Owner in 1990.'])
    assert.equal(linkSources(r,src(site('Fictional Electric Co','Visit us at 12 Example Rd, Edison, NJ 08817. '+t))).website?.basis,'Address on the website',t);
  const f=t=>readWebsite(site('Fictional Heating LLC',t)).filter(x=>x.key==='founded').map(x=>x.value);
  assert.deepEqual(f('The predecessor of Fictional Heating LLC was founded in 1948. We were founded in 2004.'),['2004']);
  assert.deepEqual(f('The Fictional Heating LLC was founded in 1977.'),['1977']);
});

test('Codex review of #108: merged identities keep their opt-outs; different places stay apart; hiring is not staff; disagreeing counts give no band',async()=>{
  const {combineAnchors}=await import('../lib/prospectSources.ts');
  const {rankProspects}=await import('../lib/sourcing.ts');
  const {sizeBand}=await import('../lib/prospects.ts');
  const filing=(id,addr,zip,city)=>({state:'NY',entityId:id,name:'FICTIONAL HEATING CORP',principal:'Fictional Owner',address:addr,city,addressState:'NY',zip,county:'',formed:'1990-01-01',status:'Active'});
  const cityRec={licenseNo:'CITY1',name:'Fictional Heating Corp',address:'12 Example Street',city:'Queens',state:'NY',zip:'11101',county:'Queens',firstLicensed:'1990-01-01',expires:'2027-12-31',status:'Active',business:'Fictional Heating Corp'};
  const merged=combineAnchors([],[cityRec],[filing('1','12 Example St','11101','Queens')]);
  assert.deepEqual(merged.map(r=>[r.licenseNo,r.aliases]),[['CITY1',['NYDOS-1']]]);
  const st={source:'x',importedAt:'',records:merged,decisions:{},doNotContact:['NYDOS-1']};
  assert.deepEqual(rankProspects(st,'2026-12-16'),[],'the opt-out under the filing id still holds');
  const apart=combineAnchors([],[cityRec],[filing('2','9 Other Road','12207','Albany')]);
  assert.deepEqual(apart.map(r=>r.licenseNo),['CITY1','NYDOS-2'],'same name, different place: both kept');
  const site=text=>({site:'x.example',businessName:'Fictional Heating LLC',pages:[{url:'https://x.example/',title:'',retrievedAt:'2026-12-01',text}]});
  assert.equal(readWebsite(site('We are hiring 20 technicians.')).filter(f=>f.key==='technicians').length,0);
  assert.equal(readWebsite(site('Our 12 technicians serve Edison.')).find(f=>f.key==='technicians').num,12);
  const two={site:'x.example',businessName:'F',pages:[{url:'https://x.example/old',title:'',retrievedAt:'2026-12-01',text:'Our 3 technicians serve Edison.'},{url:'https://x.example/team',title:'',retrievedAt:'2026-12-01',text:'Our 12 technicians serve Edison.'}]};
  assert.equal(sizeBand(readWebsite(two)),null);
});

test('Codex review (round 2) of #108: a decision under an alias keeps its id; two matching review listings are a note',async()=>{
  const {rankProspects}=await import('../lib/sourcing.ts');
  const rec={licenseNo:'CITY1',name:'Fictional Heating Corp',address:'12 Example Street',city:'Queens',state:'NY',zip:'11101',county:'Queens',firstLicensed:'1990-01-01',expires:'2027-12-31',status:'Active',business:'Fictional Heating Corp',aliases:['NYDOS-1']};
  const st={source:'x',importedAt:'',records:[rec],decisions:{'NYDOS-1':{status:'Letter approved',letter:'Dear owner',updatedAt:''}},doNotContact:[]};
  const [p]=rankProspects(st,'2026-12-16');
  assert.equal(p.key,'NYDOS-1');assert.equal(p.decision.status,'Letter approved');assert.deepEqual(p.ids,['CITY1','NYDOS-1']);
  assert.equal(p.record.licenseNo,'CITY1','the record keeps its own license, so the brief cites it (follow-up from review of #108)');
  const r={licenseNo:'L9',name:'Fictional Owner',business:'Fictional Heating LLC',address:'12 Example Road',city:'Edison',state:'NJ',zip:'08817',county:'Middlesex',firstLicensed:'1990-01-01',expires:'2027-12-31',status:'Active'};
  const filing={state:'NJ',entityId:'1',name:'Fictional Heating LLC',principal:'Fictional Owner',address:'12 Example Road',city:'Edison',addressState:'NJ',zip:'08817',county:'',formed:'1990-01-01',status:'Active'};
  const listing=id=>({id,businessName:'Fictional Heating LLC',zip:'08817',rating:4.5,count:10,retrievedAt:'2026-12-01',url:'https://reviews.example/'+id});
  const linked=linkSources(r,{filings:[filing],websites:[],reviews:[listing('a'),listing('b')],labels:[]});
  assert.equal(linked.reviews,undefined);assert.ok(linked.notes.some(n=>/2 review listings match Fictional Heating LLC in 08817/.test(n)));
});

test('Codex review of #112: matching thousands of filings against thousands of city licenses stays quick',async()=>{
  const {combineAnchors}=await import('../lib/prospectSources.ts');
  const city=Array.from({length:5000},(_,i)=>({licenseNo:'C'+i,name:'Fictional Owner '+i,address:i+' Example Street',city:'Queens',state:'NY',zip:'11101',county:'Queens',firstLicensed:'1990-01-01',expires:'2027-12-31',status:'Active',business:'Fictional Heating '+i+' Corp'}));
  const filings=Array.from({length:5000},(_,i)=>({state:'NY',entityId:String(i),name:'FICTIONAL HEATING '+(i*2)+' CORP',principal:'Fictional Ceo',address:(i*2)+' Example St',city:'Queens',addressState:'NY',zip:'11101',county:'',formed:'1990-01-01',status:'Active'}));
  const t=Date.now(),out=combineAnchors([],city,filings);
  assert.ok(Date.now()-t<3000,`took ${Date.now()-t} ms`);
  assert.equal(out.filter(r=>r.aliases?.length).length,2500);assert.equal(out.length,5000+2500);
});
test('Follow-up from review of #108: someone else\'s staff is not this business\'s size',()=>{
  const read=(text)=>readWebsite({businessName:'Fictional Air LLC',pages:[{url:'https://fictional-air.test/',retrievedAt:'2026-12-16',text}]});
  const num=(text,key)=>read(text).filter(f=>f.key===key).map(f=>f.num);
  assert.deepEqual(num('Our supplier has 40 technicians across the state.','technicians'),[],'a supplier\'s technicians');
  assert.deepEqual(num('Our parts distributor runs 120 trucks.','trucks'),[],'a distributor\'s trucks');
  assert.deepEqual(num('The manufacturer, a fictional brand, has 900 employees.','employees'),[]);
  assert.deepEqual(num('Like our supplier, we have 12 technicians.','technicians'),[12],'"we" after the other party is this business');
  assert.deepEqual(num('We are a Trane partner; our 9 technicians are certified.','technicians'),[9],'a new clause starts afresh');
  assert.deepEqual(num('Our 14 licensed technicians serve Somerset County.','technicians'),[14]);
  assert.deepEqual(num('As a certified equipment partner, our 12 technicians serve Somerset County.','technicians'),[12],'the business\'s own affiliation, then "our" (Codex review of #126)');
  assert.deepEqual(num('As a Trane dealer and partner, our fleet of 9 vans covers the county.','trucks'),[9]);
  assert.deepEqual(num('Our distributor\'s 40 technicians are busy.','technicians'),[],'"our" with another party between is theirs');
});
test('Follow-up from review of #108: pages that disagree on the founding year make no founding claim',()=>{
  const s=state(),w=s.sources.websites.find(x=>readWebsite(x).some(f=>f.key==='founded'));assert.ok(w,'the sample has a website with a founding year');
  const year=readWebsite(w).find(f=>f.key==='founded').num,other=year+5;
  const before=rankWithSignals(s,today,{size:'all'}).prospects.find(p=>p.links.website?.snapshot===w||p.links.website?.snapshot.pages[0].url===w.pages[0].url);
  assert.ok(before&&letterDetails(before).since,'one year: the letter may use it');
  const page={...w.pages[0],url:w.pages[0].url.replace(/\/?$/,'/history'),text:`${w.businessName} was founded in ${other}.`};
  const s2={...s,sources:{...s.sources,websites:s.sources.websites.map(x=>x===w?{...x,pages:[...x.pages,page]}:x)}};
  const p=rankWithSignals(s2,today,{size:'all'}).prospects.find(x=>x.record.licenseNo===before.record.licenseNo);
  assert.equal(letterDetails(p).since,undefined,'no "in business since" in the letter');
  assert.ok(!p.signals.some(x=>x.key==='founded'),'no founding signal');
  const line=ownerBrief(p,[],today).facts.find(f=>f.label==='On the website since');
  assert.match(line.value,new RegExp(`The pages disagree: (${year} or ${other}|${other} or ${year})\\. Check before using either`));
  assert.equal(line.src.length,2,'both pages are cited');
});
test('Follow-ups from review of #108: decisions that disagree across an owner\'s ids go to a person; the brief cites the record\'s own license',async()=>{
  const {rankProspects}=await import('../lib/sourcing.ts');const {ownerBrief}=await import('../lib/ownerBrief.ts');
  const rec={licenseNo:'CITY2',kind:'NYC home improvement license',name:'Fictional Cooling Corp',address:'14 Example Street',city:'Queens',state:'NY',zip:'11101',county:'Queens',firstLicensed:'1992-01-01',expires:'2027-12-31',status:'Active',business:'Fictional Cooling Corp',aliases:['NYDOS-2']};
  const st={source:'x',importedAt:'',records:[rec],decisions:{CITY2:{status:'Letter drafted',letter:'Dear owner',updatedAt:'2026-12-10T00:00:00Z'},'NYDOS-2':{status:'Mailed',letter:'Dear owner',updatedAt:'2026-12-01T00:00:00Z',letters:1}},doNotContact:[]};
  const [p]=rankProspects(st,'2026-12-16');
  assert.equal(p.key,'NYDOS-2','the one furthest along is shown and acted on, so nothing is mailed twice');
  assert.equal(p.decision.status,'Mailed');
  assert.deepEqual(p.conflict,[{id:'CITY2',status:'Letter drafted',letters:0},{id:'NYDOS-2',status:'Mailed',letters:1}]);
  assert.equal(p.record.licenseNo,'CITY2');
  const rich=rankWithSignals({...st,sources:{filings:[],websites:[],reviews:[],labels:[]}},'2026-12-16',{size:'all'}).prospects[0];
  assert.equal(rich.key,'NYDOS-2');const brief=ownerBrief(rich,[],'2026-12-16');
  assert.match(JSON.stringify(brief),/CITY2/,'the brief cites the city license it was built from');assert.doesNotMatch(brief.facts.find(f=>/License/.test(f.label))?.value||'',/NYDOS/);
  const same={...st,decisions:{CITY2:{status:'Mailed',updatedAt:'2026-12-10T00:00:00Z',letters:1},'NYDOS-2':{status:'Mailed',updatedAt:'2026-12-01T00:00:00Z',letters:1}}};
  const [q]=rankProspects(same,'2026-12-16');assert.equal(q.conflict,undefined,'the same step under both ids is not a disagreement');assert.equal(q.key,'CITY2','the latest of equals');
  const counts={...st,decisions:{CITY2:{status:'Mailed',updatedAt:'2026-12-01T00:00:00Z',letters:3},'NYDOS-2':{status:'Mailed',updatedAt:'2026-12-10T00:00:00Z',letters:1}}};
  const [c]=rankProspects(counts,'2026-12-16');
  assert.equal(c.key,'CITY2','more letters mailed wins over a newer record, so the letter limit holds (Codex review of #129)');
  assert.equal(c.decision.letters,3);assert.equal(c.conflict.length,2,'different letter counts are a disagreement too');
  const dates={...st,decisions:{CITY2:{status:'Follow up later',updatedAt:'2026-12-01T00:00:00Z',letters:1,followUpOn:'2028-12-01'},'NYDOS-2':{status:'Follow up later',updatedAt:'2026-12-10T00:00:00Z',letters:1,followUpOn:'2026-12-20'}}};
  const mailed={...st,decisions:{CITY2:{status:'Mailed',updatedAt:'2026-12-01T00:00:00Z',letters:1,mailedAt:'2026-12-18T15:00:00Z'},'NYDOS-2':{status:'Mailed',updatedAt:'2026-12-10T00:00:00Z',letters:1,mailedAt:'2026-01-01T15:00:00Z'}}};
  assert.equal(rankProspects(mailed,'2026-12-16')[0].conflict?.length,2,'different mailing dates are a disagreement too');
  const [f]=rankProspects(dates,'2026-12-16');assert.equal(f.conflict?.length,2,'different contact dates are a disagreement, so letters wait (Codex review of #129)');
});
