// Real public lists (Dec 16), tested with fictional rows in the same shapes as the three downloads. The files are read
// in the browser; nothing from them is stored, and approving or mailing waits for the attorney's clearance.
const {chromium}=require('playwright');const assert=require('node:assert/strict');
const U=process.env.BASE||'http://127.0.0.1:4173/',OUT=process.argv[2];
const base=new URL(U);assert.ok(['127.0.0.1','localhost'].includes(base.hostname),'sourcing fixtures require a loopback server');

const nyHead='DOS ID,Current Entity Name,Initial DOS Filing Date,County,Jurisdiction,Entity Type,DOS Process Name,DOS Process Address 1,DOS Process City,DOS Process State,DOS Process Zip,CEO Name,CEO Address 1,CEO City,CEO State,CEO Zip,Location Name,Location Address 1,Location City,Location State,Location Zip';
// zip: the filing's location ZIP. A filing merges into a city license only at the same place (Codex review of #108).
const ny=(id,name,ceo,zip='10501')=>`${id},"${name}",03/04/1991,Westchester,New York,DOMESTIC BUSINESS CORPORATION,"Fictional Agent","1 Example Way",Fictionville,NY,10501,"${ceo}","2 Example Lane",Fictionville,NY,10501,,"3 Example Road",Fictionville,NY,${zip}`;
const nycHead='DCA License Number,License Type,License Expiration Date,License Status,License Creation Date,Industry,Business Name,Business Name 2,Address Building,Address Street Name,Address City,Address State,Address ZIP,Contact Phone Number,Address Borough';
const nyc=(no,name,industry='Home Improvement Contractor')=>`${no},Business,02/28/2028,Active,05/01/2004,${industry},"${name}",,12,Example Avenue,Queens,NY,11101,5550100,Queens`;
const njHead='License Number,Last Name,First Name,Middle Name,Address,City,State,Zip,County,Profession,Date of Initial Licensure,Expiration Date,Status';
const nj=(no,last,prof='Master HVACR Contractor')=>`${no},${last},Fictional,,1 Example St,Edison,NJ,08817,Middlesex,${prof},06/01/1998,01/31/2028,Active`;
const file=(name,lines)=>({name,mimeType:'text/csv',buffer:Buffer.from(lines.join('\r\n')+'\r\n')});
const files=[
  file('nj-hvacr.csv',[njHead,nj('19HC090001','Fictionalli'),nj('19HC090002','Fictionova','Master Plumber'),nj('19HC090003','Fictionson')]),
  file('nyc-dcwp.csv',[nycHead,nyc('2090001-DCA','Fictional Heating Inc'),nyc('2090002-DCA','Fictional Painting Inc'),nyc('2090003-DCA','Fictional Cooling Corp','Tow Truck Company')]),
  file('ny-active-corporations.csv',[nyHead,ny(990001,'Fictional Heating Inc.','Fictional Ceo One','11101'),ny(990002,'Fictional Boiler Works Corp','Fictional Ceo Two'),ny(990003,'Fictional Florist Inc','Fictional Ceo Three')]),
];

(async()=>{const b=await chromium.launch();const errs=[];
  for(const width of [1440,390]){
    const ctx=await b.newContext({viewport:{width,height:900}}),p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));
    await ctx.addInitScript(()=>localStorage.setItem('kalling-cloud-disconnected-v1','true'));
    const outside=[];
    await ctx.route('**/*',route=>{const u=new URL(route.request().url());if(u.origin===base.origin)return route.continue();outside.push(u.href);return route.abort();});
    await p.goto(U+'#advisor/sellers');await p.waitForSelector('.src');
    const noOverflow=async()=>assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'no sideways scroll at '+width);

    // A file that is none of the three lists is refused with the names of the ones that work.
    await p.locator('.src input[type=file]').setInputFiles([file('contacts.csv',['Name,Email','Fictional,owner@example.com'])]);
    assert.match(await p.innerText('[role=alert]'),/contacts\.csv is not one of the three lists/);

    await p.locator('.src input[type=file]').setInputFiles(files);
    await p.waitForSelector('.src-list li');
    assert.match(await p.innerText('.src-ok'),/^Loaded 4 owners from 3 public lists\. Nothing from the files is saved; reload them next time\.$/);
    const reports=await p.locator('.src-reports li').allInnerTexts();
    assert.deepEqual(reports,[
      'New Jersey HVACR licensee list: read 3 rows, 2 heating and cooling owners.',
      'New York City DCWP licenses (NYC Open Data): read 3 rows, 1 heating and cooling owner.',
      'New York Active Corporations (data.ny.gov): read 3 rows, 2 heating and cooling filings, 1 owner not already on the city list.',
    ]);
    assert.match(await p.innerText('.src-hold'),/real public lists\. Draft letters now; approving and mailing wait until Kalling's attorney clears outreach/);
    const names=await p.locator('.src-list > li .src-head strong').allInnerTexts();
    // The Queens city licensee is matched to its state filing at the same place, so the filing's CEO is the owner named.
    assert.deepEqual(names.sort(),['Fictional Ceo One','Fictional Ceo Two','Fictional Fictionalli','Fictional Fictionson'].sort());
    assert.doesNotMatch(await p.innerText('.src-list'),/Painting|Florist|Plumber|Tow Truck/);
    await noOverflow();if(OUT)await p.screenshot({path:`${OUT}/public-lists-${width}.png`});

    // Drafting works; approving does not, in the app or around it.
    const li=p.locator('.src-list > li').filter({hasText:'Fictional Boiler Works Corp'});
    await li.getByRole('button',{name:'Draft letter'}).click();
    assert.match(await li.locator('textarea').inputValue(),/^Dear Fictional Ceo Two,/);
    assert.equal(await li.getByRole('button',{name:/^Approve as /}).isDisabled(),true);
    await li.getByRole('button',{name:'Save draft',exact:true}).click();
    await li.locator('.k-pill',{hasText:/^Letter drafted$/}).waitFor();
    // An opt-out is never held back.
    const out=p.locator('.src-list > li').filter({hasText:'Fictional Heating Inc'});
    await out.getByRole('button',{name:'Do not contact'}).click();await out.waitFor({state:'detached'});
    // The opt-out holds when only the state filings are loaded next time: it was saved under the filing's id too
    // (Codex review of #112).
    await p.locator('.src input[type=file]').setInputFiles([files[2]]);
    await p.waitForFunction(()=>/Loaded 2 owners from 1 public list/.test(document.querySelector('.src-ok')?.textContent||''));
    assert.doesNotMatch(await p.innerText('.src-list'),/Fictional Heating Inc|Fictional Ceo One/);

    // Back to the sample: nothing is held, and the public list is gone.
    await p.getByRole('button',{name:'Load fictional sample'}).click();
    await p.waitForFunction(()=>!document.querySelector('.src-hold'));
    assert.equal(await p.locator('.src-reports').count(),0);
    assert.doesNotMatch(await p.innerText('.src-list'),/Fictional Ceo Two/);
    const sample=p.locator('.src-list > li').first();
    await sample.getByRole('button',{name:'Draft letter'}).click();
    assert.equal(await sample.getByRole('button',{name:/^Approve as /}).isDisabled(),false);

    const stored=await p.evaluate(()=>JSON.stringify({...localStorage})+JSON.stringify({...sessionStorage}));
    assert.doesNotMatch(stored,/Fictional Ceo|Fictionalli|19HC0900|990002|Example Avenue/,'nothing from the files is stored in the browser');
    assert.deepEqual(outside.filter(u=>!u.startsWith('http://127.0.0.1:47311/v1/status')),[],'the files never leave the page');
    await ctx.close();
  }
  assert.deepEqual(errs,[]);console.log('public lists: passed at 1440px and 390px');await b.close();})().catch(e=>{console.error(e);process.exit(1);});
