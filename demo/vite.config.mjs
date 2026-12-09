import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {projectPagesRoot,siteBase} from './lib/publicRoutes.ts';

// Pages serves 404.html in place, leaving the requested URL intact. Resolve the relative build
// assets against the site root even from a nested path or the GitHub project address.
const pagesFallback=()=>({
  name:'kalling-pages-fallback',
  apply:'build',
  transformIndexHtml:{
    order:'pre',
    handler(html){
      const script=`const projectPagesRoot=${JSON.stringify(projectPagesRoot)};
const siteBase=${siteBase.toString()};
const base=document.createElement('base');
base.href=siteBase(location)+'/';
document.head.append(base);`;
      return html.replace('<head>','<head><script>'+script+'</script>');
    },
  },
  async writeBundle({dir}){
    await writeFile(join(dir,'404.html'),await readFile(join(dir,'index.html')));
  },
});

// Preload the two fonts every first screen uses (Clash Grotesk headlines, Manrope latin text), so text does not
// reflow when they arrive. Only files that exist in the build are preloaded; the others load as usual.
/** @returns {import('vite').Plugin} */
const preloadFonts=()=>({name:'kalling-preload-fonts',apply:'build',transformIndexHtml:{order:'post',handler(_html,ctx){
  const files=Object.keys(ctx.bundle||{}).filter(f=>/ClashGrotesk-(Regular|Medium).*\.woff2$|manrope-latin-wght-normal.*\.woff2$/.test(f));
  return files.map(f=>({tag:'link',attrs:{rel:'preload',as:'font',type:'font/woff2',href:'./'+f,crossorigin:''},injectTo:'head'}));}}});

export default defineConfig({plugins:[react(),pagesFallback(),preloadFonts()],base:'./',build:{outDir:'dist',sourcemap:false}});
