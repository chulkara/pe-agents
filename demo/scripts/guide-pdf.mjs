// Makes the fixed, print-ready PDF of the sale guide for letters and handouts, from the page itself, so the file
// always says what the site says. Run with the site served locally:
//   npm run dev -- --host 127.0.0.1 --port 4173   (in one terminal)
//   npm run guide:pdf -- [Letter|A4] [output.pdf]
// The guide holds no owner data; it is safe to mail or share. Refresh it when the sources are re-checked each quarter.
import {chromium} from 'playwright';
import {writeFile} from 'node:fs/promises';
const BASE=process.env.BASE||'http://127.0.0.1:4173/';
const format=process.argv[2]==='A4'?'A4':'Letter',out=process.argv[3]||`kalling-sale-guide-${format.toLowerCase()}.pdf`;
if(!['127.0.0.1','localhost'].includes(new URL(BASE).hostname)&&!new URL(BASE).hostname.endsWith('kalling.co'))throw Error('Use the local site or kalling.co.');
const b=await chromium.launch();
try{
  const p=await b.newPage();await p.goto(new URL('guide',BASE).href);await p.waitForSelector('.ks-guide-table');
  await p.evaluate(()=>document.fonts.ready);
  await p.waitForFunction(()=>{const i=document.querySelector('.ks-guide-cover-photo');return i&&i.complete&&i.naturalWidth>0;});
  await p.emulateMedia({media:'print'});
  const pdf=await p.pdf({format,printBackground:true});
  const pages=(pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g)||[]).length;
  const want=await p.evaluate(()=>Number([...document.querySelectorAll('.ks-guide-contents-page')].at(-1)?.textContent));
  if(pages!==want)throw Error(`The guide printed on ${pages} pages but its contents expect ${want}. Check the print layout before mailing.`);
  await writeFile(out,pdf);console.log(`Wrote ${out}: ${format}, ${pages} pages.`);
}finally{await b.close();}
