// Private listings (Dec 5, from Iconic and Nexus Bridge): the advisor makes a listing private, publishes it and
// invites one matched buyer. Signed-out visitors and other buyers never see it; the invited buyer sees it marked
// private. Fictional buyers and company only. Everything runs in one browser, so the demo stores are shared.
const {chromium}=require('playwright');const assert=require('node:assert/strict');
const U=process.env.BASE||'http://127.0.0.1:4173/',OUT=process.argv[2]||'';
const shot=async(p,n)=>{if(OUT)await p.screenshot({path:`${OUT}/${n}.png`,fullPage:true});};
if(!['127.0.0.1','localhost'].includes(new URL(U).hostname))throw Error('Fictional browser tests require a loopback preview.');
(async()=>{const b=await chromium.launch(),errs=[];
  const ctx=await b.newContext({viewport:{width:1440,height:900}});
  await ctx.addInitScript(()=>{localStorage.setItem('kalling-marketplace-demo-v1','true');localStorage.setItem('kalling-cloud-disconnected-v1','true');});
  const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));
  const as=async email=>p.evaluate(e=>e?localStorage.setItem('kalling-buyer-email',e):localStorage.removeItem('kalling-buyer-email'),email);
  const signUp=async(email,name)=>{await as('');await p.goto(U+'#/account');await p.reload();await p.fill('input[name=email]',email);await p.getByRole('button',{name:'Continue'}).click();
    await p.fill('input[name=name]',name);await p.selectOption('select[name=type]','Owner-operator');await p.selectOption('select[name=funds]','$500K to $1M');await p.fill('input[name=maxPrice]','3,000,000');
    await p.check('input[value="SBA 7(a) loan"]');await p.check('input[value="Central Jersey"]');await p.selectOption('select[name=timeline]','Ready now');
    await p.fill('textarea[name=experience]','Twelve years as an HVAC service manager in Middlesex County, EPA 608 certified.');
    await p.getByRole('button',{name:'Save profile'}).click();await p.waitForTimeout(600);};
  await p.goto(U+'#/');await signUp('maria@buyer.test','Maria Lopez');await signUp('sam@buyer.test','Sam Lee');await as('');

  // The advisor has a draft listing with no workspace company.
  const number=await p.evaluate(async()=>{const {localBrokerStore}=await import('/lib/brokerStore.ts');const s=localBrokerStore({kind:'advisor',name:'Karan',canWrite:true});
    const id=await s.saveListing({headline:'Residential HVAC service company with steady maintenance base',region:'Central Jersey',focus:'Residential service & replacement',askingPrice:1800000,revenue:2500000,sde:480000,
      summary:'A residential service and replacement company with a steady base of maintenance agreements, a trained team of technicians and an owner ready to help with the transition.',
      reason:'Owner is retiring',highlights:['Hundreds of maintenance agreements','Trained technicians','Owner will stay for a transition period'],growth:[],confidential:{businessName:'Quillon Comfort Co',city:'Wayne',website:'',details:''}});
    return (await s.listing(id)).number;});
  await p.goto(U+'#advisor/listings');await p.waitForSelector('.adv-table');
  await p.locator('tr',{hasText:number}).getByRole('button',{name:'Edit'}).click();await p.waitForSelector('.adv-visibility');
  await p.getByRole('radio',{name:/Only buyers you invite/}).check();await p.waitForSelector('.adv-visibility label.on:has-text("Only buyers you invite")');
  await p.waitForSelector('.bm');assert.match(await p.innerText('.bm'),/This listing is private: only buyers you invite can see it/);
  await p.locator('.adv-listing-form').getByRole('button',{name:'Publish listing'}).click();await p.waitForSelector('text=Published. Only the buyers you invite can see it.');
  assert.match(await p.innerText('.adv-visibility'),/Only buyers you invite/);
  await p.getByRole('button',{name:'Invite Maria Lopez to see this listing'}).click();
  await p.locator('.bm li',{hasText:'Maria Lopez'}).getByText('Invited').waitFor();
  assert.equal(await p.getByRole('button',{name:'Invite Sam Lee to see this listing'}).count(),1,'Sam is not invited');
  await shot(p,'private-advisor-1440');await p.setViewportSize({width:390,height:844});await p.waitForTimeout(300);
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),390,'the advisor editor fits a phone');
  await p.setViewportSize({width:1440,height:900});

  // Signed out: not in the list, and the page says it is not available.
  await p.goto(U+'#/listings');await p.waitForSelector('.ks-plate');assert.ok(!(await p.innerText('main')).includes(number),'not listed for visitors');
  await p.goto(U+'#/listings/'+number);await p.waitForSelector('text=Listing not available');
  assert.match(await p.innerText('main'),/If Kalling shared a private listing with you, sign in with the email we wrote to\./);
  // Sam, not invited: same.
  await as('sam@buyer.test');await p.goto(U+'#/listings');await p.reload();await p.waitForSelector('.ks-plate');assert.ok(!(await p.innerText('main')).includes(number),'not listed for Sam');
  await p.goto(U+'#/listings/'+number);await p.waitForSelector('text=Listing not available');
  // Maria, invited: listed with a Private tag, and the page asks her to keep it to herself.
  await as('maria@buyer.test');await p.goto(U+'#/listings');await p.reload();await p.waitForSelector('.ks-plate');
  const plate=p.locator('.ks-plate',{hasText:'Residential HVAC service company with steady maintenance base'});
  await plate.getByText('Private',{exact:true}).waitFor();
  await p.goto(U+'#/listings/'+number);await p.waitForSelector('.ks-private-note');
  assert.equal(await p.innerText('.ks-private-note'),'Shared with you privately. This listing is not on the public site, so please keep it to yourself.');
  await p.setViewportSize({width:390,height:844});await p.waitForTimeout(300);
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),390,'the private listing page fits a phone');await shot(p,'private-buyer-390');
  assert.ok(!(await p.innerText('main')).includes('--'));
  assert.deepEqual(errs,[]);console.log('private listings: passed');await b.close();})().catch(e=>{console.error(e);process.exit(1);});
