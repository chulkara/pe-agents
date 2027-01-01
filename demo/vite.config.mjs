import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {fixedPublicPages,projectPagesRoot,siteBase} from './lib/publicRoutes.ts';
import {indexedPages,lastmodFor,pageJsonLd,pageMeta,SITE_ORIGIN} from './lib/siteMeta.ts';

// Pages serves /page from page.html without a trailing-slash redirect, and uses 404.html for missing paths.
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
    const html=String(await readFile(join(dir,'index.html')));
    // Each page's own HTML copy carries its title, description and canonical address, so search and answer
    // engines read the right words without running the app. The 404 copy serves unknown paths and asks not
    // to be indexed. The sitemap lists the public pages on the real domain.
    const esc=t=>t.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
    const org='<script type="application/ld+json">'+JSON.stringify({'@context':'https://schema.org','@type':'ProfessionalService',name:'Kalling',url:SITE_ORIGIN+'/',description:pageMeta[''].description,areaServed:['New Jersey','New York']})+'</'+'script>';
    const withMeta=page=>{
      const m=pageMeta[page],url=SITE_ORIGIN+(page?'/'+page:'/');
      if(!m)return html;
      // The injected <base> roots every relative URL at the site's own base on either host, so a page in a
      // folder (buy/search-funds.html) keeps './assets/...'. Only the font preloads go: the browser's preload
      // scanner fetches them against the folder before the base script runs, a miss on every nested page.
      const out=page.includes('/')?html.replace(/<link rel="preload"[^>]*>/g,''):html;
      return out
        .replace(/<title>[^<]*<\/title>/,'<title>'+esc(m.title)+'</title>')
        .replace(/<meta name="description" content="[^"]*"\/>/,'<meta name="description" content="'+esc(m.description)+'"/>')
        .replace('</head>','<link rel="canonical" href="'+url+'"/><meta property="og:title" content="'+esc(m.title)+'"/><meta property="og:description" content="'+esc(m.description)+'"/><meta property="og:type" content="'+(page.startsWith('resources/')?'article':'website')+'"/><meta property="og:url" content="'+url+'"/>'
          +(page===''?org:'')
          +(pageJsonLd[page]?'<script type="application/ld+json">'+JSON.stringify(pageJsonLd[page])+'</'+'script>':'')
          +'</head>');
    };
    const day=new Date().toISOString().slice(0,10);
    const sitemap='<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
      +indexedPages.map(page=>'  <url><loc>'+SITE_ORIGIN+(page?'/'+page:'/')+'</loc><lastmod>'+lastmodFor(page,day)+'</lastmod></url>').join('\n')
      +'\n</urlset>\n';
    const nested=Object.keys(pageMeta).filter(k=>k.includes('/'));
    for(const page of nested)await mkdir(join(dir,page.split('/').slice(0,-1).join('/')),{recursive:true});
    await Promise.all([
      writeFile(join(dir,'index.html'),withMeta('')),
      writeFile(join(dir,'404.html'),html.replace('<meta name="robots" content="index,follow"/>','<meta name="robots" content="noindex"/>')),
      writeFile(join(dir,'sitemap.xml'),sitemap),
      ...fixedPublicPages.map(page=>writeFile(join(dir,page+'.html'),withMeta(page))),
      ...nested.map(page=>writeFile(join(dir,page+'.html'),withMeta(page))),
    ]);
  },
});

// Preload the fonts every first screen uses (Manrope headlines and text, Georgia figures), so text does
// not reflow when they arrive. Only files that exist in the build are preloaded; the others load as usual.
/** @returns {import('vite').Plugin} */
const preloadFonts=()=>({name:'kalling-preload-fonts',apply:'build',transformIndexHtml:{order:'post',handler(_html,ctx){
  const files=Object.keys(ctx.bundle||{}).filter(f=>/manrope-latin-(400|500)-normal.*\.woff2$|OverusedGrotesk-latin.*\.woff2$|hedvig-letters-serif-latin-400-normal.*\.woff2$/.test(f));
  return files.map(f=>({tag:'link',attrs:{rel:'preload',as:'font',type:'font/woff2',href:'./'+f,crossorigin:''},injectTo:'head'}));}}});

export default defineConfig({plugins:[react(),pagesEntries(),preloadFonts()],base:'./',build:{outDir:'dist',sourcemap:false}});
