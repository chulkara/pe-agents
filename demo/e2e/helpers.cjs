// Shared steps for the browser tests: a lead, qualification and a signed engagement letter.
const assert=require('node:assert/strict');

async function submitLead(site,U,o={}){
  if(!['127.0.0.1','localhost'].includes(new URL(U).hostname))throw Error('Fictional browser tests require a loopback preview.');
  await site.context().addInitScript(()=>{localStorage.setItem('kalling-marketplace-demo-v1','true');localStorage.setItem('kalling-cloud-disconnected-v1','true');localStorage.removeItem('kalling-cloud-public-config-v1');});
  await site.goto(U+'value');await site.waitForTimeout(500);
  // The owner's own three numbers, so the advisor sees an estimate with the inquiry.
  if(o.numbers!==false)for(const [label,v] of [['Revenue last year','2,000,000'],['What you pay yourself','150,000'],['Pre-tax profit','220,000']])await site.locator('.ks-field',{hasText:label}).locator('input').fill(v);
  await site.fill('input[name=name]',o.name||'Pat Russo');await site.fill('input[name=email]',o.email||'pat@russohvac.test');await site.fill('input[name=businessName]',o.business||'Russo Heating & Air');
  await site.selectOption('select[name=region]',o.region||'Central Jersey');await site.check('input[name=consent]');
  await site.getByRole('button',{name:'Request a confidential review'}).click();await site.waitForSelector('text=Thank you, '+(o.name||'Pat Russo').split(' ')[0]);
}

/** Sellers > Qualify > Qualified. Leaves the advisor in the Deal Room on the Owner tab. */
async function qualifyLead(adv,o={}){
  await adv.getByRole('button',{name:'Sellers',exact:true}).click();await adv.getByRole('button',{name:'Qualify',exact:true}).first().click();
  const panel=adv.locator('.eng-qualify');
  for(const l of ['Revenue and earnings in range','Speaking with the decision maker','Books kept by an accountant or bookkeeper','Three years of tax returns available'])await panel.getByLabel(l).check();
  await panel.getByLabel('Why they want to sell').fill(o.reason||'Retiring after 30 years');await panel.getByLabel('When').fill('Within a year');
  await panel.getByLabel('Who holds the master HVACR license').selectOption('Owner only');
  await panel.getByRole('button',{name:'Qualified',exact:true}).click();
  await adv.waitForSelector('.deal-head h1');assert.equal(await adv.inputValue('.deal-stage select'),'Qualified');
}

/** Fill the letter, check that empty fees block it, mark it ready and return the owner's link. */
async function prepareLetter(adv,shot=async()=>{}){
  await adv.waitForSelector('.eng-letter');const L=adv.locator('.eng-letter');
  assert.ok(await L.getByRole('button',{name:'Ready for owner'}).isDisabled(),'empty fees block the letter');
  assert.match(await L.locator('.eng-problems').innerText(),/minimum success fee/);assert.equal(await L.getByLabel('Success fee, %').inputValue(),'8','new letters start at the firm’s 8% default');
  await L.getByLabel('Firm address').fill('1 Main Street, Green Brook, NJ 08812');
  await L.getByLabel('Success fee, %').fill('8');await L.getByLabel('Minimum success fee, $').fill('60000');
  await L.getByLabel('Fee is calculated on').selectOption({index:1});await L.getByLabel(/^Retainer/).first().selectOption('none');
  await L.getByLabel('Exclusivity, months').fill('9');await L.getByLabel('Tail period, months').fill('12');await L.getByLabel('Termination notice, days').fill('30');
  await L.getByLabel('Expenses').fill('Kalling pays its own expenses.');
  await adv.waitForSelector('text=The letter is complete.');await shot('letter-advisor');
  await L.getByRole('button',{name:'Ready for owner'}).click();await adv.waitForSelector('text=Send this link to the owner yourself');
  return adv.inputValue('.eng-link input');
}

/** The owner opens the link, sees only the letter, and signs. */
async function ownerSigns(owner,link,o={}){
  await owner.goto(link);await owner.fill('input[name=email]',o.email||'pat@russohvac.test');await owner.getByRole('button',{name:'Open my portal'}).click();
  // Dec 15: the owner lands on Home, whose one next step opens the letter on the Documents page.
  await owner.locator('.oh-next').getByRole('button',{name:'Read and sign'}).click();
  await owner.waitForSelector('#portal-letter');
  assert.match(await owner.locator('#portal-requests').innerText(),/opens here as soon as you sign the engagement letter/);
  assert.equal(await owner.locator('.portal-request').count(),0,'no requests before signing');
  await owner.getByLabel(/I agree to sign/).check();await owner.getByLabel(/Type your full name/).fill(o.name||'Pat Russo');
  await owner.getByRole('button',{name:'Sign the letter'}).click();await owner.waitForSelector('text=will countersign');
  // Dec 8: signing opens the document requests at once, before the countersignature.
  await owner.waitForSelector('.portal-request');
}

/** The advisor countersigns; the deal moves to Engaged. */
async function countersign(adv,advisor='Karan'){
  await adv.reload();await adv.waitForSelector('.eng-sign');
  await adv.locator('.eng-sign').getByLabel('I agree to sign electronically').check();await adv.locator('.eng-sign').getByLabel(/to countersign/).fill(advisor);
  await adv.locator('.eng-sign').getByRole('button',{name:'Countersign'}).click();await adv.waitForSelector('text=Countersigned. The deal is Engaged.');
  await adv.waitForFunction(()=>document.querySelector('.deal-stage select')?.value==='Engaged');
}
/** The aurora type rules (docs/typography.md, Karan Dec 29), checked on what the browser really renders. Returns the breaks:
 *  Hanken Grotesk everywhere read and tapped; Newsreader only on money, a multiple or spoken words, up to 72px;
 *  Spline Sans Mono only small (up to 14px); the retiring families (Manrope, Overused Grotesk, Instrument Serif, Forum)
 *  stay allowed until the portal reskin PR removes their last uses; nothing in any other family. */
async function typeAudit(page){
  return page.evaluate(()=>{const out=[],ok=['Hanken Grotesk','Newsreader','Spline Sans Mono','Manrope Variable','Manrope','Overused Grotesk','Instrument Serif','Forum'],serifRows=[];
    for(const el of document.querySelectorAll('body *')){if(!el.getClientRects().length||el.closest('svg,[aria-hidden="true"] svg'))continue;
      const own=[...el.childNodes].filter(n=>n.nodeType===3&&n.textContent.trim()).map(n=>n.textContent.trim()).join(' ');if(!own)continue;
      const c=getComputedStyle(el);if(c.visibility==='hidden'||+c.opacity===0)continue;
      const fam=c.fontFamily.split(',')[0].replace(/["']/g,'').trim(),size=parseFloat(c.fontSize),wt=+c.fontWeight,where=`${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]} "${own.slice(0,40)}"`;
      if(!ok.includes(fam))out.push(`${fam} is not one of the brand fonts: ${where}`);
      if(fam==='Overused Grotesk'&&(size<19.5||size>96.5))out.push(`Overused Grotesk at ${size}px: ${where}`);
      if(fam==='Instrument Serif'&&size>72.5)out.push(`Instrument Serif at ${size}px: ${where}`);
      if(fam==='Newsreader'&&size>72.5)out.push(`Newsreader at ${size}px: ${where}`);
      if(fam==='Spline Sans Mono'&&size>14.5)out.push(`Spline Sans Mono at ${size}px: ${where}`);
      if(fam==='Overused Grotesk'&&![400,500,520].includes(wt))out.push(`Overused Grotesk at weight ${wt}: ${where}`);
      if(fam==='Instrument Serif'&&!/[$×]/.test(el.textContent))out.push(`Instrument Serif on something that is not money: ${where}`);
      if(fam==='Forum'&&(size<23.5||size>42.5))out.push(`Forum at ${size}px: ${where}`);
      if(/Instrument Serif|Forum/.test(fam)){const r=el.getBoundingClientRect();serifRows.push({fam,top:r.top,bottom:r.bottom,where});}}
    for(const a of serifRows)for(const b of serifRows)if(a.fam==='Instrument Serif'&&b.fam==='Forum'&&a.top<b.bottom&&b.top<a.bottom)out.push(`Instrument Serif and Forum on one line: ${a.where} / ${b.where}`);
    return [...new Set(out)];});
}
async function assertType(page,label){const bad=await typeAudit(page);assert.deepEqual(bad,[],`typography rules on ${label}`);}
// The owner dashboard has pages since Dec 15. Opens one by name with whichever menu is showing (top on wide screens,
// bottom on phones). Names: Home, Your business, Documents, Buyers and offers, Messages.
const ownerShort={'Your business':'Business','Buyers and offers':'Buyers'};
async function ownerPage(page,name){
  await page.locator('.pp-menu').locator('visible=true').first().waitFor();
  const top=page.locator('.pp-menu-top');const useTop=await top.isVisible().catch(()=>false);
  const menu=useTop?top:page.locator('.pp-menu-bottom');const label=useTop?name:(ownerShort[name]||name);
  await menu.getByRole('button',{name:new RegExp('^'+label.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(,|$)')}).click();
  await page.locator('.pp-body[data-page]').first().waitFor();
}
// Opens the owner page that holds a section, the way an owner would: by its name in the menu.
const sectionPage={'portal-sale-ready':'Your business','portal-teaser':'Your business','portal-memo':'Your business','portal-about':'Your business',
  'portal-letter':'Documents','portal-requests':'Documents','portal-documents':'Documents','portal-dataroom':'Documents','portal-opened':'Documents','portal-pros':'Documents',
  'portal-buyers':'Buyers and offers','portal-offers':'Buyers and offers','portal-offer-deadline':'Buyers and offers','portal-closing':'Buyers and offers',
  'portal-messages':'Messages','portal-steps':'Home'};
async function ownerAt(page,id){await page.locator('.pp-body[data-page]').first().waitFor();await ownerPage(page,sectionPage[id]||'Home');await page.locator('#'+id).first().waitFor();}
module.exports={submitLead,qualifyLead,prepareLetter,ownerSigns,countersign,typeAudit,assertType,ownerPage,ownerAt};
