import test,{after} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,writeFile,readFile,readdir} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createWorker,createLocalApi} from '../scripts/worker-core.mjs';
import {createDocumentReader,checkReading} from '../scripts/document-reader.mjs';
import {readingToExtract,readOnComputer} from '../lib/documentReader.ts';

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
  const api=createLocalApi(w,{port:0}),port=await api.listen();
  return {dir,seen,api,base:`http://127.0.0.1:${port}`};
}
const post=(base,body,headers={})=>fetch(base+'/v1/read',{method:'POST',headers:{Origin:'https://kalling.co','Content-Type':'application/pdf',...headers},body});

test('a PDF sent from a Kalling page is read on this computer and its working copy deleted',async()=>{
  const s=await setup();
  try{
    const r=await post(s.base,pdf);assert.equal(r.status,200);
    const body=await r.json();
    assert.deepEqual(body.pages.map(p=>p.page),[1,2]);assert.match(body.pages[0].text,/412,345/);assert.equal(body.ocr,'ocrmac');
    const used=await readFile(s.seen,'utf8');
    assert.ok(used.startsWith(join(s.dir,'reading')),'read from the private working folder');
    assert.equal(existsSync(used),false,'the working copy is deleted once read');
    assert.deepEqual(await readdir(join(s.dir,'reading')),[]);
  }finally{await s.api.close();}
});

test('only Kalling pages, only PDFs, nothing larger than 30 MB; a failed read still deletes the copy',async()=>{
  const s=await setup();
  try{
    assert.equal((await post(s.base,pdf,{Origin:'https://evil.example'})).status,403);
    assert.equal((await fetch(s.base+'/v1/read',{method:'POST',headers:{'Content-Type':'application/pdf'},body:pdf})).status,403,'no origin, no read');
    assert.equal((await post(s.base,pdf,{'Content-Type':'application/json'})).status,415);
    const notPdf=await post(s.base,new TextEncoder().encode('hello'));assert.equal(notPdf.status,400);assert.match((await notPdf.json()).error,/not a PDF/);
    const big=new Uint8Array(30*1024*1024+1);big.set(pdf);assert.equal((await post(s.base,big)).status,413);
  }finally{await s.api.close();}
  const f=await setup({fail:true});
  try{
    const r=await post(f.base,pdf);assert.equal(r.status,500);assert.match((await r.json()).error,/Fictional reader failure/);
    assert.equal(existsSync(await readFile(f.seen,'utf8')),false,'deleted after a failed read too');
  }finally{await f.api.close();}
});

test('one read at a time; the reader\'s answer is limited to page numbers and text',async()=>{
  const s=await setup({slow:400});
  try{
    const first=post(s.base,pdf);await new Promise(r=>setTimeout(r,100));
    const second=await post(s.base,pdf);assert.equal(second.status,429);
    assert.equal((await first).status,200);
  }finally{await s.api.close();}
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
  await assert.rejects(readOnComputer(pdf,{fetchImpl:async()=>new Response(JSON.stringify({error:'Docling is not installed for this Python.'}),{status:503})}),/Docling is not installed/);
  const ok=await readOnComputer(pdf,{fetchImpl:async(url,init)=>{assert.equal(url,'http://127.0.0.1:47311/v1/read');assert.equal(init.headers['Content-Type'],'application/pdf');return new Response(JSON.stringify({pages:[{page:1,text:'x'}],engine:'docling',ocr:'',truncated:false}),{status:200});}});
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
