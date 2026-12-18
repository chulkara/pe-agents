import assert from 'node:assert/strict';
import {test} from 'node:test';
import {MAX_PAGES,ownerLinks,publishedEmails,readOwnerWebsite} from '../lib/ownerWebsite.ts';
import {linkSources} from '../lib/prospectSources.ts';
import {fetchWebsitePage,readerPage} from '../lib/researchFlow.ts';

// Dec 16: an owner's own website, read through the page reader. Fictional sites only; the reader is replaced in tests.
const site='https://www.fictional-hvac-kalling-test.com/';
const pages={
  [site]:{title:'Fictional Comfort Heating',markdown:'# Fictional Comfort Heating\n\n[About us](/about-us) [Heating services](/heating) [Contact](/contact) [Privacy](/privacy) [Blog](/blog) [Other](https://other-fictional-site.com/about)\n\nFamily owned since 1987. Serving Edison, NJ 08817 and nearby towns with 14 technicians.'},
  [site+'about-us']:{title:'About',markdown:'We are a second-generation, family-owned company. Our team of 14 technicians runs 11 trucks.'},
  [site+'heating']:{title:'Heating',markdown:'Boiler and furnace repair, replacement and maintenance plans for homes and businesses.'},
  [site+'contact']:{title:'Contact',markdown:'Write to office@fictional-hvac-kalling-test.com or call. 1 Example Street, Edison, NJ 08817.'},
};
const reader=async url=>{const p=pages[url];if(!p)throw Error('The target page could not be retrieved.');return {url,requestedUrl:url,title:p.title,markdown:p.markdown};};
const record={licenseNo:'19HC777001',name:'Fictional Owner',business:'Fictional Comfort Heating',address:'1 Example Street',city:'Edison',state:'NJ',zip:'08817',county:'Middlesex',firstLicensed:'1990-01-01',expires:'',status:'Active'};

test('only the same site\'s about, services and contact pages are followed, best first',()=>{
  assert.deepEqual(ownerLinks(pages[site].markdown,site),[site+'about-us',site+'heating',site+'contact']);
  assert.equal(MAX_PAGES,4);
});

test('the site is read into a snapshot for one owner; facts come from the pages with their quotes',async()=>{
  const seen=[];
  const {snapshot,failed}=await readOwnerWebsite(site,{businessName:'Fictional Comfort Heating',licenseNo:record.licenseNo,by:'Fictional Advisor',reader,onPage:(n,u)=>seen.push([n,u])});
  assert.deepEqual(failed,[]);
  assert.deepEqual(seen.map(x=>x[0]),[1,2,3,4]);
  assert.equal(snapshot.site,'fictional-hvac-kalling-test.com');
  assert.deepEqual([snapshot.chosenFor,snapshot.chosenBy,snapshot.pages.length],[record.licenseNo,'Fictional Advisor',4]);
  assert.doesNotMatch(snapshot.pages[0].text,/\]\(|#/,'markdown is turned into plain text');
  const links=linkSources(record,{filings:[],websites:[snapshot],reviews:[],labels:[]});
  assert.equal(links.website.basis,'Added by an advisor');
  assert.deepEqual(links.notes,[]);
  const facts=Object.fromEntries(links.website.facts.map(f=>[f.key,f]));
  assert.equal(facts.technicians?.num,14);
  assert.ok(facts.technicians.quote.includes('14 technicians'));
  assert.ok([site,site+'about-us'].includes(facts.technicians.url));
  assert.deepEqual(publishedEmails(snapshot),[{email:'office@fictional-hvac-kalling-test.com',url:site+'contact'}]);
});

test('an added site belongs to its owner alone, and a site that names another town is flagged',async()=>{
  const {snapshot}=await readOwnerWebsite(site,{businessName:'Fictional Comfort Heating',licenseNo:'19HC777002',by:'A',reader});
  const other=linkSources(record,{filings:[],websites:[snapshot],reviews:[],labels:[]});
  assert.equal(other.website,undefined,'a site added for another owner is not matched by name');
  const away=linkSources({...record,licenseNo:'19HC777002',city:'Fictionburg',zip:'07999'},{filings:[],websites:[snapshot],reviews:[],labels:[]});
  assert.equal(away.website.basis,'Added by an advisor');
  assert.match(away.notes[0],/does not give an address in Fictionburg, NJ or 07999\. Check it is the right business/);
});

test('a failed inner page is listed; a failed home page or a redirect to another domain stops the read',async()=>{
  const partial=async url=>url.endsWith('heating')?Promise.reject(Error('Rate limited')):reader(url);
  const r=await readOwnerWebsite(site,{businessName:'B',licenseNo:'L',by:'A',reader:partial});
  assert.deepEqual([r.snapshot.pages.length,r.failed.map(f=>f.message)],[3,['Rate limited']]);
  await assert.rejects(readOwnerWebsite('https://www.fictional-missing-kalling-test.com/',{businessName:'B',licenseNo:'L',by:'A',reader}),/could not be retrieved/);
  const moved=async url=>({...(await reader(url)),url:'https://other-fictional-site.com/'});
  await assert.rejects(readOwnerWebsite(site,{businessName:'B',licenseNo:'L',by:'A',reader:moved}),/different domain/);
  await assert.rejects(readOwnerWebsite('http://fictional.test',{businessName:'B',licenseNo:'L',by:'A',reader}),/public HTTPS/);
});

test('the page reader split keeps the research capture unchanged',async()=>{
  const body=JSON.stringify({code:200,data:{url:site,title:'Fictional Comfort Heating',content:'Fictional Comfort Heating offers residential and commercial heating services across New Jersey counties.'}});
  const transport=async(url,init)=>{assert.equal(url,'https://r.jina.ai/'+site);assert.equal(init.credentials,'omit');return new Response(body,{status:200});};
  const raw=await readerPage(site,undefined,transport);
  assert.deepEqual([raw.url,raw.title],[site,'Fictional Comfort Heating']);
  const captured=await fetchWebsitePage(site,undefined,transport);
  assert.equal(captured.source.provider,'Jina Reader');assert.ok(captured.candidates.length>0);
});

test('menus of links are dropped and a heading never runs into the next sentence',async()=>{
  const {snapshot}=await readOwnerWebsite(site,{businessName:'B',licenseNo:record.licenseNo,by:'A',reader});
  assert.doesNotMatch(snapshot.pages[0].text,/About us|Privacy/);
  const founded=linkSources(record,{filings:[],websites:[snapshot],reviews:[],labels:[]}).website.facts.find(f=>f.key==='founded');
  assert.equal(founded?.quote,'Family owned since 1987.');
});

test('with no business name on record, the site\'s own title names the business',async()=>{
  const r=async url=>({...(await reader(url)),title:url===site?'Fictional Comfort Heating | Edison NJ':'About'});
  const {snapshot}=await readOwnerWebsite(site,{businessName:'',licenseNo:'L',by:'A',reader:r});
  assert.equal(snapshot.businessName,'Fictional Comfort Heating');
});

test('re-review of #113: an address keeps its underscore; a contact page with "hvac" in its path is still the contact page',async()=>{
  const home='https://www.fictional-underscore-kalling-test.com/';
  const md={[home]:{title:'Fictional Air',markdown:'Fictional Air, Edison, NJ 08817.\n\n[Services](/services) [Contact](/hvac-contact)'},
    [home+'services']:{title:'Services',markdown:'Boiler repair and _maintenance_ plans.'},
    [home+'hvac-contact']:{title:'Contact',markdown:'Write to [service_team@fictional-underscore-kalling-test.com](mailto:service_team@fictional-underscore-kalling-test.com).'}};
  assert.deepEqual(ownerLinks(md[home].markdown,home),[home+'services',home+'hvac-contact']);
  const r=async url=>({url,requestedUrl:url,title:md[url].title,markdown:md[url].markdown});
  const {snapshot}=await readOwnerWebsite(home,{businessName:'Fictional Air',licenseNo:'L',by:'A',reader:r});
  assert.deepEqual(publishedEmails(snapshot),[{email:'service_team@fictional-underscore-kalling-test.com',url:home+'hvac-contact'}]);
  assert.match(snapshot.pages[1].text,/Boiler repair and maintenance plans\./,'emphasis is still cleaned');
});

test('third review of #113: emphasis around an address is not part of it; an explicit contact page beats a service-area page',async()=>{
  const home='https://www.fictional-emphasis-kalling-test.com/';
  const md={[home]:{title:'Fictional Air',markdown:'Fictional Air, 1 Example Street, Edison, NJ 08817.\n\n[Areas we serve](/service-area) [Contact us](/hvac-contact) [Services](/services)'},
    [home+'services']:{title:'Services',markdown:'Boiler repair.'},[home+'service-area']:{title:'Areas',markdown:'We serve Middlesex County.'},
    [home+'hvac-contact']:{title:'Contact',markdown:'Email _service_team@fictional-emphasis-kalling-test.com_ or **office@fictional-emphasis-kalling-test.com** or plain_name@fictional-emphasis-kalling-test.com.'}};
  assert.deepEqual(ownerLinks(md[home].markdown,home),[home+'services',home+'hvac-contact']);
  assert.deepEqual(ownerLinks('[Areas we serve](/service-area) [Services](/services)',home),[home+'services',home+'service-area'],'a service-area page fills the slot when there is no contact page');
  const r=async url=>({url,requestedUrl:url,title:md[url].title,markdown:md[url].markdown});
  const {snapshot}=await readOwnerWebsite(home,{businessName:'Fictional Air',licenseNo:'L',by:'A',reader:r});
  assert.deepEqual(publishedEmails(snapshot).map(e=>e.email),['service_team@fictional-emphasis-kalling-test.com','office@fictional-emphasis-kalling-test.com','plain_name@fictional-emphasis-kalling-test.com']);
});

test('fourth review of #113: an address behind an ordinary mail link is kept, with its page',async()=>{
  const home='https://fictional-hvac-kalling-test.com/',contact=home+'contact';
  const pages={[home]:{url:home,title:'Fictional HVAC',markdown:'We fix furnaces.\n\n[Contact](/contact)'},
    [contact]:{url:contact,title:'Contact',markdown:'To schedule a visit, [email our office](mailto:office@fictional-hvac-kalling-test.com).\n\n[Write to us](mailto:Service%40fictional-hvac-kalling-test.com?subject=Visit)\n\n[office@fictional-hvac-kalling-test.com](mailto:office@fictional-hvac-kalling-test.com)'}};
  const {snapshot}=await readOwnerWebsite(home,{businessName:'Fictional HVAC',licenseNo:'L',by:'A',reader:async u=>pages[u]});
  assert.deepEqual(publishedEmails(snapshot),[{email:'office@fictional-hvac-kalling-test.com',url:contact},{email:'service@fictional-hvac-kalling-test.com',url:contact}]);
  assert.match(snapshot.pages[1].text,/To schedule a visit, email our office \(office@fictional-hvac-kalling-test\.com\)\./);
});

test('fifth review of #113: an encoded link to +office@ suggests +office@, whole',async()=>{
  const home='https://fictional-hvac-kalling-test.com/';
  const pages={[home]:{url:home,title:'Fictional HVAC',markdown:"[Write to us](mailto:%2Boffice%40fictional-hvac-kalling-test.com?subject=Hi)\n\nOr o'connor@fictional-hvac-kalling-test.com."}};
  const {snapshot}=await readOwnerWebsite(home,{businessName:'Fictional HVAC',licenseNo:'L',by:'A',reader:async u=>pages[u]});
  assert.deepEqual(publishedEmails(snapshot).map(x=>x.email),['+office@fictional-hvac-kalling-test.com',"o'connor@fictional-hvac-kalling-test.com"]);
});

test('Codex review of #113: a sentence wrapped across lines keeps its context; headings and list items still stand alone',async()=>{
  const {readWebsite}=await import('../lib/prospectSources.ts');
  const site=text=>({site:'x.example',businessName:'Fictional Heating LLC',pages:[{url:'https://x.example/',title:'',retrievedAt:'2026-12-01',text}]});
  assert.equal(readWebsite(site('We are hiring\n20 technicians.')).filter(f=>f.key==='technicians').length,0);
  assert.deepEqual(readWebsite(site('Our supplier\nFounded in 1987.')).filter(f=>f.key==='founded'),[]);
  assert.deepEqual(readWebsite(site('# About us\nFounded in 1987.')).filter(f=>f.key==='founded').map(f=>f.value),['1987']);
  assert.deepEqual(readWebsite(site('Our Story\nFounded in 1987.')).filter(f=>f.key==='founded').map(f=>f.value),['1987']);
  assert.equal(readWebsite(site('- 12 technicians\n- 9 trucks')).find(f=>f.key==='technicians')?.num,12);
  assert.equal(readWebsite(site('Our team of\n12 technicians serves Edison.')).find(f=>f.key==='technicians')?.num,12);
});
