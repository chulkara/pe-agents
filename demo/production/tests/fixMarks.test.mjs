import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';

// Migration 20261205090000: the owner marks a sale-ready fix started or done; a firm writer confirms a done mark.
// The owner and the firm read; nobody else does, and nobody writes the table directly. Fictional people only.
let db,firm,portal,other;
const owner='00000000-0000-0000-0000-0000000000f1',analyst='00000000-0000-0000-0000-0000000000f2',viewer='00000000-0000-0000-0000-0000000000f3',seller='00000000-0000-0000-0000-0000000000f4',stranger='00000000-0000-0000-0000-0000000000f5',seller2='00000000-0000-0000-0000-0000000000f6';
async function as(user,sql,args=[]){await db.exec('begin;set local role authenticated;');await db.query("select set_config('request.jwt.claim.sub',$1,true)",[user||'']);try{const r=await db.query(sql,args);await db.exec('commit;');return r.rows;}catch(e){await db.exec('rollback;');throw e;}}
const one=async(u,sql,a)=>{const r=await as(u,sql,a);return r[0]?Object.values(r[0])[0]:null;};
const mark=(u,key,status,note='',p=portal)=>as(u,'select public.kalling_portal_fix_mark($1,$2,$3,$4)',[p,key,status,note]);
const confirm=(u,key,p=portal)=>as(u,'select public.kalling_portal_fix_confirm($1,$2)',[p,key]);
const marks=(u,p=portal)=>as(u,'select key,status,note,confirmed_by_name,confirmed_at from public.kalling_portal_fix_marks where portal_id=$1 order by key',[p]);
before(async()=>{db=new PGlite();await db.exec(await readFile(new URL('./bootstrap.sql',import.meta.url),'utf8'));
  for(const f of ['001_foundation.sql','20261108215809_kalling_invitation_rls.sql','003_agent_workers.sql','004_owner_portal.sql','20261125060000_kalling_sale_ready.sql','20261205090000_kalling_sale_ready_fix_marks.sql'])await db.exec(await readFile(new URL('../migrations/'+f,import.meta.url),'utf8'));
  for(const [id,e] of [[owner,'o@k.test'],[analyst,'a@k.test'],[viewer,'v@k.test'],[seller,'pat@fictional-hvac.test'],[stranger,'x@k.test'],[seller2,'lee@fictional-cooling.test']])await db.query('insert into auth.users values($1,$2,now())',[id,e]);
  firm=await one(owner,'select public.kalling_create_firm($1,$2)',['Kalling',{firm:{name:'Kalling'},companies:[{id:'co-1',name:'Fictional HVAC'},{id:'co-2',name:'Fictional Cooling'}],deals:[],events:[]}]);
  for(const [u,e,r] of [[analyst,'a@k.test','analyst'],[viewer,'v@k.test','viewer']]){const t=await one(owner,'select public.kalling_invite_member($1,$2,$3)',[firm,e,r]);await one(u,'select public.kalling_accept_invite($1)',[t]);}
  portal=await one(analyst,'select public.kalling_portal_create($1,$2,$3,$4,$5,$6,$7)',[firm,'co-1','Fictional HVAC','Pat Fictional','pat@fictional-hvac.test',{name:'Karan',email:'a@k.test'},'']);
  other=await one(analyst,'select public.kalling_portal_create($1,$2,$3,$4,$5,$6,$7)',[firm,'co-2','Fictional Cooling','Lee Fictional','lee@fictional-cooling.test',{name:'Karan',email:'a@k.test'},'']);
  for(const [p,u] of [[portal,seller],[other,seller2]]){const tok=await one(analyst,'select public.kalling_portal_invite($1)',[p]);await one(u,'select public.kalling_portal_accept($1)',[tok]);}
});
after(async()=>db?.close());

test('only the portal’s own owner marks, and only known items with started or done',async()=>{
  for(const u of [owner,analyst,viewer,stranger,seller2])await assert.rejects(mark(u,'license','Started'),/access denied/,u);
  await assert.rejects(mark(seller,'price','Started'),/not on your sale-ready page/);
  await assert.rejects(mark(seller,'license','Finished'),/started or done/);
  await mark(seller,'license','Started','  Talking to Sam about the master license  ');
  await mark(seller,'owner','Done','x'.repeat(900));
  const rows=await marks(seller);
  assert.deepEqual(rows.map(r=>[r.key,r.status]),[['license','Started'],['owner','Done']]);
  assert.equal(rows[0].note,'Talking to Sam about the master license');assert.equal(rows[1].note.length,500);
});
test('the owner and the firm read the marks; other owners and outsiders do not',async()=>{
  assert.equal((await marks(analyst)).length,2);assert.equal((await marks(viewer)).length,2);assert.equal((await marks(owner)).length,2);
  assert.equal((await marks(stranger)).length,0);assert.equal((await marks(seller2)).length,0,'another owner sees nothing of this portal');
  await mark(seller2,'customer','Started','',other);assert.equal((await marks(seller,other)).length,0);
});
test('only firm writers confirm, and only a done mark; marking again clears the confirmation',async()=>{
  for(const u of [seller,viewer,stranger,seller2])await assert.rejects(confirm(u,'owner'),/access denied/,u);
  await assert.rejects(confirm(analyst,'license'),/not marked this done/);
  await assert.rejects(confirm(analyst,'customer'),/not marked this done/,'no mark at all');
  await confirm(analyst,'owner');
  let r=(await marks(seller)).find(x=>x.key==='owner');assert.equal(r.confirmed_by_name,'Karan');assert.ok(r.confirmed_at);
  await mark(seller,'owner','Started');r=(await marks(seller)).find(x=>x.key==='owner');assert.equal(r.status,'Started');assert.equal(r.confirmed_at,null);assert.equal(r.confirmed_by_name,null);
  await mark(seller,'owner','Clear');assert.deepEqual((await marks(seller)).map(x=>x.key),['license']);
});
test('nobody writes the table directly',async()=>{
  await assert.rejects(as(seller,'insert into public.kalling_portal_fix_marks(portal_id,key,status,marked_by) values($1,$2,$3,$4)',[portal,'customer','Done',seller]),/permission denied/);
  await assert.rejects(as(analyst,"update public.kalling_portal_fix_marks set confirmed_at=now(),confirmed_by=$1,confirmed_by_name='Karan'",[analyst]),/permission denied/);
  await assert.rejects(as(owner,'delete from public.kalling_portal_fix_marks'),/permission denied/);
  assert.equal((await as(null,'select 1 from public.kalling_portal_fix_marks')).length,0,'no account, no rows');
  await db.exec('begin;set local role anon;');await assert.rejects(db.query('select 1 from public.kalling_portal_fix_marks'),/permission denied/);await db.exec('rollback;');
  await db.exec('begin;set local role anon;');await assert.rejects(db.query("select public.kalling_portal_fix_mark($1,'license','Done','')",[portal]),/permission denied/);await db.exec('rollback;');
});
test('a closed portal takes no new marks and hides them from the owner',async()=>{
  await as(analyst,'select public.kalling_portal_update($1,$2)',[portal,{close:true}]);
  await assert.rejects(mark(seller,'license','Done'),/access denied/);
  assert.equal((await marks(seller)).length,0);assert.equal((await marks(analyst)).length,1,'the firm keeps the record');
});
