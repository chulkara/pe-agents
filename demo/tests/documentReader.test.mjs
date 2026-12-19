import test,{after} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,writeFile,readFile,readdir} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createWorker,createLocalApi,readerOriginsFor} from '../scripts/worker-core.mjs';
import {mkdir} from 'node:fs/promises';
import {createDocumentReader,checkReading} from '../scripts/document-reader.mjs';
import {readingToExtract,readOnComputer,ReaderKeyNeeded} from '../lib/documentReader.ts';

// Dec 16: scanned PDFs read on the research computer. A stand-in reader replaces Docling here; it records the path
// it was given, so the test can check the working copy is gone. Fictional files only.
const dirs=[];after(async()=>{for(const d of dirs)await rm(d,{recursive:true,force:true});});
const tmp=async()=>{const d=await mkdtemp(join(tmpdir(),'kalling-reader-'));dirs.push(d);return d;};
const pdf=new TextEncoder().encode('%PDF-1.7\nfictional scanned return\n%%EOF');

async function setup({fail=false,slow=0}={}){
  const dir=await tmp(),seen=join(dir,'seen.txt'),fake=join(dir,'fake-reader.mjs');
  await writeFile(fake,`import {readFileSync,writeFileSync} from 'node:fs';const f=process.argv[2];writeFileSync(${JSON.stringify(seen)},f);
    if(!readFileSync(f,'latin1').startsWith('%PDF-'))process.exit(3);${fail?"console.error('Fictional reader failure');process.exit(1);":''}
    await new Promise(r=>setTimeout(r,${slow}));
    process.stdout.write(JSON.stringify({engine:'docling',ocr:'ocrmac',pages:[{page:1,text:'Form 1120-S U.S. Income Tax Return for an S Corporation\\nFor calendar year 2024\\n22 Ordinary business income (loss) . . . 22 412,345'},{page:2,text:''}]}));`);
  const reader=createDocumentReader({stateDir:dir,command:[process.execPath,fake]});
  const w=createWorker({stateDir:dir,reader,request:async p=>p==='/api/status'?{cloud:{disabled:true}}:p==='/api/tags'?{models:[]}:{},timing:{idle:60000}});
  await w.start();
  const api=createLocalApi(w,{port:0}),port=await api.listen(),key=await w.readerKey();
  return {dir,seen,api,w,key,base:`http://127.0.0.1:${port}`};
}
let currentKey='';
const post=(base,body,headers={})=>fetch(base+'/v1/read',{method:'POST',headers:{Origin:'https://kalling.co','Content-Type':'application/pdf','X-Kalling-Reader-Key':currentKey,...headers},body});

test('a PDF sent from a Kalling page is read on this computer and its working copy deleted',async()=>{
  const s=await setup();currentKey=s.key;
  try{
    const r=await post(s.base,pdf);assert.equal(r.status,200);
    const body=await r.json();
    assert.deepEqual(body.pages.map(p=>p.page),[1,2]);assert.match(body.pages[0].text,/412,345/);assert.equal(body.ocr,'ocrmac');
    const used=await readFile(s.seen,'utf8');
    assert.ok(used.startsWith(join(s.dir,'reading')),'read from the private working folder');
    assert.equal(existsSync(used),false,'the working copy is deleted once read');
    assert.deepEqual(await readdir(join(s.dir,'reading')),[]);
  }finally{await s.api.close();await s.w.stop();}
});

test('only Kalling pages, only PDFs, nothing larger than 30 MB; a failed read still deletes the copy',async()=>{
  const s=await setup();currentKey=s.key;
  try{
    assert.equal((await post(s.base,pdf,{Origin:'https://evil.example'})).status,403);
    assert.equal((await fetch(s.base+'/v1/read',{method:'POST',headers:{'Content-Type':'application/pdf'},body:pdf})).status,403,'no origin, no read');
    assert.equal((await post(s.base,pdf,{'Content-Type':'application/json'})).status,415);
    const notPdf=await post(s.base,new TextEncoder().encode('hello'));assert.equal(notPdf.status,400);assert.match((await notPdf.json()).error,/not a PDF/);
    const big=new Uint8Array(30*1024*1024+1);big.set(pdf);assert.equal((await post(s.base,big)).status,413);
  }finally{await s.api.close();await s.w.stop();}
  const f=await setup({fail:true});currentKey=f.key;
  try{
    const r=await post(f.base,pdf);assert.equal(r.status,500);assert.match((await r.json()).error,/Fictional reader failure/);
    assert.equal(existsSync(await readFile(f.seen,'utf8')),false,'deleted after a failed read too');
  }finally{await f.api.close();await f.w.stop();}
});

test('one read at a time; the reader\'s answer is limited to page numbers and text',async()=>{
  const s=await setup({slow:400});currentKey=s.key;
  try{
    // Both at once, including the very first read after start: one reads, the other is told to wait.
    const both=await Promise.all([post(s.base,pdf),post(s.base,pdf)]);
    assert.deepEqual(both.map(r=>r.status).sort(),[200,429]);
  }finally{await s.api.close();await s.w.stop();}
  assert.throws(()=>checkReading({pages:[{page:'x',text:'a'}]}),/without a number/);
  const r=checkReading({pages:[{page:1,text:'a'.repeat(500000),extra:'dropped'}],ocr:'ocrmac'});
  assert.deepEqual(Object.keys(r.pages[0]),['page','text']);assert.equal(r.pages[0].text.length,400000);assert.equal(r.truncated,true);
});

test('the browser turns a reading into a saved extract, and says what to do when the research computer is not there',async()=>{
  const e=await readingToExtract('file-1',{pages:[{page:1,text:'Form 941'},{page:2,text:''}],engine:'docling',ocr:'ocrmac',truncated:false});
  assert.deepEqual([e.status,e.extractor,e.pages.length],['ok','kalling-docling-1',1],'a blank page is not kept');assert.match(e.textHash,/^[0-9a-f]{64}$/);
  assert.match(e.note,/Read on the research computer/);
  const empty=await readingToExtract('file-2',{pages:[{page:1,text:''}],engine:'docling',ocr:'ocrmac',truncated:false});
  assert.equal(empty.status,'scanned');
  await assert.rejects(readOnComputer(pdf,{fetchImpl:async()=>{throw TypeError('Failed to fetch');}}),/Start the Kalling research computer on this Mac/);
  const tried=[];await assert.rejects(readOnComputer(pdf,{key:'k',fetchImpl:async(url,init)=>{tried.push([url,init.headers['X-Kalling-Reader-Key']]);if(url.includes('47311'))throw TypeError('refused');return new Response(JSON.stringify({error:'Enter this Mac\'s reader key.',needsKey:true}),{status:401});}}),ReaderKeyNeeded);
  assert.deepEqual(tried,[['http://127.0.0.1:47311/v1/read/check','k'],['http://127.0.0.1:47312/v1/read/check','k']],'the local demo port first, then the pilot reader; no PDF sent to either');
  const notReady=async(url)=>url.endsWith('/check')?new Response(JSON.stringify({reader:{ready:false,detail:'Docling is not installed for this Python.'}}),{status:200}):new Response('{}',{status:500});
  await assert.rejects(readOnComputer(pdf,{fetchImpl:notReady}),/Docling is not installed/);
  const ok=await readOnComputer(pdf,{fetchImpl:async(url,init)=>{if(url.endsWith('/check'))return new Response(JSON.stringify({reader:{ready:true}}),{status:200});assert.equal(url,'http://127.0.0.1:47311/v1/read');assert.equal(init.headers['Content-Type'],'application/pdf');return new Response(JSON.stringify({pages:[{page:1,text:'x'}],engine:'docling',ocr:'',truncated:false}),{status:200});}});
  // Fifth review of #115: the demo's worker refuses the pilot's key, the pilot takes it, and only the pilot gets the PDF.
  const sent=[];const pilot=await readOnComputer(pdf,{key:'pilot',fetchImpl:async(url,init)=>{
    if(url.endsWith('/check'))return url.includes('47311')?new Response(JSON.stringify({needsKey:true}),{status:401}):new Response(JSON.stringify({reader:{ready:true}}),{status:200});
    sent.push(url);return new Response(JSON.stringify({pages:[{page:1,text:'p'}],engine:'docling',ocr:'',truncated:false}),{status:200});}});
  assert.deepEqual(sent,['http://127.0.0.1:47312/v1/read']);assert.equal(pilot.pages[0].text,'p');
  assert.equal(ok.pages.length,1);
});

test('the reader\'s Python: an explicit choice, else its own environment outside the repo, else python3',async()=>{
  const {pythonPath}=await import('../scripts/document-reader.mjs');
  const home=await tmp();
  assert.equal(pythonPath({KALLING_PYTHON:'/opt/fictional/python'}),'/opt/fictional/python');
  assert.equal(pythonPath({HOME:home}),'python3');
  const {mkdir}=await import('node:fs/promises');await mkdir(join(home,'.kalling-reader','bin'),{recursive:true});await writeFile(join(home,'.kalling-reader','bin','python'),'');
  assert.equal(pythonPath({HOME:home}),join(home,'.kalling-reader','bin','python'));
});


test('review of #115: the reader key, Kalling\'s own sites only, and copies left by an interrupted read removed at start',async()=>{
  const s=await setup();currentKey=s.key;
  try{
    assert.match(s.key,/^[0-9a-f]{64}$/);
    const none=await post(s.base,pdf,{'X-Kalling-Reader-Key':''});assert.equal(none.status,401);assert.equal((await none.json()).needsKey,true);
    assert.equal((await post(s.base,pdf,{'X-Kalling-Reader-Key':'0'.repeat(64)})).status,401);
    assert.equal((await post(s.base,pdf,{Origin:'http://127.0.0.1:4173'})).status,403,'development pages are not trusted by default');
    assert.deepEqual(readerOriginsFor({}),['https://kalling.co','https://www.kalling.co','https://chulkara.github.io']);
    assert.ok(readerOriginsFor({KALLING_DEV_ORIGINS:'1'}).includes('http://127.0.0.1:4173'));
    assert.equal((await post(s.base,pdf)).status,200);
  }finally{await s.api.close();await s.w.stop();}
  // A read interrupted by a stop leaves its copy; the next start removes it before serving anything.
  const dir=await tmp();await mkdir(join(dir,'reading'),{recursive:true});await writeFile(join(dir,'reading','left-over.pdf'),pdf);
  const reader=createDocumentReader({stateDir:dir,command:[process.execPath,'-e','0']});
  const w=createWorker({stateDir:dir,reader,request:async p=>p==='/api/status'?{cloud:{disabled:true}}:p==='/api/tags'?{models:[]}:{}});
  await w.start();assert.equal(existsSync(join(dir,'reading','left-over.pdf')),false);await w.stop();
});

test('review of #115: the hosted pilot\'s reader-only port reads documents and nothing else',async()=>{
  const s=await setup();currentKey=s.key;await s.api.close();
  const api=createLocalApi(s.w,{port:0,readerOnly:true}),port=await api.listen(),base=`http://127.0.0.1:${port}`;
  try{
    assert.equal((await post(base,pdf)).status,200);
    const jobs=await fetch(base+'/v1/jobs',{method:'POST',headers:{Origin:'https://kalling.co','Content-Type':'application/json'},body:'{}'});assert.equal(jobs.status,404);
    assert.equal((await post(base,pdf,{Origin:'http://127.0.0.1:4173'})).status,403);
    const st=await (await fetch(base+'/v1/status')).json();assert.deepEqual(Object.keys(st),['reader']);
  }finally{await api.close();await s.w.stop();}
});

test('the reader key is made once, even when the worker and a page ask for it at the same moment',async()=>{
  const dir=await tmp(),reader=createDocumentReader({stateDir:dir,command:[process.execPath,'-e','']});
  const keys=await Promise.all([reader.key(),reader.key(),reader.key()]);
  assert.equal(new Set(keys).size,1);assert.equal((await readFile(join(dir,'reader-key'),'utf8')).trim(),keys[0]);
  // A second reader on the same folder (the reader-key command) finds the same key, never a new one.
  assert.equal(await createDocumentReader({stateDir:dir,command:[process.execPath,'-e','']}).key(),keys[0]);
  assert.equal(await reader.allows(keys[0]),true);
});

test('fifth review of #115: separate processes agree on one key, even racing; a damaged key is replaced; the check endpoint',async()=>{
  const dir=await tmp(),mk=()=>createDocumentReader({stateDir:dir,command:[process.execPath,'-e','']});
  // Ten readers, as if ten processes, start at once: each keeps the key that is on disk.
  const keys=await Promise.all(Array.from({length:10},()=>mk().key()));
  const disk=(await readFile(join(dir,'reader-key'),'utf8')).trim();
  assert.deepEqual([...new Set(keys)],[disk]);
  assert.deepEqual((await readdir(dir)).filter(f=>f.endsWith('.tmp')),[],'no temporary files left');
  // A second process launched by a separate node binary agrees too.
  const {execFileSync}=await import('node:child_process');
  const other=execFileSync(process.execPath,['--input-type=module','-e',`import {createDocumentReader} from ${JSON.stringify(new URL('../scripts/document-reader.mjs',import.meta.url).href)};console.log(await createDocumentReader({stateDir:${JSON.stringify(dir)},command:['x']}).key());`]).toString().trim();
  assert.equal(other,disk);
  const bad=await tmp();await writeFile(join(bad,'reader-key'),'half');
  const fixed=await createDocumentReader({stateDir:bad,command:['x']}).key();
  assert.match(fixed,/^[0-9a-f]{64}$/);assert.equal((await readFile(join(bad,'reader-key'),'utf8')).trim(),fixed);
  const s=await setup();
  try{
    const check=(key,origin='https://kalling.co')=>fetch(s.base+'/v1/read/check',{method:'POST',headers:{Origin:origin,'X-Kalling-Reader-Key':key}});
    const ok=await check(s.key);assert.equal(ok.status,200);assert.equal((await ok.json()).reader.ready,true);
    assert.equal((await check('0'.repeat(64))).status,401);
    assert.equal((await check(s.key,'https://evil.example')).status,403);
  }finally{await s.api.close();await s.w.stop();}
});

test('sixth review of #115: a damaged key repaired by many processes at once ends with one key for all',async()=>{
  for(let round=0;round<3;round++){
    const dir=await tmp();await writeFile(join(dir,'reader-key'),'not-a-key\n');
    const keys=await Promise.all(Array.from({length:12},()=>createDocumentReader({stateDir:dir,command:['x']}).key()));
    const disk=(await readFile(join(dir,'reader-key'),'utf8')).trim();
    assert.match(disk,/^[0-9a-f]{64}$/);assert.deepEqual([...new Set(keys)],[disk]);
    assert.deepEqual((await readdir(dir)).filter(f=>f!=='reader-key'),[],'no lock or temporary files left');
  }
  // Separate node processes repairing the same damaged key agree as well.
  const dir=await tmp();await writeFile(join(dir,'reader-key'),'damaged\n');
  const {execFile}=await import('node:child_process'),{promisify}=await import('node:util');
  const src=`import {createDocumentReader} from ${JSON.stringify(new URL('../scripts/document-reader.mjs',import.meta.url).href)};console.log(await createDocumentReader({stateDir:${JSON.stringify(dir)},command:['x']}).key());`;
  const outs=await Promise.all(Array.from({length:6},()=>promisify(execFile)(process.execPath,['--input-type=module','-e',src]).then(r=>r.stdout.trim())));
  assert.deepEqual([...new Set(outs)],[(await readFile(join(dir,'reader-key'),'utf8')).trim()]);
});
