import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';

// Preload the two fonts every first screen uses (Clash Grotesk headlines, Manrope latin text), so text does not
// reflow when they arrive. Only files that exist in the build are preloaded; the others load as usual.
/** @returns {import('vite').Plugin} */
const preloadFonts=()=>({name:'kalling-preload-fonts',apply:'build',transformIndexHtml:{order:'post',handler(_html,ctx){
  const files=Object.keys(ctx.bundle||{}).filter(f=>/ClashGrotesk-(Regular|Medium).*\.woff2$|manrope-latin-wght-normal.*\.woff2$/.test(f));
  return files.map(f=>({tag:'link',attrs:{rel:'preload',as:'font',type:'font/woff2',href:'./'+f,crossorigin:''},injectTo:'head'}));}}});

export default defineConfig({plugins:[react(),preloadFonts()],base:'./',build:{outDir:'dist',sourcemap:false}});
