// Replies and follow-ups (Dec 16), with a fixed clock so follow-up dates can be reached. Fictional owners only.
const {chromium}=require('playwright');const assert=require('node:assert/strict');
const U=process.env.BASE||'http://127.0.0.1:4173/',OUT=process.argv[2];
const base=new URL(U);assert.ok(['127.0.0.1','localhost'].includes(base.hostname),'sourcing fixtures require a loopback server');
const start=new Date('2026-12-16T15:00:00Z'),plus=days=>new Date(start.getTime()+days*864e5);

(async()=>{const b=await chromium.launch();const errs=[];
  for(const width of [1440,390]){
    const ctx=await b.newContext({viewport:{width,height:900}}),p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));
    await ctx.clock.install({time:start});
    await ctx.addInitScript(()=>localStorage.setItem('kalling-cloud-disconnected-v1','true'));
    await ctx.route('**/*',route=>new URL(route.request().url()).origin===base.origin?route.continue():route.abort());
    await p.goto(U+'#advisor/sellers');await p.waitForSelector('.src');
    await p.getByRole('button',{name:'Load fictional sample'}).click();await p.waitForSelector('.src-list li');
    await p.getByLabel('Your phone or email, for letters',{exact:true}).fill('advisor@kalling.test');
    const owner=re=>p.locator('.src-list > li').filter({hasText:re});
    const noOverflow=async()=>assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'no sideways scroll at '+width);
    const rerender=async()=>{const size=p.getByRole('combobox',{name:/^Size/});await size.selectOption('all');await size.selectOption('target');};
    const approveAndMail=async li=>{await li.getByRole('button',{name:/^Approve as /}).click();await li.getByRole('button',{name:'Mark mailed'}).click();await li.locator('.k-pill',{hasText:/^Mailed$/}).waitFor();};
    const mail=async li=>{await li.getByRole('button',{name:'Draft letter'}).click();await approveAndMail(li);};
    const reply=async(li,text,channel='Letter')=>{
      await li.getByRole('button',{name:'Record a reply'}).click();
      const g=li.getByRole('group',{name:/^Reply from /});await g.getByLabel('What they said').fill(text);
      await g.getByRole('combobox',{name:/^How they replied/}).selectOption(channel);
      await g.getByRole('button',{name:'Sort reply'}).click();return g;
    };

    // 1. Not now: the date comes from their words; a follow-up opens when it is due.
    const a=owner(/Tarrytown Boiler & Furnace Co/);await mail(a);
    assert.match(await a.locator('.src-due').innerText(),/^Second letter due 2027-01-30 if they don't reply$/);
    let g=await reply(a,'Thanks for the letter. Not right now, but write me again after the summer.');
    assert.match(await g.locator('.src-sorted [role=status]').innerText(),/^Reads as: Not now\. It says “Not right now, but write me again after the summer\.”/);
    assert.equal(await g.getByLabel('Write again on').inputValue(),'2027-09-15');
    await noOverflow();if(OUT)await a.screenshot({path:`${OUT}/replies-sorted-${width}.png`});
    await g.getByRole('button',{name:'Save and write again on Sep 15, 2027'}).click();
    await a.locator('.k-pill',{hasText:/^Follow up later$/}).waitFor();
    assert.match(await a.locator('.src-replied').innerText(),/^Not now, by letter on Dec 16, 2026: “Not right now, but write me again after the summer\.”/);
    assert.equal(await a.locator('.src-due').innerText(),'Follow up on 2027-09-15');
    assert.equal(await a.getByRole('button',{name:'Draft follow-up'}).count(),0,'nothing to write before the date');

    // 2. A request to stop: the owner leaves the list for good.
    const r=owner(/Vandermeer Heating/);await mail(r);
    g=await reply(r,'Please take me off your list. I am not selling.');
    assert.match(await g.locator('.src-sorted [role=status]').innerText(),/^Reads as: Remove me\./);
    assert.match(await g.locator('.src-mixed').innerText(),/also reads as not interested/);
    await g.getByRole('button',{name:'Save and mark do not contact'}).click();
    await r.waitFor({state:'detached'});assert.match(await p.innerText('.src-ok'),/marked do not contact/);

    // 3. Interested: a reply letter is drafted for approval.
    const i=owner(/Ostrowski Heating & Cooling LLC/);await mail(i);
    g=await reply(i,"Yes, please call me. How long does it take?",'Email');
    assert.match(await g.locator('.src-sorted [role=status]').innerText(),/^Reads as: Interested\./);
    await g.getByRole('button',{name:'Save reply'}).click();
    await i.locator('.k-pill',{hasText:/^Replied$/}).waitFor();assert.match(await i.innerText(),/Call them within one business day/);
    // Another reply before Kalling writes back: it is recorded, and the first one stays under "earlier replies".
    g=await reply(i,'Me again: yes, please call me on Monday.','Email');
    assert.match(await g.locator('.src-sorted [role=status]').innerText(),/^Reads as: Interested\./);
    await g.getByRole('button',{name:'Save reply'}).click();
    await i.locator('.adv-earlier summary',{hasText:'1 earlier reply'}).waitFor();
    assert.match(await i.locator('.src-replied').first().innerText(),/call me on Monday/);
    await i.locator('.adv-earlier summary').click();assert.match(await i.locator('.adv-earlier').innerText(),/Yes, please call me\./);
    await i.getByRole('button',{name:'Draft reply'}).click();
    const replyDraft=await i.locator('textarea').inputValue();
    assert.match(replyDraft,/^Dear Maria Ostrowski,\n\nThank you for writing back about a sale-ready check for Ostrowski Heating & Cooling LLC\./);
    assert.doesNotMatch(replyDraft,/--/);
    await i.getByRole('button',{name:'Save draft',exact:true}).click();await i.locator('.k-pill',{hasText:/^Follow-up drafted$/}).waitFor();
    await i.getByRole('button',{name:'Edit follow-up'}).click();assert.equal(await i.locator('textarea').inputValue(),replyDraft,'the saved reply reopens');
    await i.getByRole('button',{name:'Cancel',exact:true}).click();
    // Review of #109: a reply can arrive while a follow-up is still a draft. "Please stop." is a stop, and final.
    g=await reply(i,'Please stop.');
    assert.match(await g.locator('.src-sorted [role=status]').innerText(),/^Reads as: Remove me\./);
    await g.getByRole('button',{name:'Save and mark do not contact'}).click();await i.waitFor({state:'detached'});

    // A delay is not a stop: it reads as not now, dated from their words, and flags the possible stop for a person.
    const dl=owner(/Atlantic Fictional Heating/);await mail(dl);
    g=await reply(dl,"Please don't send anything until January.");
    assert.match(await g.locator('.src-sorted [role=status]').innerText(),/^Reads as: Not now\./);
    assert.match(await g.locator('.src-mixed[role=alert]').innerText(),/may also be asking not to be contacted/);
    assert.equal(await g.getByLabel('Write again on').inputValue(),'2027-01-15');
    await g.getByRole('button',{name:'Cancel',exact:true}).click();

    // 4. Unclear: a person chooses; an answer must be written before approval.
    const u=owner(/Quintero Climate Control/);await mail(u);
    g=await reply(u,'Got your letter.');
    assert.equal(await g.locator('.src-sorted [role=status]').innerText(),'Could not tell what this reply means.');
    assert.equal(await g.getByRole('button',{name:'Choose what it is first'}).isDisabled(),true);
    await g.getByRole('combobox',{name:/^Kind of reply/}).selectOption('Question');
    await g.getByRole('button',{name:'Save reply'}).click();
    assert.match(await u.locator('.src-replied').innerText(),/Sorted by an advisor\./);
    await u.getByRole('button',{name:'Draft reply'}).click();assert.match(await u.locator('textarea').inputValue(),/\[Write your answer here\]/);
    await u.getByRole('button',{name:/^Approve as /}).click();
    await p.locator('.src [role=alert]').filter({hasText:/\[brackets\]/}).waitFor();
    await u.getByRole('button',{name:'Cancel',exact:true}).click();

    // 5. No reply: a second letter after 45 days, a last one 6 months later, then close.
    const n=owner(/Massapequa Mechanical LLC/);await mail(n);
    await p.clock.setSystemTime(plus(46));await rerender();
    assert.equal(await n.locator('.src-due').innerText(),'Follow-up due now');
    assert.match(await p.innerText('.src-bar p'),/ 2 follow-ups due\./,'this owner and the delayed one, whose reply was not saved; the not-now owner waits until September');
    await n.getByRole('button',{name:'Draft follow-up'}).click();
    assert.match(await n.locator('textarea').inputValue(),/I wrote to you in December 2026 about a free, private sale-ready check for Massapequa Mechanical LLC/);
    await approveAndMail(n);await n.locator('.k-pill',{hasText:/^2 letters$/}).waitFor();
    assert.match(await n.locator('.src-due').innerText(),/^Last letter due \d{4}-\d{2}-\d{2} if they don't reply$/);
    await p.clock.setSystemTime(plus(46+185));await rerender();
    await n.getByRole('button',{name:'Draft follow-up'}).click();assert.match(await n.locator('textarea').inputValue(),/This is my last letter/);
    await approveAndMail(n);await n.locator('.k-pill',{hasText:/^3 letters$/}).waitFor();
    assert.match(await n.locator('.src-due').innerText(),/^No reply to 3 letters\. Close this owner\.$/);
    assert.equal(await n.getByRole('button',{name:'Draft follow-up'}).count(),0);
    await n.getByRole('button',{name:'Close: no reply'}).click();await n.locator('.k-pill',{hasText:/^Not interested$/}).waitFor();

    // Back to the not-now owner once September comes.
    await p.clock.setSystemTime(new Date('2027-09-16T15:00:00Z'));await rerender();
    assert.equal(await a.locator('.src-due').innerText(),'Follow-up due now');
    await a.getByRole('button',{name:'Draft follow-up'}).click();
    assert.match(await a.locator('textarea').inputValue(),/When you wrote back in December 2026, you said the timing wasn't right yet/);
    await approveAndMail(a);await a.locator('.k-pill',{hasText:/^2 letters$/}).waitFor();
    await noOverflow();if(OUT)await p.screenshot({path:`${OUT}/replies-${width}.png`});

    const stored=await p.evaluate(()=>JSON.stringify({...localStorage})+JSON.stringify({...sessionStorage}));
    assert.doesNotMatch(stored,/take me off|after the summer|Dear /,'no reply or letter text in browser storage');
    await ctx.close();
  }
  assert.deepEqual(errs,[]);console.log('sourcing replies: passed at 1440px and 390px');await b.close();})().catch(e=>{console.error(e);process.exit(1);});
