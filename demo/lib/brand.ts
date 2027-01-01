// Kalling's press kit: what a journalist, partner or designer may use, in one place (Dec 8, after
// Plasma's footer). Colours and fonts mirror src/design/tokens.css and docs/celestial.md; a test keeps them in step.

export const boilerplate={
  short:'Kalling is a business brokerage for heating, cooling and refrigeration companies in New Jersey and New York.',
  long:'Kalling helps owners of heating, cooling and refrigeration companies in New Jersey and New York sell their businesses, and helps qualified buyers find and buy them. Software prepares the valuation, the listing and the paperwork; a named advisor makes every decision and stays with the owner from the first conversation to closing day. Owners get a free estimate of what their company is worth, and their name stays private until they approve each buyer.',
};

export type BrandColour={name:string;hex:string;use:string;dark?:boolean};
export const brandColours:BrandColour[]=[
  {name:'Morning Ivory',hex:'#F7F5ED',use:'Page background'},
  {name:'Black',hex:'#000000',use:'Text and the logo',dark:true},
  {name:'Electric Sapphire',hex:'#405FFA',use:'Buttons and links',dark:true},
  {name:'Twilight Navy',hex:'#343D68',use:'Dark panels',dark:true},
  {name:'Aurora Jade',hex:'#499F92',use:'Secondary accents',dark:true},
  {name:'Meadow',hex:'#9DAE70',use:'Estimates and highlights',dark:true},
  {name:'Dawn Coral',hex:'#E9ABA0',use:'The one thing waiting on you'},
];

export const brandFonts=[
  {name:'Manrope',use:'Headlines and everything people read and tap'},
  {name:'Hedvig Letters Serif',use:'Money figures and large quotes'},
  {name:'Overused Grotesk',use:'Small caps labels'},
];

export const logoRules=[
  'Use the logo in black on light backgrounds and in Porcelain or white on dark ones.',
  'Keep clear space around it at least as wide as the North Star mark.',
  'Don’t stretch, recolour, outline or add effects to it, and don’t rebuild the wordmark in another font.',
  'Write the name as Kalling, with a capital K and the rest lower case.',
];

/** Press contact. Empty until Kalling has a public press address; the page says so instead of inventing one. */
export const pressEmail='arylamgt@gmail.com';

/** An SVG logo file recoloured for download (the brand files use currentColor). */
export function logoFile(svg:string,colour:string){
  return svg.replace(/<title>[\s\S]*?<\/title>/,'<title>Kalling</title>').replace(/fill="currentColor"/g,`fill="${colour}"`);
}
