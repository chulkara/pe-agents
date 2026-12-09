// Migration 20261208100000 against real PostgreSQL: new firms by invitation only (Karan, Dec 8).
import {test} from 'node:test';import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';import {PGlite} from '@electric-sql/pglite';
import {marketplaceFixture} from './marketplace-helpers.mjs';
const ws=name=>({firm:{name},companies:[],deals:[],events:[]});
const create=(one,u,name)=>one(u,'select public.kalling_create_firm($1,$2)',[name,ws(name)]);

test('only the house owner, or an account Kalling added, can create a firm',async()=>{
  const {db,one,as,owner,buyer,other,viewer,outsider,ids}=await marketplaceFixture({firmCreators:[]});
  try{
    for(const [u,who] of [[outsider,'a stranger'],[buyer,'a buyer'],[viewer,'a viewer in the house firm']])
      await assert.rejects(create(one,u,'Fictional Shell Firm'),/by invitation only/,who+' cannot create a firm');
    assert.equal((await db.query('select count(*)::int n from public.kalling_firms')).rows[0].n,1,'nothing was created');
    assert.ok(await create(one,owner,'Fictional Second Brokerage'),'the house owner still can');
    await assert.rejects(as(other,'select * from kalling_private.firm_creators'),/permission denied/,'nobody signed in can read or add to the list');
    await assert.rejects(as(other,"insert into kalling_private.firm_creators(user_id) values(auth.uid())"),/permission denied/);
    await db.query("insert into kalling_private.firm_creators(user_id,note) values($1,'Fictional test account')",[other]);
    assert.ok(await create(one,other,'Fictional Test Firm'),'an account Karan adds can');
    assert.equal((await as(other,'select name from public.kalling_firms order by created_at')).map(r=>r.name).join(),'Fictional Test Firm','and sees only its own firm');
    await assert.rejects(as(null,'select public.kalling_create_firm($1,$2)',['x',ws('x')],'anon'),/permission denied/);
    assert.equal(ids.length,6);
  }finally{await db.close();}
});

test('a brand-new project can still create its first firm',async()=>{
  const db=new PGlite();await db.exec(await readFile(new URL('./bootstrap.sql',import.meta.url),'utf8'));
  const files=(await readdir(new URL('../migrations/',import.meta.url))).filter(f=>f.endsWith('.sql')&&!f.startsWith('002')).sort();
  for(const f of files)await db.exec(await readFile(new URL('../migrations/'+f,import.meta.url),'utf8'));
  const [a,b]=[crypto.randomUUID(),crypto.randomUUID()];
  for(const [id,i] of [[a,1],[b,2]])await db.query('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())',[id,`fictional-${i}@first.invalid`]);
  const one=async(u,sql,args)=>{await db.exec('begin;set local role authenticated');try{await db.query("select set_config('request.jwt.claim.sub',$1,true)",[u]);const r=await db.query(sql,args);await db.exec('commit');return Object.values(r.rows[0])[0];}catch(e){await db.exec('rollback');throw e;}};
  try{
    // Two accounts on an empty project can't both pass the first-firm check: creating a firm holds one project-wide
    // lock until the transaction ends, so a second account's call waits and then sees the first firm.
    await db.exec('begin;set local role authenticated');
    try{await db.query("select set_config('request.jwt.claim.sub',$1,true)",[a]);
      assert.ok((await db.query('select public.kalling_create_firm($1,$2) id',['Fictional First Firm',ws('Fictional First Firm')])).rows[0].id,'the first firm on a new project');
      await db.exec('reset role');
      const held=(await db.query("select count(*)::int n from pg_locks where locktype='advisory' and granted and pid=pg_backend_pid() and objid=(hashtext('kalling_create_firm')::bigint & 4294967295)")).rows[0].n;
      assert.equal(held,1,'the project-wide firm creation lock is held until commit');
      await db.exec('commit');
    }catch(e){await db.exec('rollback');throw e;}
    assert.equal((await db.query("select count(*)::int n from pg_locks where locktype='advisory'")).rows[0].n,0,'and released after');
    await assert.rejects(create(one,b,'Fictional Shell Firm'),/by invitation only/,'after that, invitation only');
  }finally{await db.close();}
});

test('kalling.co opens only Kalling\'s own firm: kalling_house_firm answers for house members only',async()=>{
  const {db,one,as,owner,buyer,other,viewer,outsider}=await marketplaceFixture({firmCreators:[]});
  try{
    const house=(await db.query('select kalling_private.house() id')).rows[0].id;
    for(const [u,who] of [[owner,'the house owner'],[viewer,'a viewer in the house firm']])assert.equal(await one(u,'select public.kalling_house_firm()'),house,who);
    await db.query("insert into kalling_private.firm_creators(user_id,note) values($1,'Fictional test account')",[other]);
    assert.ok(await create(one,other,'Fictional Other Brokerage'));
    for(const [u,who] of [[other,'an owner of a different firm'],[buyer,'a buyer'],[outsider,'a stranger']])assert.equal(await one(u,'select public.kalling_house_firm()'),null,who);
    await assert.rejects(as(null,'select public.kalling_house_firm()',[],'anon'),/permission denied/);
  }finally{await db.close();}
});
