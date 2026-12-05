// Amounts the way people type them: "$2.5 million", "2.5m", "850k", "$1,950,000". The parsed number is what the
// form uses; the words are never sent anywhere.
const scale:Record<string,number>={k:1e3,thousand:1e3,m:1e6,mm:1e6,mil:1e6,mill:1e6,million:1e6,millions:1e6};

/** Whole dollars, or null when the text is not an amount. An empty field is 0. */
export function parseAmount(text:string):number|null{
  const t=String(text??'').trim().toLowerCase().replace(/\s+/g,' ');
  if(!t)return 0;
  const m=t.match(/^\$? ?((?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?|\.\d+) ?([a-z]+)?\.?$/);
  if(!m)return null;
  const n=Number(m[1].replace(/,/g,'')),word=m[2];
  if(word&&!(word in scale))return null;
  const out=Math.round(n*(word?scale[word]:1));
  return Number.isFinite(out)&&out>=0&&out<=1e11?out:null;
}
/** True when the text uses a word or letter, so the form should echo the number it read. */
export const needsEcho=(text:string)=>/[a-z]/i.test(text);
export const dollars=(n:number)=>'$'+Math.round(n).toLocaleString('en-US');
