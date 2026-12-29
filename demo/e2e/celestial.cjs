// Kalling's look (Karan, Nov 30): the earlier design on Morning Ivory, with Navy dark panels, Sapphire actions, Wine offers and
// promise, a Golden Olive mission block, and the Celestial button interaction rule. Checks the exact colours, the button interaction rule and contrast on the key surfaces,
// checked on what the browser really renders, on a laptop and a phone, public site, owner portal and advisor workspace.
// Solid buttons: dark at rest, darker on hover, darker again while pressed, back to rest after release. Selected
// controls stay dark, hover included. Outline and transparent controls never fill. Disabled is one neutral style.
const {chromium,devices}=require('playwright');const assert=require('node:assert/strict');
const BASE=process.env.BASE||'http://127.0.0.1:4173/';
const init=()=>{localStorage.setItem('kalling-marketplace-demo-v1','true');localStorage.setItem('kalling-cloud-disconnected-v1','true');};
const hex=c=>{const m=c.match(/[\d.]+/g).map(Number);return m[3]===0?'transparent':'#'+m.slice(0,3).map(v=>Math.round(v).toString(16).padStart(2,'0')).join('').toUpperCase();};
const bg=(p,sel)=>p.evaluate(s=>getComputedStyle(document.querySelector(s)).backgroundColor,sel).then(hex);
const lum=h=>{const v=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255).map(c=>c<=.03928?c/12.92:((c+.055)/1.055)**2.4);return .2126*v[0]+.7152*v[1]+.0722*v[2];};
const ratio=(a,b)=>{const [x,y]=[lum(a),lum(b)].sort((m,n)=>m-n);return (y+.05)/(x+.05);};
(async()=>{const b=await chromium.launch(),errs=[];
  const open=async(u,opts={})=>{const ctx=await b.newContext({viewport:{width:1440,height:900},...opts});await ctx.addInitScript(init);const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));await p.goto(BASE+u);await p.waitForTimeout(900);return p;};

  {// The aurora brand colours are the tokens, exactly (Karan, Dec 29; navy and wine both resolve to Twilight Navy)
   const p=await open('');const t=await p.evaluate(()=>{const c=getComputedStyle(document.documentElement);return ['porcelain','navy','indigo','wine','golden-olive','olive-light'].map(n=>c.getPropertyValue('--k-'+n).trim().toUpperCase());});
   assert.deepEqual(t,['#F7F5ED','#343D68','#405FFA','#343D68','#9DAE70','#9DAE70'],'the brand colours');
   assert.equal(await p.evaluate(()=>getComputedStyle(document.querySelector('.ks')).backgroundColor).then(hex),'#F7F5ED','the page is Morning Ivory');
   // On desktop the header already offers "Value my company", so the floating pill never appears over the page
   await p.evaluate(()=>scrollTo(0,2600));await p.waitForTimeout(300);assert.equal(await p.evaluate(()=>getComputedStyle(document.querySelector('.kh-pill')).display),'none','no floating pill on desktop');await p.evaluate(()=>scrollTo(0,0));
   // The old plum, sand and periwinkle are gone from what renders
   const old=await p.evaluate(()=>{const bad=['rgb(61, 21, 52)','rgb(255, 244, 235)','rgb(246, 224, 182)','rgb(62, 75, 142)'];return [...document.querySelectorAll('body *')].filter(e=>{const c=getComputedStyle(e);return bad.includes(c.backgroundColor)||bad.includes(c.color);}).map(e=>e.className).slice(0,5);});
   assert.deepEqual(old,[],'no old plum, peach, sand or french blue on the home page');

   // Primary button: rest, hover, pressed, back to rest
   const btn='.kh-actions .ks-btn-primary';const box=await p.locator(btn).first().boundingBox();
   assert.equal(await bg(p,btn),'#FFFFFF','on the sapphire hero the primary rests white');
   await p.mouse.move(box.x+box.width/2,box.y+box.height/2);await p.waitForTimeout(250);assert.equal(await bg(p,btn),'#F7F5ED','hover shades to ivory - darker, never lighter');
   await p.mouse.down();await p.waitForTimeout(250);assert.equal(await bg(p,btn),'#ECE9DE','pressed darkens further');
   await p.mouse.move(5,5);await p.mouse.up();await p.waitForTimeout(250);assert.equal(await bg(p,btn),'#FFFFFF','released, it returns to its rest');
   // The shared sapphire primary (checked on /buy, away from the hero exception): rest, hover, pressed
   {const p2=await open('buy');await p2.waitForSelector('.kh-actions .ks-btn-primary');
    const sb='.kh-actions .ks-btn-primary';const sbox=await p2.locator(sb).first().boundingBox();
    assert.equal(await bg(p2,sb),'#405FFA','the shared primary rests Sapphire');
    await p2.mouse.move(sbox.x+sbox.width/2,sbox.y+sbox.height/2);await p2.waitForTimeout(250);assert.equal(await bg(p2,sb),'#3550E0','hover darkens');
    await p2.mouse.down();await p2.waitForTimeout(250);assert.equal(await bg(p2,sb),'#2B43C4','pressed darkens further');
    await p2.mouse.move(5,5);await p2.mouse.up();await p2.waitForTimeout(250);assert.equal(await bg(p2,sb),'#405FFA','released, it returns to its dark rest, not lighter');
    await p2.close();}
   // Outline button never fills
   const out='.kh-actions .ks-btn:not(.ks-btn-primary)';const ob=await p.locator(out).first().boundingBox();
   assert.equal(await bg(p,out),'transparent','outline at rest is transparent');
   await p.mouse.move(ob.x+ob.width/2,ob.y+ob.height/2);await p.waitForTimeout(250);assert.equal(await bg(p,out),'transparent','outline stays transparent on hover');
   // Play and pause are Petrol, darker on hover
   await p.evaluate(()=>document.querySelector('.kf').scrollIntoView({block:'center'}));const pb=await p.locator('.kf .kf-play').boundingBox();
   await p.mouse.move(5,5);await p.waitForTimeout(200);assert.equal(await bg(p,'.kf .kf-play'),'#343D68','play at rest is the dark blue');
   await p.mouse.move(pb.x+pb.width/2,pb.y+pb.height/2);await p.waitForTimeout(250);assert.equal(await bg(p,'.kf .kf-play'),'#2C3458','play hover darkens');
   // Keyboard focus is visible: a 2px Sapphire ring
   await p.evaluate(()=>scrollTo(0,0));await p.keyboard.press('Tab');let ring;for(let i=0;i<12;i++){ring=await p.evaluate(()=>{const e=document.activeElement,c=getComputedStyle(e);return {cls:e.className,style:c.outlineStyle,w:c.outlineWidth};});if(/ks-btn-primary/.test(ring.cls))break;await p.keyboard.press('Tab');}
   assert.equal(ring.style,'solid');assert.equal(ring.w,'2px','focus ring on the primary button');
   // Disabled: one neutral style
   const dis=await p.evaluate(()=>{const x=document.querySelector('.kh-actions .ks-btn-primary').cloneNode(true);x.setAttribute('aria-disabled','true');document.body.append(x);return getComputedStyle(x).backgroundColor;}).then(hex);
   assert.equal(dis,'#E6E4DB','disabled buttons are neutral');
   // The promise and the offers panel are Wine, and their buttons blue
   assert.equal(await p.evaluate(()=>getComputedStyle(document.querySelector('.kw-new')).backgroundColor).then(hex),'#343D68','selling with Kalling is Wine');
   assert.equal(await bg(p,'.kw-review'),'#405FFA','its offer buttons are Sapphire');
   assert.equal(await bg(p,'.kh-promise .ks-btn'),'#405FFA','the promise button is Sapphire');
   assert.equal(await p.evaluate(()=>getComputedStyle(document.querySelector('.kh-mission-statement')).backgroundColor).then(hex),'#9DAE70','the mission block is Golden Olive');
   // Contrast on the brand surfaces: solid colours behind real text
   const surfaces=await p.evaluate(()=>{const parse=x=>{const m=x.match(/[\d.]+/g).map(Number);return [m[0],m[1],m[2],m[3]??1];};
     // The colour behind the text: every background layer from the element up, composited over the first opaque one
     const pick=(s,t)=>{const e=document.querySelector(s),c=getComputedStyle(e);const layers=[];let n=e;while(n){const b=parse(getComputedStyle(n).backgroundColor);if(b[3]>0)layers.push(b);if(b[3]>=1)break;n=n.parentElement;}
       let out=[255,255,255];for(const l of layers.reverse())out=out.map((v,i)=>l[i]*l[3]+v*(1-l[3]));return [t,c.color,`rgb(${out.map(Math.round).join(', ')})`];};
     return [pick('.kh-mission h2','mission on Golden Olive'),pick('.kw-new h3','offers panel on Wine'),pick('.kf-hub-tile b','advisor and AI on Navy'),pick('.kw-offer dd','offer figures on white'),pick('.kh-lede','lede on Morning Ivory'),pick('.kf-company dt','labels on white'),pick('.kh-value-text p','estimate words on Golden Olive'),pick('.kh-actions .ks-btn-primary','button label on Sapphire')];});
   for(const [t,fg,bgc] of surfaces){const r=ratio(hex(fg),hex(bgc)),min=/mission/.test(t)?3:4.5;/* the mission is a large headline: AA large text is 3:1 */assert.ok(r>=min,`${t}: ${r.toFixed(2)}:1`);console.log(`  contrast ${t}: ${r.toFixed(2)}:1`);}
   await p.context().close();}

  {// Selected controls stay dark: the state picker on the listings page
   const p=await open('listings');const sel='.ks-seg label:has(input:checked)';
   assert.equal(await bg(p,sel),'#2F47D1','the chosen state is dark Sapphire');
   const nj=p.locator('.ks-seg label').nth(1);await nj.click();await p.waitForTimeout(250);
   assert.equal(await bg(p,sel),'#2F47D1','a newly chosen state is dark');const nb=await nj.boundingBox();
   await p.mouse.move(nb.x+nb.width/2,nb.y+nb.height/2);await p.waitForTimeout(250);assert.equal(await bg(p,sel),'#2F47D1','still dark on hover');
   assert.equal(await p.evaluate(()=>getComputedStyle(document.querySelector('.ks-seg label:not(:has(input:checked))')).backgroundColor).then(hex),'transparent','other choices keep the surface');
   await p.context().close();}

  {// The advisor workspace: the current section stays dark, on hover too
   const p=await open('#advisor/listings');const a='.nav-item.active';
   assert.equal(await bg(p,a),'#272E4F','current section is a darker blue on the sidebar');const ab=await p.locator(a).boundingBox();
   await p.mouse.move(ab.x+ab.width/2,ab.y+ab.height/2);await p.waitForTimeout(250);assert.equal(await bg(p,a),'#272E4F','and stays dark on hover');
   assert.equal(await p.evaluate(()=>getComputedStyle(document.querySelector('.sidebar')).backgroundColor).then(hex),'#343D68','the sidebar is the dark blue');
   await p.context().close();}

  {// The owner portal (Dec 15 redesign for older owners): Morning Ivory page, the next step on a white card framed in Sapphire,
   // with black words on white for the strongest contrast, and an Sapphire action.
   const p=await open('#sample');await p.waitForSelector('.oh-next',{timeout:8000});
   assert.equal(await bg(p,'.portal-page'),'#F7F5ED','portal page is Morning Ivory');
   assert.equal(await bg(p,'.oh-next'),'#FFFFFF','the next step sits on a white card');
   assert.equal(await p.evaluate(()=>getComputedStyle(document.querySelector('.oh-next')).borderTopColor).then(hex),'#405FFA','framed in Sapphire');
   const pb=await p.$('.oh-next .btn.primary');if(pb)assert.equal(await bg(p,'.oh-next .btn.primary'),'#405FFA','its action is Sapphire');
   await p.context().close();}

  {// Reduced motion: pressing does not scale
   const p=await open('',{reducedMotion:'reduce'});const box=await p.locator('.kh-actions .ks-btn-primary').first().boundingBox();
   await p.mouse.move(box.x+box.width/2,box.y+box.height/2);await p.mouse.down();await p.waitForTimeout(150);
   assert.equal(await p.evaluate(()=>getComputedStyle(document.querySelector('.kh-actions .ks-btn-primary')).transform),'none','no press animation with reduced motion');
   await p.mouse.up();await p.context().close();}

  {// Phones: touch pressing returns to dark, and the valuation pill sits in the header row, between the logo and Menu
   const ctx=await b.newContext({...devices['iPhone 13']});await ctx.addInitScript(init);const p=await ctx.newPage();await p.goto(BASE);await p.waitForTimeout(800);
   await p.tap('.kh-actions .ks-btn-primary').catch(()=>{});await p.goBack().catch(()=>{});await p.waitForTimeout(600);
   if(await p.$('.kh-actions .ks-btn-primary'))assert.equal(await bg(p,'.kh-actions .ks-btn-primary'),'#FFFFFF','after a tap the hero button rests white again');
   await p.evaluate(()=>scrollTo(0,2600));await p.waitForFunction(()=>document.querySelector('.kh-pill')?.classList.contains('on'));await p.waitForTimeout(500);
   const pill=await p.evaluate(()=>{const r=document.querySelector('.kh-pill a').getBoundingClientRect(),h=document.querySelector('.ks-header').getBoundingClientRect(),l=document.querySelector('.ks-logo svg').getBoundingClientRect(),m=document.querySelector('.ks-menu').getBoundingClientRect();return {w:r.width,h:r.height,top:r.top,bottom:r.bottom,head:h.bottom,gapLogo:r.left-l.right,gapMenu:m.left-r.right};});
   assert.ok(pill.w<=200&&pill.h<=48,`the phone pill is compact (${pill.w}x${pill.h})`);
   assert.ok(pill.top>=0&&pill.bottom<=pill.head,'it sits inside the header, so it never covers the page');assert.ok(pill.gapLogo>=8&&pill.gapMenu>=8,'clear of the logo and of Menu');
   assert.equal(await p.locator('.kh-pill a').innerText(),'Free valuation','its words still say what it does');
   await ctx.close();}

  assert.deepEqual(errs,[]);console.log('celestial: passed');await b.close();})().catch(e=>{console.error(e);process.exit(1);});
