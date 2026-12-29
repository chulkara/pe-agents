// The count-up's formatting (aurora redesign, PR 5 of 5). A counted figure is always computed in
// code first (hard rule 6); this only renders the computed string part-way through the count.
// tests/countFrame.test.mjs pins the behaviour: decimal places and comma grouping are kept, words
// around the numbers never change, and p=1 returns the exact original string.

/** A number inside a computed figure: digits with optional comma grouping and decimals. */
export const NUM=/\d[\d,]*(?:\.\d+)?/g;

/** True when the string carries at least one number to count. */
export const hasNumber=(value:string)=>new RegExp(NUM.source).test(value);

/** The value part-way through the count: every number in the string scaled by p, keeping its
 *  decimal places and comma grouping. At p=1 the result is the original string, exactly. */
export const countFrame=(value:string,p:number)=>value.replace(NUM,tok=>{
  const n=parseFloat(tok.replace(/,/g,'')),dec=(tok.split('.')[1]||'').length;
  return tok.includes(',')
    ?(n*p).toLocaleString('en-US',{minimumFractionDigits:dec,maximumFractionDigits:dec})
    :(n*p).toFixed(dec);
});
