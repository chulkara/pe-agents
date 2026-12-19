// Letters as emails (Dec 16). Kalling never sends: an approved email opens in the advisor's own email app or is
// copied, then marked sent. Fictional owners and example.com addresses only; every outside request is blocked.
const {chromium}=require('playwright');const assert=require('node:assert/strict');
const U=process.env.BASE||'http://127.0.0.1:4173/',OUT=process.argv[2];
const base=new URL(U);assert.ok(['127.0.0.1','localhost'].includes(base.hostname),'sourcing fixtures require a loopback server');
const start=new Date('2026-12-16T15:00:00Z'),plus=days=>new Date(start.getTime()+days*864e5);
const postal='12 Example Road, Edison, NJ 08817';

(async()=>{const b=await chromium.launch();const errs=[];
  for(const width of [1440,390]){
    const ctx=await b.newContext({viewport:{width,height:900}}),p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));
    await ctx.clock.install({time:start});
    await ctx.addInitScript(()=>localStorage.setItem('kalling-cloud-disconnected-v1','true'));
    const outside=[];
    await ctx.route('**/*',route=>{const u=new URL(route.request().url());if(u.origin===base.origin)return route.continue();outside.push(u.href);return route.abort();});
    await p.goto(U+'#advisor/sellers');await p.waitForSelector('.src');
    await p.getByRole('button',{name:'Load fictional sample'}).click();await p.waitForSelector('.src-list li');
    await p.getByLabel('Your phone or email, for letters',{exact:true}).fill('advisor@kalling.test');
    const owner=re=>p.locator('.src-list > li').filter({hasText:re});
    const noOverflow=async()=>assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'no sideways scroll at '+width);
    const rerender=async()=>{const size=p.getByRole('combobox',{name:/^Size/});await size.selectOption('all');await size.selectOption('target');};

    // 1. No postal address yet: the email keeps a blank that blocks approval.
    const a=owner(/Tarrytown Boiler & Furnace Co/);
    await a.getByRole('button',{name:'Draft letter'}).click();
    await a.getByRole('radio',{name:'An email'}).check();
    let text=await a.locator('textarea').inputValue();
    assert.match(text,/^Subject: A free sale-ready check for Tarrytown Boiler & Furnace Co\n\n/);
    assert.match(text,/This email is a business solicitation from Kalling\. Kalling, \[Kalling's postal address\]\.$/);
    await a.getByLabel(/'s email address/).fill('owner@example.com');
    await a.getByRole('button',{name:/^Approve as /}).click();
    assert.match(await p.innerText('[role=alert]'),/Fill in the part in \[brackets\]/);

    // 2. With Kalling's address: the draft is rebuilt, approved, opened in the email app, and marked sent.
    await p.getByLabel(/^Kalling's postal address, for emails/).fill(postal);
    await a.getByRole('radio',{name:'A printed letter'}).check();
    text=await a.locator('textarea').inputValue();
    assert.doesNotMatch(text,/Subject:|solicitation/);assert.match(text,/^Dear /);
    await a.getByRole('radio',{name:'An email'}).check();
    text=await a.locator('textarea').inputValue();
    assert.ok(text.endsWith(`This email is a business solicitation from Kalling. Kalling, ${postal}.`),text.slice(-120));
    assert.equal(await a.getByLabel(/'s email address/).inputValue(),'owner@example.com','the address is kept');
    assert.equal((text.match(/If you'd rather not hear from us, tell me and I won't write again\./g)||[]).length,1);
    await noOverflow();if(OUT)await a.screenshot({path:`${OUT}/email-draft-${width}.png`});
    await a.getByRole('button',{name:/^Approve as /}).click();
    assert.match(await p.innerText('.src-ok'),/Email to .* approved by .*Send it from your own email app, then mark it sent\. Kalling does not send email\./);
    await a.locator('.k-pill',{hasText:/^Email$/}).waitFor();
    // The button checks the decisions again, then hands the email to the advisor's own email app (recorded here).
    await p.evaluate(()=>{HTMLAnchorElement.prototype.click=function(){window.__mailto=this.href;};});
    await a.getByRole('button',{name:'Open in email app'}).click();
    await p.waitForFunction(()=>!!window.__mailto);
    const href=await p.evaluate(()=>window.__mailto);
    assert.match(href,/^mailto:owner%40example\.com\?subject=A%20free%20sale-ready%20check%20for%20Tarrytown%20Boiler%20%26%20Furnace%20Co&body=Dear%20/);
    assert.doesNotMatch(decodeURIComponent(href.split('&body=')[1]),/^Subject:/,'the subject is not repeated in the body');
    assert.match(await a.innerText(),/To owner@example\.com\. Kalling never sends it/);
    await noOverflow();if(OUT)await a.screenshot({path:`${OUT}/email-approved-${width}.png`});
    await a.getByRole('button',{name:'Mark sent'}).click();
    await a.locator('.k-pill',{hasText:/^Mailed$/}).waitFor();
    assert.match(await p.innerText('.src-ok'),/Email to .* marked sent\./);

    // 3. A paper letter still works next to it, and its buttons say mailed.
    const b2=owner(/Vandermeer Heating/);
    await b2.getByRole('button',{name:'Draft letter'}).click();
    assert.equal(await b2.getByRole('radio',{name:'A printed letter'}).isChecked(),true);
    await b2.getByRole('button',{name:/^Approve as /}).click();
    await b2.getByRole('button',{name:'Mark mailed'}).waitFor();
    assert.equal(await b2.getByRole('button',{name:'Open in email app'}).count(),0);

    // 4. The follow-up goes the same way as the first email, with its own subject.
    await p.clock.setSystemTime(plus(46));await rerender();
    await a.getByRole('button',{name:'Draft follow-up'}).click();
    text=await a.locator('textarea').inputValue();
    assert.match(text,/^Subject: Following up: a free sale-ready check for Tarrytown Boiler & Furnace Co\n\n/);
    assert.equal(await a.getByRole('radio',{name:'An email'}).isChecked(),true);
    await a.getByLabel(/'s email address/).fill('');
    await a.getByRole('button',{name:/^Approve as /}).click();
    assert.match(await p.innerText('[role=alert]'),/Add the owner's email address/);
    await a.getByLabel(/'s email address/).fill('Office@Example.com');
    await a.getByRole('button',{name:/^Approve as /}).click();
    assert.match(await a.innerText(),/To office@example\.com\./);
    await a.getByRole('button',{name:'Mark sent'}).click();await a.locator('.k-pill',{hasText:/^2 letters$/}).waitFor();
    await noOverflow();

    const stored=await p.evaluate(()=>JSON.stringify({...localStorage})+JSON.stringify({...sessionStorage}));
    assert.doesNotMatch(stored,/owner@example|office@example|Dear |Subject:/,'no owner address or letter text in browser storage');
    assert.match(stored,/12 Example Road/,"Kalling's own address is remembered");
    assert.deepEqual(outside.filter(u=>!u.startsWith('http://127.0.0.1:47311/v1/status')),[],'nothing leaves the page but the local worker check');
    await ctx.close();
  }
  assert.deepEqual(errs,[]);console.log('sourcing email: passed at 1440px and 390px');await b.close();})().catch(e=>{console.error(e);process.exit(1);});
