// The press kit as one ZIP file (Karan, Dec 10: "the press kit shouldn't be displayed it should be a zip file for
// people to download"). Built in the browser from the same brand data the site uses, so it can't drift out of date.
import {zipSync,strToU8} from 'fflate';
import {boilerplate,brandColours,logoFile,logoRules,pressEmail} from './brand.ts';

export const pressKitName='kalling-press-kit.zip';

/** The kit's files by path: four recoloured logo SVGs and a plain-text guide. */
export function pressKitFiles(wordmark:string,mark:string):Record<string,string>{
  const pad=(s:string,n:number)=>s+' '.repeat(Math.max(1,n-s.length));
  const guide=[
    'Kalling press kit','',
    'About Kalling','',boilerplate.short,'',boilerplate.long,'',
    'Logo','',
    'logo/kalling-logo-black.svg and logo/kalling-mark-black.svg are for light backgrounds.',
    'logo/kalling-logo-porcelain.svg and logo/kalling-mark-porcelain.svg are for dark backgrounds.','',
    ...logoRules.map(r=>'- '+r),'',
    'Colours','',
    ...brandColours.map(c=>pad(c.name,14)+pad(c.hex,10)+c.use),'',
    ...(pressEmail?['Press contact','',pressEmail,'']:[]),
    'Free to use for coverage of Kalling.',''
  ].join('\n');
  return {
    'Kalling press kit.txt':guide,
    'logo/kalling-logo-black.svg':logoFile(wordmark,'#000000'),
    'logo/kalling-logo-porcelain.svg':logoFile(wordmark,'#F7F3ED'),
    'logo/kalling-mark-black.svg':logoFile(mark,'#000000'),
    'logo/kalling-mark-porcelain.svg':logoFile(mark,'#F7F3ED'),
  };
}

/** The ZIP bytes. A fixed date keeps the file the same every time it's built from the same data. */
export function pressKitZip(wordmark:string,mark:string):Uint8Array{
  const files=pressKitFiles(wordmark,mark),mtime=new Date('2026-12-10T12:00:00Z');
  return zipSync(Object.fromEntries(Object.entries(files).map(([p,t])=>[p,[strToU8(t),{mtime}]])),{level:9});
}
