// Checks the document reader on this Mac: Python, Docling, Apple text recognition, then reads one small fictional PDF
// (the first run downloads Docling's layout models once; after that it works offline). Nothing leaves this computer.
// Run from demo/: npm run reader:check
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {PDFDocument,StandardFonts} from 'pdf-lib';
import {createDocumentReader,pythonPath} from './document-reader.mjs';

const dir=await mkdtemp(join(tmpdir(),'kalling-reader-check-'));
try{
  console.log('Python:',pythonPath());
  const reader=createDocumentReader({stateDir:dir});
  const s=await reader.status();console.log('Docling:',s.detail);
  if(!s.ready)process.exit(1);
  const d=await PDFDocument.create(),page=d.addPage([612,792]),font=await d.embedFont(StandardFonts.Helvetica);
  ['FICTIONAL SAMPLE, NOT REAL TAX DATA','Form 1120-S U.S. Income Tax Return for an S Corporation','For calendar year 2025','21 Ordinary business income (loss) 21 100,000']
    .forEach((t,i)=>page.drawText(t,{x:50,y:740-i*24,size:12,font}));
  const started=Date.now(),r=await reader.read(new Uint8Array(await d.save()));
  console.log(`Read ${r.pages.length} page in ${Math.round((Date.now()-started)/1000)} s, text recognition: ${r.ocr||'default'}.`);
  console.log(r.pages[0]?.text.includes('100,000')?'The document reader works.':'The page was read but the figure was not found. Send Karan the output above.');
}finally{await rm(dir,{recursive:true,force:true});}
