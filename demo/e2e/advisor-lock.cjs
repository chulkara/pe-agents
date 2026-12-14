// The advisor workspace is locked on kalling.co (Karan, Dec 8). The app is served as http://kalling.co (proxied to the
// dev server) with the deployed Supabase project mocked. A visitor sees only a sign-in: no local demo, no new accounts,
// no project of their own, and no footer link. An account that is not a Kalling advisor sees nothing to open and cannot
// create a firm. A member of Kalling's firm reaches it and only it; a member of some other firm sees nothing to open, even
// with that firm remembered in the tab (Codex review of #81). On this computer the demo opens as before. Nothing reaches a real server.
const {chromium}=require('playwright');const assert=require('node:assert/strict');
const DEV=process.env.BASE||'http://127.0.0.1:4173/',HOST='http://kalling.co/',PROJECT='https://ymbciapnzdmymtthevjp.supabase.co';
const otherProject=/^https:\/\/(?!ymbciapnzdmymtthevjp)[a-z0-9-]+\.supabase\.co\//;
const b64=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
const user={id:'00000000-0000-4000-8000-000000000009',aud:'authenticated',role:'authenticated',email:'visitor@example.test',email_confirmed_at:'2026-11-01T00:00:00Z',app_metadata:{provider:'email'},user_metadata:{},created_at:'2026-11-01T00:00:00Z'};
const jwt=[b64({alg:'HS256',typ:'JWT'}),b64({sub:user.id,email:user.email,role:'authenticated',aud:'authenticated',exp:Math.floor(Date.now()/1000)+3600}),'sig'].join('.');
(async()=>{const b=await chromium.launch(),errs=[],elsewhere=[],rpcs=[];let firms=[],house='missing';
  const ctx=await b.newContext({viewport:{width:390,height:844}});
  // A project of someone's own, saved on this browser, must not be used on kalling.co.
  await ctx.addInitScript(()=>localStorage.setItem('kalling-cloud-public-config-v1',JSON.stringify({url:'https://otherproject.supabase.co',publishableKey:'sb_publishable_'+'x'.repeat(30)})));
  await ctx.route('http://kalling.co/**',async r=>{const res=await r.fetch({url:r.request().url().replace('http://kalling.co/',DEV)});await r.fulfill({response:res});});
  await ctx.route(otherProject,r=>r.abort());
  await ctx.route(PROJECT+'/**',async r=>{const u=new URL(r.request().url());
    const json=(body,status=200)=>r.fulfill({status,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(body)});
    if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'}});
    if(u.pathname==='/auth/v1/token')return json({access_token:jwt,token_type:'bearer',expires_in:3600,expires_at:Math.floor(Date.now()/1000)+3600,refresh_token:'r1',user});
    if(u.pathname==='/auth/v1/user')return json(user);
    if(u.pathname==='/auth/v1/logout')return r.fulfill({status:204,headers:{'access-control-allow-origin':'*'}});
    if(u.pathname==='/rest/v1/kalling_firms')return json(firms.map(id=>({id,name:id==='f1'?'Kalling':'Fictional Other Brokerage'})));
    if(u.pathname==='/rest/v1/kalling_members')return json(firms.map(id=>({firm_id:id,user_id:user.id,role:'owner',active:true})));
    if(u.pathname==='/rest/v1/kalling_workspaces')return json({data:{firm:{name:'Kalling'},companies:[],deals:[],events:[]},version:1});
    // The database's answer to "is this account in Kalling's own firm?" ('missing' = update not applied yet).
    if(u.pathname==='/rest/v1/rpc/kalling_house_firm'){rpcs.push(u.pathname);return house==='missing'?json({code:'PGRST202',message:'Could not find the function public.kalling_house_firm without parameters in the schema cache'},404):json(firms.includes('f1')&&house==='f1'?'f1':null);}
    if(u.pathname.startsWith('/rest/v1/rpc/'))rpcs.push(u.pathname);
    return json([]);});
  try{
    const recordPageError=e=>{if(!/@vite\/client/.test(e.stack||''))errs.push(e.message);};
    // 1. No footer link on the public site.
    const publicPage=await ctx.newPage();publicPage.on('pageerror',recordPageError);
    await publicPage.goto(HOST);await publicPage.waitForSelector('footer');
    assert.equal(await publicPage.locator('footer a[href$="#advisor"]').count(),0,'no advisor link in the footer');
    assert.doesNotMatch(await publicPage.innerText('footer'),/Advisor workspace/);
    await publicPage.close();
    // 2. Start on a fresh page in the same browser. The public site's marketplace request can outlive the footer check.
    const p=await ctx.newPage();p.on('pageerror',recordPageError);
    p.on('request',request=>{if(otherProject.test(request.url()))elsewhere.push(request.url());});
    await p.goto(HOST+'#advisor');await p.getByText('Sign in to the advisor workspace.').waitFor({timeout:10000});
    const page=await p.innerText('body');
    for(const bad of [/Open local demo/,/Create account/,/Connect your free Supabase project/,/Project connection/,/Disconnect this device/])assert.doesNotMatch(page,bad);
    assert.equal(await p.locator('.sidebar, .workspace, nav.side').count(),0,'no workspace on screen');
    assert.equal(await p.locator('.cloud-brand').getAttribute('href'),'/','the logo goes home, not to a demo');
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'no sideways scroll at 390px');
    if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'/lock-1-signin-390.png',fullPage:true});
    // 3. Signed in, but not a Kalling advisor: nothing to open, no way to create a firm.
    await p.fill('input[name=email]',user.email);await p.fill('input[name=password]','a-long-password-1');await p.getByRole('button',{name:'Sign in'}).click();
    await p.getByText('This account isn’t a Kalling advisor').waitFor({timeout:10000});
    assert.equal(await p.locator('input[name=name]').count(),0,'no new-firm form');assert.doesNotMatch(await p.innerText('body'),/Create separate firm|Open firm/);
    assert.ok(!rpcs.some(x=>/kalling_create_firm/.test(x)));
    if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'/lock-2-not-advisor-390.png',fullPage:true});
    // 4. A member of Kalling's firm still reaches it, and only it: another firm they belong to isn't listed.
    firms=['f1','f2'];house='f1';await p.reload();await p.getByRole('button',{name:'Open firm'}).waitFor({timeout:10000});
    assert.equal(await p.getByRole('button',{name:'Open firm'}).count(),1,'one firm to open');
    assert.match(await p.locator('.cloud-firm').innerText(),/^Kalling/);assert.doesNotMatch(await p.innerText('body'),/Fictional Other Brokerage/);
    assert.equal(await p.locator('input[name=name]').count(),0,'members do not create firms from kalling.co either');
    // 5. A member of some other firm only: nothing to open, even with that firm remembered in this tab.
    firms=['f2'];house='f1';await p.evaluate(id=>sessionStorage.setItem('kalling-open-firm-v1',id+':f2'),user.id);await p.reload();
    await p.getByText('This account isn’t a Kalling advisor').waitFor({timeout:10000});
    assert.doesNotMatch(await p.innerText('body'),/Fictional Other Brokerage|Open firm/);assert.equal(await p.locator('.sidebar, .workspace, nav.side').count(),0,'the remembered firm did not open');
    // 6. Before the database update is applied the check is skipped, so Kalling's advisors are never locked out.
    firms=['f1'];house='missing';await p.reload();await p.getByRole('button',{name:'Open firm'}).waitFor({timeout:10000});
    assert.ok(rpcs.includes('/rest/v1/rpc/kalling_house_firm'),'the database was asked');
    // 7. On this computer the fictional demo opens as before.
    const d=await (await b.newContext()).newPage();
    await d.addInitScript(()=>localStorage.setItem('kalling-cloud-disconnected-v1','true'));
    await d.goto(DEV+'#advisor');await d.getByRole('button',{name:/Seller inquiries|Sellers/}).first().waitFor({timeout:10000});
    assert.deepEqual(elsewhere,[],'nothing in the advisor workspace went to the project saved on this browser');
    assert.deepEqual(errs,[]);console.log('advisor lock: passed at 390px on kalling.co; demo still opens on this computer');
  }catch(e){console.error(e);process.exitCode=1;}finally{await b.close();}
})();
