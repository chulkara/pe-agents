// The owner portal on a deployed address (Codex reviews of #53). The app is served as http://kalling.co (proxied to
// the dev server) with the deployed Supabase project mocked, and the browser holds the two things that used to get in
// an owner's way: a different project saved in Accounts and cloud, and a browser-local demo invitation in the link.
// The owner must still sign in to the deployed project, never see the demo form, and see their real portals, also
// after a reload. A second run checks that a passing outage keeps a real invitation for a retry. Nothing reaches a
// real server. Invitation tokens use the real format (64 hex characters), so the link parser lets them through.
const {chromium}=require('playwright');const assert=require('node:assert/strict');
const DEV=process.env.BASE||'http://127.0.0.1:4173/',HOST='http://kalling.co/',PROJECT='https://ymbciapnzdmymtthevjp.supabase.co';
const b64=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
const user={id:'00000000-0000-4000-8000-000000000001',aud:'authenticated',role:'authenticated',email:'pat@example.test',app_metadata:{provider:'email'},user_metadata:{},created_at:'2026-11-01T00:00:00Z'};
const jwt=[b64({alg:'HS256',typ:'JWT'}),b64({sub:user.id,email:user.email,role:'authenticated',aud:'authenticated',exp:Math.floor(Date.now()/1000)+3600}),'sig'].join('.');
const LOCAL_TOKEN='a1'.repeat(32),REAL_TOKEN='b2'.repeat(32);
const row=(id,name)=>({id,firm_id:'f1',company_id:'c'+id,business_name:name,firm_name:'Kalling',owner_name:'Pat Russo',owner_email:user.email,help:{name:'Karan',email:'karan@kalling.test'},welcome:'',status:'Active',created_at:'2026-11-01T00:00:00Z',invited_at:null,accepted_at:'2026-11-02T00:00:00Z',seller_seen_at:null,firm_seen_at:null});
(async()=>{const b=await chromium.launch(),errs=[],calls=[],elsewhere=[],accepts=[];let onePortal=false;
  const ctx=await b.newContext({viewport:{width:390,height:844}});
  await ctx.addInitScript(LOCAL=>{
    localStorage.setItem('kalling-cloud-public-config-v1',JSON.stringify({url:'https://otherproject.supabase.co',publishableKey:'sb_publishable_'+'x'.repeat(30)}));
    localStorage.setItem('kalling-portal-demo-v1',JSON.stringify({portals:[],invites:[{token:LOCAL,portalId:'p-demo',email:'pat@example.test'}]}));},LOCAL_TOKEN);
  await ctx.route('http://kalling.co/**',async r=>{const res=await r.fetch({url:r.request().url().replace('http://kalling.co/',DEV)});await r.fulfill({response:res});});
  await ctx.route(/^https:\/\/(?!ymbciapnzdmymtthevjp)[a-z0-9-]+\.supabase\.co\//,r=>{elsewhere.push(r.request().url());r.abort();});
  await ctx.route(PROJECT+'/**',async r=>{const u=new URL(r.request().url());calls.push(r.request().method()+' '+u.pathname);
    const json=(body,status=200)=>r.fulfill({status,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(body)});
    if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'}});
    if(u.pathname==='/auth/v1/token')return json({access_token:jwt,token_type:'bearer',expires_in:3600,expires_at:Math.floor(Date.now()/1000)+3600,refresh_token:'r1',user});
    if(u.pathname==='/auth/v1/user')return json(user);
    // The portal list answers a little late, as a real network would, so no check can pass on timing alone (Codex review 6 of #53).
    if(u.pathname==='/rest/v1/kalling_portals'){await new Promise(t=>setTimeout(t,250));return json(onePortal?[row('p1','Russo Heating & Air')]:[row('p1','Russo Heating & Air'),row('p2','Shore Mechanical')]);}
    if(u.pathname.startsWith('/rest/v1/rpc/kalling_portal_accept')){accepts.push(r.request().postDataJSON()?.p_token);return accepts.length===1?json({message:'Service unavailable'},503):json({message:'This invitation has already been used'},400);}
    return json([]);});
  const p=await ctx.newPage();p.on('pageerror',e=>{if(!/@vite\/client/.test(e.stack||''))errs.push(e.message);}); // the dev server's live-reload socket cannot reach the proxied name
  await p.goto(HOST+'#portal='+LOCAL_TOKEN);await p.waitForSelector('.portal-gate');
  assert.doesNotMatch(await p.innerText('.portal-gate'),/Local demo/,'no email-only demo form on a deployed address');
  assert.equal(await p.evaluate(()=>sessionStorage.getItem('kalling-portal-invite')),null,'the local demo invitation is dropped');
  await p.fill('input[name=email]',user.email);await p.fill('input[name=password]','a-long-password-1');await p.getByRole('button',{name:'Sign in'}).click();
  await p.getByText('Choose a business').waitFor({timeout:10000});
  for(const name of ['Russo Heating & Air','Shore Mechanical'])assert.ok(await p.getByText(name).isVisible(),name+' is listed');
  await p.reload();await p.getByText('Choose a business').waitFor({timeout:10000});
  assert.ok(await p.getByText('Shore Mechanical').isVisible(),'the portals are still there after a reload');
  assert.ok(calls.includes('POST /auth/v1/token'),'the password went to the deployed project');
  assert.deepEqual(elsewhere,[],'nothing went to the project saved in Accounts and cloud');
  assert.deepEqual(accepts,[],'the local invitation was never sent to the real portal');
  // A real invitation and a passing outage: the portals still show, the invitation is kept, and a reload retries it;
  // when the portal then says the invitation is used, it is dropped.
  await p.evaluate(()=>localStorage.removeItem('kalling-portal-demo-v1'));
  await p.goto(HOST+'#portal='+REAL_TOKEN);await p.reload();await p.getByText('Choose a business').waitFor({timeout:10000});
  await p.getByText(/could not open your invitation just now/).waitFor();
  assert.equal(await p.evaluate(()=>sessionStorage.getItem('kalling-portal-invite')),REAL_TOKEN,'the invitation is kept after a 503');
  await p.reload();await p.getByText(/can no longer be used/).waitFor({timeout:10000});
  assert.deepEqual(accepts,[REAL_TOKEN,REAL_TOKEN],'the reload retried the invitation');
  assert.equal(await p.evaluate(()=>sessionStorage.getItem('kalling-portal-invite')),null,'a used invitation is dropped');
  await p.getByRole('button',{name:/Shore Mechanical/}).waitFor({timeout:10000}); // the portals still show
  // An owner with a single portal normally goes straight in, but a pending retry keeps the reload message on screen.
  onePortal=true;accepts.length=0;await p.evaluate(t=>sessionStorage.setItem('kalling-portal-invite',t),REAL_TOKEN);await p.reload();
  await p.getByRole('button',{name:/Russo Heating & Air/}).waitFor({timeout:10000});
  assert.ok(await p.getByText(/could not open your invitation just now/).isVisible(),'the single portal is offered, with the retry message still above it');
  assert.deepEqual(errs,[]);console.log('owner on a deployed address: passed');await b.close();})().catch(e=>{console.error(e);process.exit(1);});
