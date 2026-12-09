// The advisor workspace is locked on kalling.co (Karan, Dec 8). The app is served as http://kalling.co (proxied to the
// dev server) with the deployed Supabase project mocked. A visitor sees only a sign-in: no local demo, no new accounts,
// no project of their own, and no footer link. An account that is not a Kalling advisor sees nothing to open and cannot
// create a firm. A member still reaches their firm. On this computer the demo opens as before. Nothing reaches a real server.
const {chromium}=require('playwright');const assert=require('node:assert/strict');
const DEV=process.env.BASE||'http://127.0.0.1:4173/',HOST='http://kalling.co/',PROJECT='https://ymbciapnzdmymtthevjp.supabase.co';
const b64=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
const user={id:'00000000-0000-4000-8000-000000000009',aud:'authenticated',role:'authenticated',email:'visitor@example.test',email_confirmed_at:'2026-11-01T00:00:00Z',app_metadata:{provider:'email'},user_metadata:{},created_at:'2026-11-01T00:00:00Z'};
const jwt=[b64({alg:'HS256',typ:'JWT'}),b64({sub:user.id,email:user.email,role:'authenticated',aud:'authenticated',exp:Math.floor(Date.now()/1000)+3600}),'sig'].join('.');
(async()=>{const b=await chromium.launch(),errs=[],elsewhere=[],rpcs=[];let member=false;
  const ctx=await b.newContext({viewport:{width:390,height:844}});
  // A project of someone's own, saved on this browser, must not be used on kalling.co.
  await ctx.addInitScript(()=>localStorage.setItem('kalling-cloud-public-config-v1',JSON.stringify({url:'https://otherproject.supabase.co',publishableKey:'sb_publishable_'+'x'.repeat(30)})));
  await ctx.route('http://kalling.co/**',async r=>{const res=await r.fetch({url:r.request().url().replace('http://kalling.co/',DEV)});await r.fulfill({response:res});});
  await ctx.route(/^https:\/\/(?!ymbciapnzdmymtthevjp)[a-z0-9-]+\.supabase\.co\//,r=>{elsewhere.push(r.request().url());r.abort();});
  await ctx.route(PROJECT+'/**',async r=>{const u=new URL(r.request().url());
    const json=(body,status=200)=>r.fulfill({status,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(body)});
    if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'}});
    if(u.pathname==='/auth/v1/token')return json({access_token:jwt,token_type:'bearer',expires_in:3600,expires_at:Math.floor(Date.now()/1000)+3600,refresh_token:'r1',user});
    if(u.pathname==='/auth/v1/user')return json(user);
    if(u.pathname==='/auth/v1/logout')return r.fulfill({status:204,headers:{'access-control-allow-origin':'*'}});
    if(u.pathname==='/rest/v1/kalling_firms')return json(member?[{id:'f1',name:'Kalling'}]:[]);
    if(u.pathname==='/rest/v1/kalling_members')return json(member?[{firm_id:'f1',user_id:user.id,role:'owner',active:true}]:[]);
    if(u.pathname.startsWith('/rest/v1/rpc/'))rpcs.push(u.pathname);
    return json([]);});
  try{
    const p=await ctx.newPage();p.on('pageerror',e=>{if(!/@vite\/client/.test(e.stack||''))errs.push(e.message);});
    // 1. No footer link on the public site.
    await p.goto(HOST);await p.waitForSelector('footer');
    assert.equal(await p.locator('footer a[href$="#advisor"]').count(),0,'no advisor link in the footer');
    assert.doesNotMatch(await p.innerText('footer'),/Advisor workspace/);
    // 2. A visitor sees a sign-in and nothing else. (The public site's own marketplace connection is not part of this check.)
    elsewhere.length=0;
    await p.goto(HOST+'#advisor');await p.waitForLoadState('load');await p.getByText('Sign in to the advisor workspace.').waitFor({timeout:10000});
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
    // 4. A member of the firm still reaches it.
    member=true;await p.reload();await p.getByRole('button',{name:'Open firm'}).waitFor({timeout:10000});
    assert.equal(await p.locator('input[name=name]').count(),0,'members do not create firms from kalling.co either');
    assert.deepEqual(elsewhere,[],'nothing in the advisor workspace went to the project saved on this browser');
    // 5. On this computer the fictional demo opens as before.
    const d=await (await b.newContext()).newPage();
    await d.addInitScript(()=>localStorage.setItem('kalling-cloud-disconnected-v1','true'));
    await d.goto(DEV+'#advisor');await d.getByRole('button',{name:/Seller inquiries|Sellers/}).first().waitFor({timeout:10000});
    assert.deepEqual(errs,[]);console.log('advisor lock: passed at 390px on kalling.co; demo still opens on this computer');
  }catch(e){console.error(e);process.exitCode=1;}finally{await b.close();}
})();
