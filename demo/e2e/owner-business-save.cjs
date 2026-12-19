// Follow-up from Codex's review of #107: answers typed on Your business are saved when the owner switches pages, and
// typing in a second box never drops the first. The deployed project is mocked; fictional data only.
const {chromium}=require('playwright');const assert=require('node:assert/strict');
const H=require('./helpers.cjs');
const DEV=process.env.BASE||'http://127.0.0.1:4173/',HOST='http://kalling.co/',PROJECT='https://ymbciapnzdmymtthevjp.supabase.co';
const b64=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
const user={id:'00000000-0000-4000-8000-000000000001',aud:'authenticated',role:'authenticated',email:'pat@example.test',app_metadata:{provider:'email'},user_metadata:{},created_at:'2026-11-01T00:00:00Z'};
const jwt=[b64({alg:'HS256',typ:'JWT'}),b64({sub:user.id,email:user.email,role:'authenticated',aud:'authenticated',exp:Math.floor(Date.now()/1000)+3600}),'sig'].join('.');
const portal={id:'p1',firm_id:'f1',company_id:'cp1',business_name:'Fictional Heating & Air',firm_name:'Kalling',owner_name:'Pat Fictional',owner_email:user.email,help:{name:'Fictional Advisor',email:'advisor@kalling.test'},welcome:'',status:'Active',created_at:'2026-11-01T00:00:00Z',invited_at:null,accepted_at:'2026-11-02T00:00:00Z',seller_seen_at:null,firm_seen_at:null};
(async()=>{const b=await chromium.launch(),errs=[],saves=[];
  const ctx=await b.newContext({viewport:{width:390,height:844}});
  await ctx.route('http://kalling.co/**',async r=>{const res=await r.fetch({url:r.request().url().replace('http://kalling.co/',DEV)});await r.fulfill({response:res});});
  await ctx.route(/^https:\/\/(?!ymbciapnzdmymtthevjp)[a-z0-9-]+\.supabase\.co\//,r=>r.abort());
  await ctx.route(PROJECT+'/**',async r=>{const u=new URL(r.request().url());
    const json=(body,status=200)=>r.fulfill({status,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(body)});
    if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'}});
    if(u.pathname==='/auth/v1/token')return json({access_token:jwt,token_type:'bearer',expires_in:3600,expires_at:Math.floor(Date.now()/1000)+3600,refresh_token:'r1',user});
    if(u.pathname==='/auth/v1/user')return json(user);
    if(u.pathname==='/rest/v1/kalling_portals')return json([portal]);
    if(u.pathname==='/rest/v1/rpc/kalling_portal_access')return json({team:[],seller:[]});
    if(u.pathname==='/rest/v1/rpc/kalling_portal_save_answers'){saves.push(r.request().postDataJSON());return r.fulfill({status:204,headers:{'access-control-allow-origin':'*'}});}
    return json([]);});
  const p=await ctx.newPage();p.on('pageerror',e=>{if(!/@vite\/client/.test(e.stack||''))errs.push(e.message+' '+(e.stack||'').split('\n').slice(1,4).join(' '));});
  await p.goto(HOST+'#owner');
  await p.fill('input[name=email]',user.email);await p.fill('input[name=password]','a-long-password-1');await p.getByRole('button',{name:'Sign in'}).click();
  await p.locator('.pp-body[data-page]').first().waitFor({timeout:15000});
  await H.ownerPage(p,'Your business');
  await p.locator('#portal-about').getByRole('button',{name:'See all questions'}).click();
  const boxes=p.locator('#portal-about textarea');
  await boxes.nth(0).fill('A fictional van started the business.');
  await boxes.nth(1).fill('Fictional residential service.');
  await H.ownerPage(p,'Documents');
  await p.waitForFunction(()=>true);for(let i=0;i<40&&!saves.length;i++)await new Promise(t=>setTimeout(t,100));
  const all=Object.assign({},...saves.map(s=>s.p));
  assert.equal(all.history,'A fictional van started the business.','the first answer is saved when the owner leaves the page');
  assert.equal(all.services,'Fictional residential service.','and the second, typed straight after it');
  assert.ok(saves.every(s=>s.p_portal==='p1'));
  await new Promise(t=>setTimeout(t,1200));
  const n=saves.length;
  await H.ownerPage(p,'Your business');await new Promise(t=>setTimeout(t,1200));
  assert.equal(saves.length,n,'nothing more is saved when nothing was typed');
  // Codex review of #121: a slow save that fails after a newer one succeeded never puts the older answer back.
  let hold=null;const failFirst=[];
  await p.route(PROJECT+'/rest/v1/rpc/kalling_portal_save_answers',async r=>{const body=r.request().postDataJSON();failFirst.push(body.p);
    if(failFirst.length===1){await new Promise(res=>{hold=res;});return r.fulfill({status:500,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({message:'fictional failure'})});}
    return r.fulfill({status:204,headers:{'access-control-allow-origin':'*'}});});
  await p.locator('#portal-about').getByRole('button',{name:'See all questions'}).click();
  await boxes.nth(0).fill('An older fictional answer.');for(let i=0;i<30&&!hold;i++)await new Promise(t=>setTimeout(t,100));
  assert.ok(hold,'the first save is on its way');
  await boxes.nth(0).fill('A newer fictional answer.');for(let i=0;i<30&&failFirst.length<2;i++)await new Promise(t=>setTimeout(t,100));
  assert.equal(failFirst[1]?.history,'A newer fictional answer.','the newer answer is saved');
  hold();await new Promise(t=>setTimeout(t,500));
  await boxes.nth(2).fill('Fictional strengths.');for(let i=0;i<30&&failFirst.length<3;i++)await new Promise(t=>setTimeout(t,100));
  assert.deepEqual(failFirst[2],{strengths:'Fictional strengths.'},'the failed older answer is not sent again');
  errs.splice(0,errs.length,...errs.filter(e=>!/fictional failure/.test(e)));
  assert.deepEqual(errs,[]);console.log('owner business answers kept when switching pages: passed');await b.close();})().catch(e=>{console.error(e);process.exit(1);});
