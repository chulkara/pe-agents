// Getting your numbers straight (item 110): the sample portal's Documents page walks the intake
// pipeline's four stages - what was read, what reconciled (with the conflict view), the draft gated
// behind the named approver, and the follow-up checklist - at 1440px and on a 390px phone.
const {chromium,devices}=require('playwright');const assert=require('node:assert/strict');
const BASE=process.env.BASE||'http://127.0.0.1:4173/',OUT=process.argv[2];
const H=require('./helpers.cjs');
(async()=>{const b=await chromium.launch();const errs=[];
  for(const [label,context] of [['1440px',{viewport:{width:1440,height:900}}],['390px',{...devices['iPhone 13']}]]){
    const p=await b.newPage(context);p.on('pageerror',e=>errs.push(label+': '+e.message));
    await p.goto(BASE+'sample');await p.waitForSelector('.oh-next');
    await H.ownerPage(p,'Documents');await p.waitForSelector('#portal-intake');
    const s=await p.innerText('#portal-intake');
    // Plain words throughout: never a double hyphen or an em dash.
    assert.ok(!s.includes('--'),'no double hyphen at '+label);
    assert.ok(!/[—–]/.test(s),'no em or en dashes at '+label);
    // Stage 1: what was read, per fictional document.
    assert.match(s,/What was read/,'stage 1 heading at '+label);
    for(const f of ['pl-2025.pdf','tax-return-2025.pdf','bank-statements-2025.pdf'])assert.ok(s.includes(f),f+' listed at '+label);
    // Stage 2: reconciled figures with provenance, the passing checks, and the conflict with both sides.
    assert.match(s,/What lines up/,'stage 2 heading at '+label);
    assert.match(s,/Payroll, owner included\s*\$690,000/,'the reconciled payroll figure at '+label);
    assert.match(s,/\$522,000 plus owner pay \$168,000 on the tax return total \$690,000/,'the payroll cross-check is computed in code at '+label);
    assert.match(s,/Bank deposits\s*\$2,545,000/,'deposits summed in code at '+label);
    const conflict=await p.innerText('#portal-intake .pp-intake-conflict');
    assert.match(conflict,/Revenue for 2025: your records disagree/,'the conflict view at '+label);
    assert.match(conflict,/\$2,600,000/,'the profit and loss side at '+label);
    assert.match(conflict,/\$2,534,000/,'the tax return side at '+label);
    // The untraced add-back is flagged where the records are shown.
    assert.match(s,/Personal vehicle, \$12,000/,'the untraced add-back at '+label);
    // Stage 3: the draft waits for the named approver, and the conflicted figure stays out of it.
    assert.match(s,/The draft buyers would read/,'stage 3 heading at '+label);
    const draft=await p.innerText('#portal-intake .pp-intake-draft');
    assert.match(draft,/Waiting for Karan to approve/,'the named approver gates the draft at '+label);
    assert.match(draft,/Nothing here reaches a buyer until Karan reads it and approves it\./,'the gate says what a yes releases at '+label);
    assert.match(draft,/Revenue is left out of the draft/,'the blocked figure is named at '+label);
    assert.doesNotMatch(draft,/\$2,600,000|\$2,534,000/,'no conflicted amount reaches the draft at '+label);
    assert.match(draft,/Source: pl-2025\.pdf, page 1/,'draft figures carry their provenance at '+label);
    // Stage 4: the checklist asks in plain words, with a why on each line.
    assert.match(s,/What we still need from you/,'stage 4 heading at '+label);
    const gaps=await p.innerText('#portal-intake .pp-intake-gaps');
    assert.match(gaps,/Ask your accountant which is right/,'the conflict follow-up at '+label);
    assert.match(gaps,/receipt, invoice or statement for the personal vehicle add-back of \$12,000/,'the add-back follow-up at '+label);
    assert.match(gaps,/How is revenue split between commercial and residential work\?/,'the revenue-split question at '+label);
    assert.match(gaps,/How long has each technician been with you\?/,'the technician-tenure question at '+label);
    // The section stays still and, on the phone, in one column with no sideways scroll.
    const width=context.viewport?context.viewport.width:390;
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width,'no sideways scroll at '+label);
    const anim=await p.evaluate(()=>[...document.querySelectorAll('#portal-intake,#portal-intake *')].filter(e=>{const c=getComputedStyle(e);return c.animationName!=='none'||parseFloat(c.transitionDuration)>0;}).map(e=>e.className).slice(0,3));
    assert.deepEqual(anim,[],'the intake view is motionless at '+label);
    if(width<500){const wide=await p.evaluate(()=>[...document.querySelectorAll('#portal-intake *')].filter(e=>e.getBoundingClientRect().right>391).map(e=>e.className).slice(0,3));
      assert.deepEqual(wide,[],'nothing overflows 390px');}
    if(OUT)await p.screenshot({path:OUT+'/intake-'+width+'.png',fullPage:false});
    await p.close();
  }
  assert.deepEqual(errs,[]);console.log('intake: passed');await b.close();})().catch(e=>{console.error(e);process.exit(1);});
