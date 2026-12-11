import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {fixedPublicPages,projectPagesRoot,siteBase} from './lib/publicRoutes.ts';

// Fixed pages have directory indexes. Pages serves 404.html in place for other paths.
// Resolve relative assets against the site root from either entry and on the GitHub project address.
const pagesEntries=()=>({
  name:'kalling-pages-entries',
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
    const html=await readFile(join(dir,'index.html'));
    await Promise.all([
      writeFile(join(dir,'404.html'),html),
      ...fixedPublicPages.map(async page=>{
        const pageDir=join(dir,page);
        await mkdir(pageDir,{recursive:true});
        await writeFile(join(pageDir,'index.html'),html);
      }),
    ]);
  },
});

// Preload the two fonts every first screen uses (Overused Grotesk headlines, Manrope latin text), so text does not
// reflow when they arrive. Only files that exist in the build are preloaded; the others load as usual.
/** @returns {import('vite').Plugin} */
const preloadFonts=()=>({name:'kalling-preload-fonts',apply:'build',transformIndexHtml:{order:'post',handler(_html,ctx){
  const files=Object.keys(ctx.bundle||{}).filter(f=>/OverusedGrotesk-latin.*\.woff2$|manrope-latin-wght-normal.*\.woff2$/.test(f));
  return files.map(f=>({tag:'link',attrs:{rel:'preload',as:'font',type:'font/woff2',href:'./'+f,crossorigin:''},injectTo:'head'}));}}});

export default defineConfig({plugins:[react(),pagesEntries(),preloadFonts()],base:'./',build:{outDir:'dist',sourcemap:false}});
