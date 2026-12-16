// Owners' own websites (Dec 16). The page reader is replaced with fictional pages, so no request leaves the page.
const {chromium}=require('playwright');const assert=require('node:assert/strict');
const U=process.env.BASE||'http://127.0.0.1:4173/',OUT=process.argv[2];
const base=new URL(U);assert.ok(['127.0.0.1','localhost'].includes(base.hostname),'sourcing fixtures require a loopback server');
const site='https://www.fictional-hvac-kalling-test.com/';
const njHead='License Number,Last Name,First Name,Middle Name,Address,City,State,Zip,County,Profession,Date of Initial Licensure,Expiration Date,Status';
const csv=[njHead,'19HC880001,Fictionalli,Fictional,,1 Example Street,Edison,NJ,08817,Middlesex,Master HVACR Contractor,06/01/1990,01/31/2028,Active'].join('\r\n');
const pages={
  [site]:{title:'Fictional Comfort Heating',content:'# Fictional Comfort Heating\n\n[About us](/about-us) [Contact](/contact)\n\nFamily owned since 1987. Serving Edison, NJ 08817 with 14 technicians.'},
  [site+'about-us']:{title:'About',content:'We are a second-generation, family-owned company. Our team of 14 technicians runs 11 trucks.'},
  [site+'contact']:{title:'Contact',content:'Write to office@fictional-hvac-kalling-test.com. 1 Example Street, Edison, NJ 08817.'},
};

(async()=>{const b=await chromium.launch();const errs=[];
  for(const width of [1440,390]){
    const ctx=await b.newContext({viewport:{width,height:900}}),p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));
    await ctx.addInitScript(()=>localStorage.setItem('kalling-cloud-disconnected-v1','true'));
    const reads=[],outside=[];
    await ctx.route('**/*',route=>{
      const u=route.request().url();
      if(u.startsWith('https://r.jina.ai/')){const target=u.slice('https://r.jina.ai/'.length);reads.push(target);const pg=pages[target];
        return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(pg?{code:200,data:{url:target,title:pg.title,content:pg.content}}:{code:404,data:{url:target,content:'',httpStatus:404}})});}
      if(new URL(u).origin===base.origin)return route.continue();outside.push(u);return route.abort();
    });
    await p.goto(U+'#advisor/sellers');await p.waitForSelector('.src');
    await p.locator('.src input[type=file]').setInputFiles([{name:'nj.csv',mimeType:'text/csv',buffer:Buffer.from(csv)}]);
    const li=p.locator('.src-list > li').filter({hasText:'Fictional Fictionalli'});await li.waitFor();
    assert.match(await li.locator('.src-size').innerText(),/Size not known/);

    await li.getByRole('button',{name:'Add website'}).click();
    await li.getByLabel(/'s website/).fill('http://fictional-hvac-kalling-test.com');
    await li.getByRole('button',{name:'Read website'}).click();
    assert.match(await p.innerText('[role=alert]'),/public HTTPS/);
    await li.getByLabel(/'s website/).fill(site);
    await noOverflowCheck(p,width);if(OUT)await li.screenshot({path:`${OUT}/website-form-${width}.png`});
    await li.getByRole('button',{name:'Read website'}).click();
    await p.locator('.src-ok').waitFor();
    assert.match(await p.innerText('.src-ok'),/^Read 3 pages from fictional-hvac-kalling-test\.com\. The ranking and the brief now use what they say/);
    assert.deepEqual(reads,[site,site+'about-us',site+'contact']);
    assert.match(await li.locator('.src-size').innerText(),/from 14 technicians on the website/);
    await li.getByRole('button',{name:'Open brief'}).click();
    const brief=await li.innerText();
    assert.match(brief,/fictional-hvac-kalling-test\.com/);
    assert.match(brief,/14 technicians/);

    // The published address is offered for an email, never filled in by itself.
    await li.getByRole('button',{name:'Draft letter'}).click();
    await li.getByRole('radio',{name:'An email'}).check();
    assert.equal(await li.getByLabel(/'s email address/).inputValue(),'');
    await li.getByRole('button',{name:'Use office@fictional-hvac-kalling-test.com'}).click();
    assert.equal(await li.getByLabel(/'s email address/).inputValue(),'office@fictional-hvac-kalling-test.com');
    await noOverflowCheck(p,width);if(OUT)await li.screenshot({path:`${OUT}/website-email-${width}.png`});

    const stored=await p.evaluate(()=>JSON.stringify({...localStorage})+JSON.stringify({...sessionStorage}));
    assert.doesNotMatch(stored,/fictional-hvac-kalling-test|technicians/,'pages are not kept in the browser');
    assert.deepEqual(outside.filter(u=>!u.startsWith('http://127.0.0.1:47311/v1/status')),[],'only the page reader is called');
    await ctx.close();
  }
  assert.deepEqual(errs,[]);console.log('owner websites: passed at 1440px and 390px');await b.close();})().catch(e=>{console.error(e);process.exit(1);});
async function noOverflowCheck(p,width){assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'no sideways scroll at '+width);}
