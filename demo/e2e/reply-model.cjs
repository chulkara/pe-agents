// The local model sorts replies the word rules cannot (Dec 16). Starts a fake Ollama on 127.0.0.1:11434 and the
// Kalling worker on 127.0.0.1:47311 in a temporary folder, like seller-flow. Fictional owners only.
const {chromium}=require('playwright');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');const os=require('node:os');const {spawn}=require('node:child_process');
const U=process.env.BASE||'http://127.0.0.1:4173/',OUT=process.argv[2]||'';
const base=new URL(U);assert.ok(['127.0.0.1','localhost'].includes(base.hostname),'requires a loopback server');

(async()=>{
  const home=fs.mkdtempSync(path.join(os.tmpdir(),'kalling-reply-e2e-')),procs=[];
  const start=(args,env={})=>{const p=spawn(process.execPath,['--experimental-strip-types','--no-warnings',...args],{cwd:path.join(__dirname,'..'),env:{...process.env,...env},stdio:['ignore','pipe','pipe']});procs.push(p);p.stderr.on('data',d=>process.env.DEBUG&&process.stderr.write(d));return p;};
  const ready=(p,re)=>new Promise((res,rej)=>{const t=setTimeout(()=>rej(Error('process did not start')),20000);p.stdout.on('data',d=>{if(re.test(String(d))){clearTimeout(t);res();}});p.on('exit',c=>rej(Error('exited '+c)));});
  const ollama=start(['e2e/fake-ollama.mjs']);await ready(ollama,/fake ollama ready/);
  const worker=start(['scripts/kalling-worker.mjs','start'],{KALLING_AGENT_HOME:home,HOME:home});await ready(worker,/Local Kalling demo connection ready/);
  const b=await chromium.launch(),errs=[];
  try{
    for(const width of [1440,390]){
      const ctx=await b.newContext({viewport:{width,height:900}}),p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));
      await ctx.addInitScript(()=>localStorage.setItem('kalling-cloud-disconnected-v1','true'));
      // Only this site and the research computer on this machine; nothing else leaves the browser.
      await ctx.route('**/*',route=>{const u=new URL(route.request().url());return u.origin===base.origin||u.origin==='http://127.0.0.1:47311'?route.continue():route.abort();});
      await p.goto(U+'#advisor/sellers');await p.waitForSelector('.src');
      await p.getByRole('button',{name:'Load fictional sample'}).click();await p.waitForSelector('.src-list li');
      await p.getByLabel('Your phone or email, for letters',{exact:true}).fill('advisor@kalling.test');
      const owner=re=>p.locator('.src-list > li').filter({hasText:re});
      const mail=async li=>{await li.getByRole('button',{name:'Draft letter'}).click();await li.getByRole('button',{name:/^Approve as /}).click();await li.getByRole('button',{name:'Mark mailed'}).click();await li.locator('.k-pill',{hasText:/^Mailed$/}).waitFor();};
      const reply=async(li,text)=>{await li.getByRole('button',{name:'Record a reply'}).click();const g=li.getByRole('group',{name:/^Reply from /});await g.getByLabel('What they said').fill(text);await g.getByRole('button',{name:'Sort reply'}).click();return g;};

      // 1. The words alone cannot tell; the local model reads it and quotes it; the advisor saves.
      const a=owner(/Tarrytown Boiler & Furnace Co/);await mail(a);
      let g=await reply(a,'Got your letter. My wife handles the business side now, talk to her.');
      assert.equal(await g.locator('.src-sorted > p[role=status]').innerText(),'Could not tell what this reply means.');
      assert.match(await g.locator('.src-model').innerText(),/It sees only this reply and its date/);
      // A person reads it first: the button stays off until they confirm it is not a request to stop (review of #110).
      assert.equal(await g.getByRole('button',{name:'Ask the local model'}).isDisabled(),true);
      await g.getByLabel(/it does not ask us to stop writing/).check();
      await g.getByRole('button',{name:'Ask the local model'}).click();
      const read=g.locator('.src-model [role=status]').filter({hasText:/^The local model reads it as/});await read.waitFor({timeout:60000});
      assert.match(await read.innerText(),/^The local model reads it as: Wrong person\. It says “My wife handles the business side now, talk to her\.” The letter should go to someone else\. \(qwen3:4b, on your computer\)$/);
      assert.equal(await g.getByRole('combobox',{name:/^Kind of reply/}).inputValue(),'Wrong person');
      assert.match(await g.innerText(),/Suggested by the local model\. Change it if you read it differently\./);
      if(OUT)await a.screenshot({path:`${OUT}/reply-model-${width}.png`});
      assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'no sideways scroll');
      await g.getByRole('button',{name:'Save and close'}).click();
      await a.locator('.k-pill',{hasText:/^Not interested$/}).waitFor();
      assert.match(await a.locator('.src-replied').innerText(),/^Wrong person, by letter on .*: “My wife handles the business side now, talk to her\.” Suggested by the local model, confirmed by an advisor\.$/);

      // 2. A mixed reply goes to the model too; when the model cannot tell either, the advisor chooses.
      const m=owner(/Massapequa Mechanical LLC/);await mail(m);
      g=await reply(m,'No thanks. Call me next week to talk?');
      assert.match(await g.locator('.src-mixed').first().innerText(),/It also reads as/);
      await g.getByLabel(/it does not ask us to stop writing/).check();
      await g.getByRole('button',{name:'Ask the local model'}).click();
      await g.locator('.src-model [role=status]').filter({hasText:/^The local model reads it as: Unclear\./}).waitFor({timeout:60000});
      assert.equal(await g.getByRole('button',{name:'Choose what it is first'}).isDisabled(),true);
      await g.getByRole('combobox',{name:/^Kind of reply/}).selectOption('Interested');
      await g.getByRole('button',{name:'Save reply'}).click();
      assert.match(await m.locator('.src-replied').innerText(),/Sorted by an advisor\.$/);

      // 3. A request to stop never goes to the model on its own. Every stop request in the test set either sorts as a
      // stop (no model offered) or waits for a person to confirm it is not one (review of #110).
      const r=owner(/Vandermeer Heating/);await mail(r);
      const stops=fs.readdirSync(path.join(__dirname,'..','evals','replies')).map(f=>JSON.parse(fs.readFileSync(path.join(__dirname,'..','evals','replies',f),'utf8'))).filter(c=>c.expect==='Remove me');
      assert.equal(stops.length,5);
      for(const text of ['Take me off your list. Maybe next year.','Please stop.',"Please don't send anything until January.",...stops.map(c=>c.text)]){
        g=await reply(r,text);
        const offered=await g.locator('.src-model').count();
        if(offered){assert.equal(await g.getByRole('button',{name:'Ask the local model'}).isDisabled(),true,'not without a person\'s check: '+text);}
        else assert.match(await g.locator('.src-sorted').innerText(),/Reads as: Remove me|may also be asking not to be contacted/,text);
        await g.getByRole('button',{name:'Cancel',exact:true}).click();
      }
      await ctx.close();
    }
    // 4. Re-review of #110: an answer to an earlier version of a reply never lands on a newer one. The reply's
    // fingerprint is held back while the advisor changes it to a stop request.
    {
      const ctx=await b.newContext({viewport:{width:390,height:900}}),p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));
      await ctx.addInitScript(()=>{localStorage.setItem('kalling-cloud-disconnected-v1','true');
        const real=crypto.subtle.digest.bind(crypto.subtle);let gate=null;
        window.__hold=()=>{let open;gate=new Promise(r=>{open=r;});window.__release=()=>{gate=null;open();};};
        crypto.subtle.digest=async(...a)=>{if(gate)await gate;return real(...a);};});
      const posts=[];let reject=false;
      await ctx.route('**/*',async route=>{const r=route.request(),u=new URL(r.url());
        if(u.origin==='http://127.0.0.1:47311'&&u.pathname==='/v1/jobs'&&r.method()==='POST'){posts.push(JSON.parse(r.postData()||'{}').packet?.id);if(reject)return route.fulfill({status:500,contentType:'application/json',headers:{'access-control-allow-origin':base.origin},body:JSON.stringify({error:'Fictional failure'})});}
        return u.origin===base.origin||u.origin==='http://127.0.0.1:47311'?route.continue():route.abort();});
      await p.goto(U+'#advisor/sellers');await p.waitForSelector('.src');
      await p.getByRole('button',{name:'Load fictional sample'}).click();await p.waitForSelector('.src-list li');
      const li=p.locator('.src-list > li').filter({hasText:/Tarrytown Boiler & Furnace Co/});
      await li.getByRole('button',{name:'Draft letter'}).click();await li.getByRole('button',{name:/^Approve as /}).click();await li.getByRole('button',{name:'Mark mailed'}).click();
      await li.getByRole('button',{name:'Record a reply'}).click();
      const g=li.getByRole('group',{name:/^Reply from /});
      await g.getByLabel('What they said').fill('Got your letter. My wife handles the business side now, talk to her.');await g.getByRole('button',{name:'Sort reply'}).click();
      await g.getByLabel(/it does not ask us to stop writing/).check();
      await p.evaluate(()=>window.__hold());
      await g.getByRole('button',{name:'Ask the local model'}).click();
      await g.getByLabel('What they said').fill('Please stop.');await g.getByRole('button',{name:'Sort reply'}).click();
      assert.equal(await g.getByRole('combobox',{name:/^Kind of reply/}).inputValue(),'Remove me');
      await p.evaluate(()=>window.__release());await p.waitForTimeout(3000);
      assert.equal(await g.getByRole('combobox',{name:/^Kind of reply/}).inputValue(),'Remove me','the earlier request never changes a stop');
      assert.deepEqual(posts,[],'the earlier request was never submitted');
      assert.equal(await g.locator('.src-model').count(),0);
      // Third review of #110: two quick clicks while the fingerprint is made submit one assignment, once.
      await g.getByLabel('What they said').fill('Got your note. My sister looks after the books now, ask her.');await g.getByRole('button',{name:'Sort reply'}).click();
      await g.getByLabel(/it does not ask us to stop writing/).check();
      await p.evaluate(()=>window.__hold());
      await g.getByRole('button',{name:'Ask the local model'}).dblclick().catch(()=>{});
      await p.evaluate(()=>window.__release());
      await g.locator('.src-model [role=status]').filter({hasText:/^The local model reads it as/}).waitFor({timeout:60000});
      assert.equal(posts.length,1,'one submission');posts.length=0;
      // The advisor's own choice wins over an answer still on its way.
      await g.getByLabel('What they said').fill('Got your letter. My wife handles the business side now, talk to her.');await g.getByRole('button',{name:'Sort reply'}).click();
      await g.getByLabel(/it does not ask us to stop writing/).check();
      await p.evaluate(()=>window.__hold());
      await g.getByRole('button',{name:'Ask the local model'}).click();
      await g.getByRole('combobox',{name:/^Kind of reply/}).selectOption('Remove me');
      await p.evaluate(()=>window.__release());await p.waitForTimeout(3000);
      assert.equal(await g.getByRole('combobox',{name:/^Kind of reply/}).inputValue(),'Remove me','the advisor\'s choice stays');
      assert.deepEqual(posts,[],'the retired request was never submitted');
      // Fourth review of #110: choosing Remove me withdraws an earlier check, and nothing can be sent while it is chosen.
      await g.getByLabel('What they said').fill('Got your note. My cousin runs the shop now.');await g.getByRole('button',{name:'Sort reply'}).click();
      await g.getByLabel(/it does not ask us to stop writing/).check();
      await g.getByRole('combobox',{name:/^Kind of reply/}).selectOption('Remove me');
      assert.equal(await g.getByRole('button',{name:'Ask the local model'}).count(),0,'no ask while Remove me is chosen');
      await g.getByRole('combobox',{name:/^Kind of reply/}).selectOption('Unclear');
      assert.equal(await g.getByLabel(/it does not ask us to stop writing/).isChecked(),false,'the check is withdrawn');
      assert.equal(await g.getByRole('button',{name:'Ask the local model'}).isDisabled(),true);
      await p.waitForTimeout(500);assert.deepEqual(posts,[],'nothing was submitted');
      // A failing research computer: one first ask, then one retry path, three assignments in all, each with its own ID.
      reject=true;
      await g.getByLabel('What they said').fill('Got your note. My brother runs things these days.');await g.getByRole('button',{name:'Sort reply'}).click();
      await g.getByLabel(/it does not ask us to stop writing/).check();
      await g.getByRole('button',{name:'Ask the local model'}).click();
      for(let i=0;i<2;i++){await g.getByRole('button',{name:'Try again'}).click();await p.waitForTimeout(300);}
      await g.getByText('Choose what it is yourself.').waitFor();
      assert.equal(await g.getByRole('button',{name:'Ask the local model'}).count(),0,'the first button does not come back');
      assert.equal(await g.getByRole('button',{name:'Try again'}).count(),0);
      assert.equal(posts.length,3);assert.equal(new Set(posts).size,3,'three different assignment IDs');
      assert.ok(/-1$/.test(posts[1])&&/-2$/.test(posts[2])&&!/-\d$/.test(posts[0]),posts.join(' '));
      await ctx.close();
    }
    // What reached the research computer: each reply and its date, nothing else.
    const files=[];const walk=d=>{for(const f of fs.readdirSync(d,{withFileTypes:true})){const x=path.join(d,f.name);if(f.isDirectory())walk(x);else if(f.name.endsWith('.json'))files.push(x);}};walk(home);
    const jobs=files.map(f=>{try{return JSON.parse(fs.readFileSync(f,'utf8'));}catch{return null;}}).filter(j=>j?.packet?.playbook==='local-reply-v1');
    assert.ok(jobs.length>=2,'reply assignments were run');
    for(const j of jobs){assert.deepEqual(Object.keys(j.packet).sort(),['data','id','inputHash','kind','playbook','scopeId','version']);assert.deepEqual(Object.keys(j.packet.data).sort(),['receivedOn','text']);
      assert.doesNotMatch(JSON.stringify(j.packet),/Walter|Brandt|Tarrytown|Massapequa|Vandermeer|DOS ID/);}
    assert.deepEqual(errs,[]);console.log('reply model: passed at 1440px and 390px');
  }finally{await b.close();for(const x of procs)x.kill();await new Promise(r=>setTimeout(r,500));try{fs.rmSync(home,{recursive:true,force:true,maxRetries:5,retryDelay:200});}catch{/* a temporary folder */}}
})().catch(e=>{console.error(e);process.exit(1);});
