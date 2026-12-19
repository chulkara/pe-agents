// The research computer's document reader (Dec 16): one PDF in, its text page by page out, read with Docling on this
// computer. The file is written to a private working folder for the read and deleted as soon as the read ends, whether
// it worked or not. Nothing is sent anywhere.
import {spawn} from 'node:child_process';
import {mkdir,writeFile,rm,readFile,link,rename,stat} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {randomUUID,randomBytes,timingSafeEqual,createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {homedir} from 'node:os';

const here=dirname(fileURLToPath(import.meta.url));
export const READER_VERSION='kalling-docling-1';
export const MAX_PDF_BYTES=30*1024*1024;
const MAX_PAGES=60,MAX_CHARS=400000;

/** Python with Docling: KALLING_PYTHON, else the reader's own environment in ~/.kalling-reader (kept outside the repo
 *  and the installed worker, so updates never touch it), else python3. */
export function pythonPath(env=process.env){
  if(env.KALLING_PYTHON)return env.KALLING_PYTHON;
  const own=join(env.HOME||homedir(),'.kalling-reader','bin','python');
  return existsSync(own)?own:'python3';
}

function run(cmd,args,{timeoutMs,signal}={}){
  return new Promise((resolve,reject)=>{
    const p=spawn(cmd,args,{stdio:['ignore','pipe','pipe']});let out='',err='',done=false;
    const t=setTimeout(()=>{p.kill('SIGKILL');finish(Error('Reading took too long and was stopped.'));},timeoutMs);
    const finish=(e,v)=>{if(done)return;done=true;clearTimeout(t);signal?.removeEventListener('abort',abort);e?reject(e):resolve(v);};
    const abort=()=>{p.kill('SIGKILL');finish(Error('Reading was stopped.'));};
    signal?.addEventListener('abort',abort,{once:true});
    p.stdout.on('data',d=>{out+=d;if(out.length>8_000_000){p.kill('SIGKILL');finish(Error('The reader returned too much text.'));}});
    p.stderr.on('data',d=>{err=(err+d).slice(-4000);});
    p.on('error',e=>finish(Error(e.code==='ENOENT'?'Python was not found on this computer.':String(e.message))));
    p.on('close',code=>code===0?finish(null,out):finish(Error((err.trim().split('\n').at(-1)||`The reader stopped (code ${code}).`).slice(0,300))));
  });
}

/** The reader. Whether Docling is installed for the Python it uses is checked once, then remembered. */
export function createDocumentReader({stateDir,command,env=process.env,timeoutMs=10*60*1000}={}){
  const cmd=command||[pythonPath(env),join(here,'docling_read.py')];
  let ready=null,busy=false;
  async function check(){
    if(command)return {ready:true,detail:'Test reader.'};
    try{await run(cmd[0],['-c','import docling'],{timeoutMs:60000});return {ready:true,detail:'Docling is installed.'};}
    catch(e){return {ready:false,detail:/No module named/.test(e.message)?'Docling is not installed for this Python. See the document reader steps in the PR.':e.message};}
  }
  let keyMade=null;
  return {
    async status(){if(!ready)ready=await check();return ready;},
    /** Removes working copies left by a read that never finished (the worker was stopped or the Mac shut down). Run at
     *  every start, before anything is served (review of #115). */
    async cleanup(){await rm(join(stateDir,'reading'),{recursive:true,force:true});},
    /** This Mac's reader key: random, made once, kept in the worker's private folder. A page must send it to read. */
    /** Made once: concurrent first calls share one key. The key is written in full to a private temporary file and only
     *  then linked into place, so another process (the reader-key command, or a second worker) never sees a half-written
     *  key, and whoever links second reads the first key instead of keeping its own (fifth review of #115). */
    key(){
      return keyMade??=(async()=>{
        const file=join(stateDir,'reader-key');
        const onDisk=async()=>{try{const k=(await readFile(file,'utf8')).trim();return /^[0-9a-f]{64}$/.test(k)?k:'';}catch{return '';}};
        const had=await onDisk();if(had)return had;
        await mkdir(stateDir,{recursive:true,mode:0o700});
        const tmp=join(stateDir,`reader-key.${randomUUID()}.tmp`);
        try{
          await writeFile(tmp,randomBytes(32).toString('hex')+'\n',{mode:0o600,flag:'wx'});
          try{await link(tmp,file);}catch(e){if(e.code!=='EEXIST')throw e;}
          let k=await onDisk();
          if(k)return k;
          // A damaged key file (not 64 hex characters) is repaired by one process at a time, holding a lock file that
          // is made exclusively: the others wait, then use the repaired key (sixth review of #115). A lock older than
          // 10 seconds was left by a process that stopped mid-repair and is cleared.
          const lock=file+'.lock';
          for(let i=0;;i++){
            try{await writeFile(lock,String(process.pid),{mode:0o600,flag:'wx'});break;}
            catch(e){
              if(e.code!=='EEXIST')throw e;
              k=await onDisk();if(k)return k;
              const age=await stat(lock).then(x=>Date.now()-x.mtimeMs,()=>0);if(age>10000)await rm(lock,{force:true});
              if(i>400)throw Error('The reader key is being repaired by another process. Try again.');
              await new Promise(r=>setTimeout(r,25));
            }
          }
          try{k=await onDisk();if(!k){await rename(tmp,file);k=await onDisk();}}
          finally{await rm(lock,{force:true});}
          if(!k)throw Error('The reader key could not be saved.');
          return k;
        }finally{await rm(tmp,{force:true});}
      })().catch(e=>{keyMade=null;throw e;});
    },
    async allows(given){
      const k=await this.key(),a=createHash('sha256').update(String(given||'')).digest(),b=createHash('sha256').update(k).digest();
      return timingSafeEqual(a,b);
    },
    status0(){return ready||{ready:false,detail:'Not checked yet.'};},
    /** Reads one PDF. One read at a time; a second request waits for the first to finish. */
    async read(bytes,{signal}={}){
      const bad=m=>Object.assign(Error(m),{status:400});
      if(!(bytes instanceof Uint8Array)||!bytes.length)throw bad('Send a PDF file.');
      if(bytes.length>MAX_PDF_BYTES)throw Object.assign(Error('This PDF is larger than 30 MB.'),{status:413});
      if(Buffer.from(bytes.subarray(0,5)).toString('latin1')!=='%PDF-')throw bad('This file is not a PDF.');
      // The slot is taken before anything waits, so two requests arriving together never both read (review of #115).
      if(busy)throw Object.assign(Error('Another document is being read. Try again in a minute.'),{status:429});
      busy=true;
      const dir=join(stateDir,'reading'),file=join(dir,randomUUID()+'.pdf');
      try{
        const s=await this.status();if(!s.ready)throw Object.assign(Error(s.detail),{status:503});
        await mkdir(dir,{recursive:true,mode:0o700});
        await writeFile(file,bytes,{mode:0o600});
        const raw=await run(cmd[0],[...cmd.slice(1),file],{timeoutMs,signal});
        return checkReading(JSON.parse(raw));
      }finally{busy=false;await rm(file,{force:true});}
    },
  };
}

/** Only page numbers and text come back, within the same limits as the browser reader. */
export function checkReading(r){
  if(!r||!Array.isArray(r.pages))throw Error('The reader returned no pages.');
  const pages=[];let chars=0;
  for(const p of r.pages.slice(0,MAX_PAGES)){
    const page=Number(p?.page),text=typeof p?.text==='string'?p.text.replace(/\u0000/g,'').trim():'';
    if(!Number.isInteger(page)||page<1||page>10000)throw Error('The reader returned a page without a number.');
    const room=Math.max(0,MAX_CHARS-chars);const t=text.slice(0,room);chars+=t.length;pages.push({page,text:t});
  }
  return {pages,engine:'docling',ocr:typeof r.ocr==='string'?r.ocr.slice(0,20):'',truncated:r.pages.length>MAX_PAGES||chars>=MAX_CHARS};
}
