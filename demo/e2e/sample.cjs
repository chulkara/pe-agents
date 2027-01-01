// One-tap sample: /sample opens Pat Russo's fictional portal on a phone, saves nothing, and Start over resets it.
const {chromium,devices}=require('playwright');const assert=require('node:assert/strict');
const BASE=process.env.BASE||'http://127.0.0.1:4173/',OUT=process.argv[2];
(async()=>{const b=await chromium.launch();const p=await b.newPage({...devices['iPhone 13']});const errs=[];p.on('pageerror',e=>errs.push(e.message));
  // Dec 15: the portal opens on Home with one next step; the estimate is on the Your business page.
  await p.goto(BASE+'sample');await p.waitForSelector('.oh-next');
  assert.equal(await p.evaluate(()=>scrollY),0,'opens at the top');
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),390,'no sideways scroll');
  const home=p.locator('.oh');assert.match(await home.innerText(),/Step 2 of 5: Meeting buyers\./);
  assert.match(await home.innerText(),/Your business\nWorth about \$1\.15M to \$1\.52M today/);
  assert.doesNotMatch(await p.innerText('body'),/execution transaction|Fictional browser demo/i,'no transaction jargon before a buyer is chosen');
  assert.match(await home.locator('.oh-next h2').innerText(),/Send your year-to-date financials for 2026/);
  await home.getByRole('button',{name:'Upload it'}).click();await p.waitForTimeout(700);
  assert.equal(await p.locator('.pp-body').getAttribute('data-page'),'documents','the button opens the Documents page');
  const req=p.locator('.portal-request',{hasText:'Year-to-date financials for 2026'}).first();
  assert.ok(await req.evaluate(e=>{const r=e.getBoundingClientRect();return r.top<innerHeight&&r.bottom>0;}),'the request is on screen');
  assert.match(await req.getAttribute('class'),/open/,'and open');
  const H=require('./helpers.cjs');
  await H.ownerPage(p,'Your business');await p.waitForSelector('#portal-sale-ready');
  assert.match(await p.innerText('#portal-sale-ready'),/master HVACR license is only in your name/);
  assert.match(await p.innerText('#portal-sale-ready'),/9 buyers in Kalling’s directory fit your business today, 4 of them strongly: 4 owner-operators, 3 HVAC companies and 2 search funds\./);
  // Review of #107: the largest text and an unsent message, kept in memory only.
  await p.locator('.pp-size button').nth(2).click();
  await H.ownerPage(p,'Messages');
  await p.locator('#portal-messages textarea').fill('A draft I have not sent yet.');
  await H.ownerPage(p,'Documents');await H.ownerPage(p,'Messages');
  assert.equal(await p.locator('#portal-messages textarea').inputValue(),'A draft I have not sent yet.','an unsent message survives switching pages');
  const msgs=p.locator('#portal-messages');await msgs.locator('textarea').fill('Is the license really the biggest thing?');await msgs.getByRole('button',{name:'Send',exact:true}).click();
  await p.getByText('Is the license really the biggest thing?').waitFor();
  assert.equal(await p.locator('#portal-messages textarea').inputValue(),'','sending clears the draft');
  assert.deepEqual(await p.evaluate(()=>[...Object.keys(localStorage),...Object.keys(sessionStorage)]),[],'nothing saved in the browser, not even the page or text size');
  await H.ownerPage(p,'Documents');
  // The new design on the owner's phone: add-someone expanders are tappable pills with no browser triangle,
  // the buyer-fit link sits on one line with its sentence or wraps cleanly, and no black rules divide sections.
  const adds=await p.evaluate(()=>[...document.querySelectorAll('.pro-add>summary')].map(s=>{const c=getComputedStyle(s),r=s.getBoundingClientRect();return {text:s.textContent.trim(),h:r.height,radius:parseFloat(c.borderTopLeftRadius),list:c.display};}));
  assert.equal(adds.length,2,'staff and CPA expanders are shown');
  for(const a of adds){assert.ok(a.h>=44&&a.radius>=20&&a.list!=='list-item',a.text+' reads as a pill button');}
  const black=await p.evaluate(()=>[...document.querySelectorAll('.portal-shell *:not(button):not(a):not(.btn)')].filter(e=>{const c=getComputedStyle(e);return ['Top','Bottom'].some(s=>c['border'+s+'Width']==='1px'&&c['border'+s+'Color']==='rgb(0, 0, 0)');}).map(e=>e.className).slice(0,5));
  assert.deepEqual(black,[],'no black rules between owner sections');
  if(OUT)await p.screenshot({path:OUT+'/sample.png'});
  await p.getByRole('button',{name:'Start over'}).click();await p.waitForSelector('.pp-body');await H.ownerPage(p,'Messages');
  assert.equal(await p.getByText('Is the license really the biggest thing?').count(),0,'Start over resets');
  assert.equal(await p.locator('.pp-size button').nth(0).getAttribute('aria-pressed'),'true','Start over resets the text size');
  await p.getByRole('button',{name:'Start over'}).click();await p.waitForSelector('.pp-body[data-page]');
  assert.equal(await p.locator('.pp-body').getAttribute('data-page'),'home','Start over opens on Home');
  assert.deepEqual(await p.evaluate(()=>[...Object.keys(localStorage),...Object.keys(sessionStorage)]),[]);
  // The public pages an owner reads first, on a phone: plain words and footer links big enough to tap.
  const sp=await b.newPage({...devices['iPhone 13']});sp.on('pageerror',e=>errs.push(e.message));
  await sp.addInitScript(()=>{localStorage.setItem('kalling-marketplace-demo-v1','true');localStorage.setItem('kalling-cloud-disconnected-v1','true');});
  await sp.goto(BASE);await sp.waitForSelector('.kf');const home2=await sp.innerText('body');
  assert.doesNotMatch(home2,/Under NDA|Signed NDA,/,'owner sections of the home page use plain words');
  const small=await sp.evaluate(()=>[...document.querySelectorAll('.ks-footer a')].filter(a=>a.getBoundingClientRect().height<40).map(a=>a.textContent));
  assert.deepEqual(small,[],'footer links are at least 40px tall');
  await sp.goto(BASE+'sell');await sp.getByRole('heading',{name:'Selling your HVAC company'}).waitFor();assert.match(await sp.innerText('.ks-portal-mock'),/Signed confidentiality agreement/);assert.doesNotMatch(await sp.innerText('body'),/\bNDAs?\b/,'the selling guide says confidentiality agreement');
  assert.equal(await sp.evaluate(()=>document.documentElement.scrollWidth),390,'no sideways scroll on the selling guide');
  // The buying guide's five steps are tabs (Karan, Dec 1, Mollie's layout): five in order, and the page never scrolls sideways.
  await sp.goto(BASE+'buy');await sp.getByRole('heading',{name:'Buying an HVAC company'}).waitFor();
  {const r=await sp.evaluate(()=>({tabs:[...document.querySelectorAll('.kb3-tabs [role=tab]')].map(e=>e.textContent),wide:document.documentElement.scrollWidth}));
   assert.deepEqual(r,{tabs:['1Profile','2Sign','3Approval','4Review','5Close'],wide:390},'the buying guide steps are five tabs in order at 390px');
   // License and financing stay headings for screen-reader navigation.
   assert.deepEqual(await sp.locator('.kb3-tools h3').allInnerTexts(),['Read a company in a minute','Come to the lender ready','Know who holds the license','Hear when a company fits'],'the buying facts keep their headings');}
  // The smallest phones still in use: the longer confidentiality badge must wrap, not widen the page (Codex review of #41).
  await sp.setViewportSize({width:320,height:640});await sp.goto(BASE);await sp.waitForSelector('.kf');
  assert.equal(await sp.evaluate(()=>document.documentElement.scrollWidth),320,'no sideways scroll on the home page at 320px');
  // Once visible, the floating valuation pill fits inside a 320px screen (Codex review of #43).
  await sp.mouse.wheel(0,1800);await sp.waitForFunction(()=>document.querySelector('.kh-pill')?.classList.contains('on'));
  const pill=await sp.evaluate(()=>{const c=document.querySelector('.kh-pill').getBoundingClientRect();return [c.left,c.right];});
  assert.ok(pill[0]>=0&&pill[1]<=320,'the floating pill is not cut off at 320px');
  // At the bottom of the page the pill is gone, so it never covers the footer's disclaimer (Codex review 2 of #43).
  await sp.evaluate(()=>scrollTo(0,document.documentElement.scrollHeight));await sp.waitForFunction(()=>!document.querySelector('.kh-pill').classList.contains('on'));
  // On tablets the portal's state chips must not cover the phone preview (Codex review of #43).
  for(const width of [768,1024,1440]){await sp.setViewportSize({width,height:900});await sp.goto(BASE+'sell');await sp.waitForSelector('.kh-device');
    const hits=await sp.evaluate(()=>{const d=document.querySelector('.kh-device').getBoundingClientRect();return [...document.querySelectorAll('.kh-chips li')].filter(li=>{const c=li.getBoundingClientRect();return !(c.right<=d.left||c.left>=d.right||c.bottom<=d.top||c.top>=d.bottom);}).length;});
    assert.equal(hits,0,`no chip covers the phone preview at ${width}px`);}
  // The home page's photographs: every one loads once scrolled to, is decorative (empty alt), and is a small WebP.
  // In the split hero (Dec 31) the headline column is narrower: three lines at 1440px by design,
  // ending with the turning word.
  {await sp.setViewportSize({width:1440,height:900});await sp.goto(BASE);await sp.waitForSelector('.kh-title');
   const lines=await sp.evaluate(()=>{const h=document.querySelector('.kh-title');return Math.round(h.getBoundingClientRect().height/parseFloat(getComputedStyle(h).lineHeight));});
   assert.equal(lines,3,'the headline is its two lines plus the turning word at 1440px');
   // The whole hero, facts strip included, fits the first screen on laptops and phones (Karan, Nov 29).
   for(const [w,h] of [[1280,720],[1440,900],[390,844],[430,667],[375,667],[360,640],[320,768],[320,720],[320,640],[320,568]]){await sp.setViewportSize({width:w,height:h});await sp.goto(BASE);await sp.waitForSelector('.kh-facts');await sp.waitForTimeout(300);
     const bottom=await sp.evaluate(()=>document.querySelector('.kh-facts').getBoundingClientRect().bottom);assert.ok(bottom<=h,`the hero fits one screen at ${w}x${h} (ends at ${Math.round(bottom)}px)`);
     // The AI cards: the scroller is a labelled list you can Tab to, the dots and the pause button are big enough to tap.
     const rail=await sp.evaluate(()=>{const r=document.querySelector('.kc-rail');const tall=b=>b.getBoundingClientRect().height>=44;return {tab:r.tabIndex,role:r.getAttribute('role'),label:!!r.getAttribute('aria-label'),dots:[...document.querySelectorAll('.kc-dot')].filter(tall).length,pause:tall(document.querySelector('.kc-play'))};});
     assert.deepEqual(rail,{tab:0,role:'list',label:true,dots:6,pause:true},`the AI cards work by keyboard and touch at ${w}px`);}
   await sp.setViewportSize({width:1440,height:900});await sp.goto(BASE);await sp.waitForSelector('.kh-title');
   const H=await sp.evaluate(()=>document.documentElement.scrollHeight);for(let y=0;y<H;y+=600){await sp.evaluate(y=>scrollTo(0,y),y);await sp.waitForTimeout(60);}
   await sp.waitForFunction(()=>[...document.querySelectorAll('.kh img')].every(i=>i.complete&&i.naturalWidth>0),null,{timeout:10000});
   const imgs=await sp.evaluate(()=>[...document.querySelectorAll('.kh img')].map(i=>({alt:i.getAttribute('alt'),src:i.currentSrc})));
   assert.ok(imgs.length>=3,'three photographs on the home page');for(const i of imgs){assert.equal(i.alt,'',i.src+' is decorative');assert.match(i.src,/\.webp/,i.src+' is WebP');}
   const big=await sp.evaluate(async srcs=>{const out=[];for(const s of srcs){const r=await fetch(s);const n=(await r.arrayBuffer()).byteLength;if(n>260*1024)out.push(s+' '+n);}return out;},imgs.map(i=>i.src));
   assert.deepEqual(big,[],'no home photograph over 260 KB');}
  // The AI cards rotate on their own, stop when paused, and a dot jumps straight to its card (WCAG 2.2.2).
  {await sp.setViewportSize({width:1440,height:900});await sp.goto(BASE);await sp.waitForSelector('.kc-rail');
   await sp.evaluate(()=>document.querySelector('.kc-rail').scrollIntoView({block:'center'}));await sp.mouse.move(5,5);
   await sp.waitForFunction(()=>document.querySelectorAll('.kc-rail>li')[1].getAttribute('aria-current')==='true',null,{timeout:9000});
   await sp.getByRole('button',{name:'Pause the rotating features'}).click();const held=await sp.evaluate(()=>[...document.querySelectorAll('.kc-rail>li')].findIndex(l=>l.getAttribute('aria-current')));
   await sp.mouse.move(5,5);await sp.waitForTimeout(7000);
   assert.equal(await sp.evaluate(()=>[...document.querySelectorAll('.kc-rail>li')].findIndex(l=>l.getAttribute('aria-current'))),held,'paused cards stay put');
   await sp.getByRole('button',{name:'Show Answers with the page'}).click();
   assert.equal(await sp.locator('.kc-rail>li[aria-current]').innerText().then(t=>/Answers with the page/.test(t)),true,'a dot shows its card');
   assert.equal(await sp.getByRole('button',{name:'Play the rotating features'}).count(),1,'choosing a card pauses the rotation');}
  // The top bar: Owners and Buyers open by keyboard, list their pages, and Escape closes and returns focus.
  {await sp.setViewportSize({width:1440,height:900});await sp.goto(BASE);const btn=sp.getByRole('button',{name:'Owners'});
   await btn.focus();await sp.keyboard.press('Enter');assert.equal(await btn.getAttribute('aria-expanded'),'true','Owners opens');
   assert.match(await sp.locator('.ks-navpanel:visible').innerText(),/Sell your business[\s\S]*Free valuation/);
   const x=await sp.evaluate(()=>{const b=document.querySelector('.ks-header .ks-logo').getBoundingClientRect();return Math.abs((b.left+b.right)/2-innerWidth/2);});assert.ok(x<40,'the menu sits in the middle of the top bar');
   await sp.keyboard.press('Escape');assert.equal(await btn.getAttribute('aria-expanded'),'false','Escape closes it');
   assert.equal(await sp.evaluate(()=>document.activeElement.textContent.trim()),'Owners','focus goes back to the button');
   await sp.setViewportSize({width:390,height:844});await sp.goto(BASE);await sp.getByRole('button',{name:/Menu/}).click();
   const sheet=await sp.evaluate(()=>document.querySelector('.ks-sheet').getBoundingClientRect().height);assert.ok(sheet>400,'the phone menu fills the screen');
   assert.match(await sp.innerText('.ks-sheet'),/Owners[\s\S]*Buyers/i);}
  // The phone menu behaves like a dialog (Codex review 2 of #48): Tab stays in the header, Escape closes it and
  // returns focus, a link to the page already shown still closes it, and widening to desktop closes it and frees scrolling.
  {const mp=await b.newPage({viewport:{width:390,height:700}});mp.on('pageerror',e=>errs.push(e.message));
   await mp.addInitScript(()=>{localStorage.setItem('kalling-marketplace-demo-v1','true');localStorage.setItem('kalling-cloud-disconnected-v1','true');});
   const cur=()=>mp.evaluate(()=>({inHeader:!!document.activeElement?.closest('.ks-header'),open:!document.querySelector('.ks-sheet').hidden,lock:document.body.style.overflow}));
   for(const w of [320,390]){await mp.setViewportSize({width:w,height:700});await mp.goto(BASE);const menu=mp.getByRole('button',{name:/Menu/});await menu.click();
     await mp.locator('.ks-sheet .ks-pill').focus();await mp.keyboard.press('Tab');assert.equal((await cur()).inHeader,true,`Tab from the last menu link stays in the menu at ${w}px`);
     await mp.keyboard.press('Shift+Tab');assert.equal((await cur()).inHeader,true,`Shift+Tab stays in the menu at ${w}px`);
     await mp.keyboard.press('Escape');assert.deepEqual(await cur(),{inHeader:true,open:false,lock:''},`Escape closes the menu at ${w}px`);
     assert.equal(await mp.evaluate(()=>document.activeElement.classList.contains('ks-menu')),true,'focus returns to the Menu button');}
   await mp.goto(BASE+'listings');await mp.locator('a[href^="/listings/"]').first().click();await mp.waitForFunction(()=>/\/listings\/./.test(location.pathname));
   await mp.getByRole('button',{name:/Menu/}).click();await mp.locator('.ks-sheet').getByRole('link',{name:'The marketplace'}).click();await mp.waitForFunction(()=>location.pathname==='/listings');
   assert.equal((await cur()).open,false,'choosing Companies for sale from a listing closes the menu');
   await mp.goto(BASE);await mp.getByRole('button',{name:/Menu/}).click();await mp.locator('.ks-header .ks-logo').click();await mp.waitForTimeout(200);
   assert.deepEqual(await cur().then(c=>[c.open,c.lock]),[false,''],'the logo closes the menu on the home page too');
   await mp.getByRole('button',{name:/Menu/}).click();await mp.setViewportSize({width:1200,height:800});await mp.waitForTimeout(200);
   assert.deepEqual(await cur().then(c=>[c.open,c.lock]),[false,''],'widening to desktop closes the menu and frees scrolling');await mp.close();}
  // The AI cards (Codex review 2 of #48): focus inside holds them even after the pointer leaves, they resume when the tab
  // comes back, a dot chosen right after a scroll stays chosen, every dot is at least 24px wide, and Play works with reduced motion.
  {const at=()=>sp.evaluate(()=>[...document.querySelectorAll('.kc-rail>li')].findIndex(l=>l.getAttribute('aria-current')));
   await sp.setViewportSize({width:1440,height:900});await sp.goto(BASE);await sp.reload();await sp.waitForSelector('.kc-rail');
   await sp.evaluate(()=>document.querySelector('.kc-rail').scrollIntoView({block:'center'}));
   assert.equal(await sp.getByRole('button',{name:'Pause the rotating features'}).count(),1,'the cards start rotating on a fresh page');
   const narrow=await sp.evaluate(()=>[...document.querySelectorAll('.kc-dot')].filter(d=>d.getBoundingClientRect().width<24).length);assert.equal(narrow,0,'every dot is at least 24px wide');
   await sp.locator('.kc-rail').hover();await sp.locator('.kc-rail').focus();await sp.mouse.move(5,5);const a0=await at();await sp.waitForTimeout(7500);
   assert.equal(await at(),a0,'keyboard focus inside holds the cards after the pointer leaves');
   await sp.evaluate(()=>document.activeElement.blur());
   await sp.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'));});
   const a1=await at();await sp.waitForTimeout(7000);assert.equal(await at(),a1,'a hidden tab holds the cards');
   await sp.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>false});document.dispatchEvent(new Event('visibilitychange'));});
   await sp.waitForFunction(a=>[...document.querySelectorAll('.kc-rail>li')].findIndex(l=>l.getAttribute('aria-current'))!==a,a1,{timeout:9000});
   await sp.evaluate(()=>document.querySelector('.kc-rail').scrollBy({left:300}));await sp.getByRole('button',{name:'Show Private by design'}).click();await sp.mouse.move(5,5);await sp.waitForTimeout(1500);
   assert.equal(await at(),5,'a dot chosen just after scrolling stays chosen');
   const rm=await b.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});rm.on('pageerror',e=>errs.push(e.message));
   await rm.addInitScript(()=>localStorage.setItem('kalling-marketplace-demo-v1','true'));
   await rm.goto(BASE);await rm.waitForSelector('.kc-rail');await rm.evaluate(()=>document.querySelector('.kc-rail').scrollIntoView({block:'center'}));
   await rm.waitForTimeout(7000);assert.equal(await rm.evaluate(()=>[...document.querySelectorAll('.kc-rail>li')].findIndex(l=>l.getAttribute('aria-current'))),0,'with reduced motion the cards do not move by themselves');
   // The pointer stays on Play: rotation still starts (Codex review 3 of #48).
   await rm.getByRole('button',{name:'Play the rotating features'}).click();
   await rm.waitForFunction(()=>document.querySelectorAll('.kc-rail>li')[1].getAttribute('aria-current')==='true',null,{timeout:12000});await rm.close();}
  // The logo has a name wherever it is shown on its own, including the big footer logo, and the tab icon is the round mark.
  {await p.addInitScript(()=>localStorage.setItem('kalling-marketplace-demo-v1','true'));await p.goto(BASE);await p.waitForSelector('.ks-brandband');
   const named=await p.evaluate(()=>[...document.querySelectorAll('.ks-header .k-logo,.ks-brandband [role=\"img\"]')].map(e=>{const named=e.getAttribute('role')==='img'&&e.getAttribute('aria-label')==='Kalling',hidden=!!e.closest('[aria-hidden="true"]'),inNamedLink=!!e.closest('a[aria-label]');return named&&!hidden||inNamedLink;}));
   assert.ok(named.length>=2&&named.every(Boolean),'the header and footer logos have an accessible name');
   const icon=await p.evaluate(async()=>{const l=document.querySelector('link[rel~="icon"]');return l?await (await fetch(l.href)).text():'';});
   assert.match(icon,/#343D68/i,'the tab icon is the dark blue mark');}
  // The guides' photographs (Karan, Nov 30): selling has the street (confidentiality) and the horizon (closing call),
  // buying has the condensers (first screen), the two groups from above (how buying works, Dec 1) and the office (closing call). Each loads, is decorative, is a WebP of 260 KB or less, and fits the screen.
  for(const [u,want] of [['sell',['street','horizon']],['buy',['condensers','crowd','cafe','office']]])for(const w of [1440,390]){
    await sp.setViewportSize({width:w,height:900});await sp.goto(BASE+u);await sp.reload();await sp.waitForSelector('.kh-end');
    const H=await sp.evaluate(()=>document.documentElement.scrollHeight);for(let y=0;y<H;y+=600){await sp.evaluate(y=>scrollTo(0,y),y);await sp.waitForTimeout(50);}
    await sp.waitForFunction(()=>[...document.querySelectorAll('.kh img')].every(i=>i.complete&&i.naturalWidth>0),null,{timeout:10000});
    const imgs=await sp.evaluate(()=>[...document.querySelectorAll('.kh img')].map(i=>({alt:i.getAttribute('alt'),src:i.currentSrc,right:i.getBoundingClientRect().right,rail:!!i.closest('.kb2-plates')})));
    for(const name of want)assert.ok(imgs.some(i=>i.src.includes(name)),`${u} shows the ${name} photograph at ${w}px`);
    // Cards in the For sale now rail scroll sideways by design (like typography.cjs's .kb2-plates rule), so only
    // their weight and alt are held here; the page itself still may not scroll sideways, asserted below.
    for(const i of imgs){assert.equal(i.alt,'',i.src+' is decorative');assert.match(i.src,/\.webp/);if(!i.rail)assert.ok(i.right<=w+1,i.src+' fits the screen');}
    const big=await sp.evaluate(async s=>{const o=[];for(const x of s){const n=(await (await fetch(x)).arrayBuffer()).byteLength;if(n>260*1024)o.push(x+' '+n);}return o;},imgs.map(i=>i.src));
    assert.deepEqual(big,[],`no photograph over 260 KB on ${u}`);
    assert.equal(await sp.evaluate(()=>document.documentElement.scrollWidth),w,`no sideways scroll on ${u} at ${w}px`);}
  // Words over a closing photo keep WCAG contrast (Codex review of #52): body text 4.5:1 and the headline 3:1 against
  // every sampled pixel behind them, at 320, 390 and 1440, on the home page and both guides.
  const contrast=async(pg,sel)=>{await pg.evaluate(s=>document.querySelector(s).scrollIntoView({block:'center'}),sel);await pg.waitForTimeout(300);
    const r=await pg.evaluate(s=>{const e=document.querySelector(s);e.dataset.fg=getComputedStyle(e).color;e.style.setProperty('color','transparent','important');return e.getBoundingClientRect().toJSON();},sel);
    const png=await pg.screenshot({clip:{x:r.left,y:r.top,width:r.width,height:r.height}});const fg=await pg.evaluate(s=>{const e=document.querySelector(s);e.style.removeProperty('color');return e.dataset.fg;},sel);
    return pg.evaluate(async([b64,fg])=>{const img=new Image();img.src='data:image/png;base64,'+b64;await img.decode();const c=document.createElement('canvas');c.width=img.width;c.height=img.height;const x=c.getContext('2d');x.drawImage(img,0,0);const d=x.getImageData(0,0,c.width,c.height).data;
      const m=fg.match(/[\d.]+/g).map(Number),a=m[3]??1,lin=v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)},L=(r,g,b)=>.2126*lin(r)+.7152*lin(g)+.0722*lin(b);let min=99;
      for(let i=0;i<d.length;i+=16){const t=[0,1,2].map(k=>m[k]*a+d[i+k]*(1-a)),p=L(...t),q=L(d[i],d[i+1],d[i+2]);min=Math.min(min,(Math.max(p,q)+.05)/(Math.min(p,q)+.05));}return min;},[png.toString('base64'),fg]);};
  for(const u of ['','sell','buy'])for(const w of [320,390,1440]){await sp.setViewportSize({width:w,height:800});await sp.goto(BASE+u);await sp.reload();await sp.waitForSelector('.kh-end img');
    await sp.evaluate(()=>document.querySelector('.kh-end').scrollIntoView({block:'center'}));await sp.waitForFunction(()=>{const i=document.querySelector('.kh-end img');return i.complete&&i.naturalWidth>0;});
    const p=await contrast(sp,'.kh-end-body p'),h=await contrast(sp,'.kh-end-body h2');
    assert.ok(p>=4.5,`closing text contrast on ${u} at ${w}px is ${p.toFixed(2)}:1`);assert.ok(h>=3,`closing headline contrast on ${u} at ${w}px is ${h.toFixed(2)}:1`);}
  // Sign in serves both sides (Karan, Nov 30): the header menu lists owners and buyers, and Owners opens the owner
  // portal's sign-in (in this fictional demo, the local one rather than a dead end).
  {await sp.setViewportSize({width:1440,height:900});await sp.goto(BASE);await sp.reload();const btn=sp.getByRole('button',{name:'Sign in'});await btn.click();
   assert.match(await sp.locator('#ks-nav-signin').innerText(),/Owners[\s\S]*Buyers/);
   await sp.locator('#ks-nav-signin').getByRole('link',{name:/Owners/}).click();await sp.waitForSelector('.portal-gate');
   assert.match(await sp.innerText('.portal-gate'),/Enter the email address|Sign in/i,'owners reach a sign-in, not a dead end');
   await sp.setViewportSize({width:390,height:844});await sp.goto(BASE);await sp.waitForSelector('.kh-title');await sp.getByRole('button',{name:/Menu/}).click();
   assert.match(await sp.innerText('.ks-sheet'),/Owner portal[\s\S]*Buyer account/,'the phone menu offers both sign-ins');}
  assert.deepEqual(errs,[]);console.log('sample: passed');await b.close();})().catch(e=>{console.error(e);process.exit(1);});
