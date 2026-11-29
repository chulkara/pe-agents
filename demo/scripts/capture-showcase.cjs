// Captures the product screenshots shown on the home page ("Meet Kalling") from the fictional sample.
// Run with the dev server up: node scripts/capture-showcase.cjs [outDir]. It writes PNGs; convert them to WebP
// (quality 78, see src/site/photos/CREDITS.md) before replacing src/site/photos/showcase-*.webp.
const {chromium}=require('playwright');
const base=process.env.BASE||'http://127.0.0.1:4173/';const out=process.argv[2]||'.';
(async()=>{const b=await chromium.launch();
  const p=await b.newPage({viewport:{width:1280,height:860},deviceScaleFactor:1.5});
  await p.addInitScript(()=>{localStorage.setItem('kalling-marketplace-demo-v1','true');localStorage.setItem('kalling-cloud-disconnected-v1','true');});
  await p.goto(base+'#sample');await p.waitForSelector('.oh');await p.waitForTimeout(800);
  await p.addStyleTag({content:'.portal-sample-note,.portal-demo-note,.buyer-demo{display:none!important}'});await p.waitForTimeout(200);
  // The portal's own top bar is left out: the frame on the home page draws its own.
  const top=await p.evaluate(()=>Math.round(document.querySelector('.portal-topbar,.portal-top,header')?.getBoundingClientRect().bottom||0));
  await p.screenshot({path:out+'/showcase-portal.png',clip:{x:0,y:top,width:1280,height:760}});
  await b.close();})();
