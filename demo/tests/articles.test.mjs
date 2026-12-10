import test from 'node:test';
import assert from 'node:assert/strict';
import {articles as published,publishedArticles,articleFor,parseBody,inline} from '../lib/articles.ts';
import {articleDrafts} from '../lib/articleDrafts.ts';
const articles=[...published,...articleDrafts];
import {resources} from '../lib/resources.ts';

test('drafts are never listed or served on the public site; they preview only locally',()=>{
  assert.ok(articleDrafts.every(a=>a.status==='draft'),'drafts stay drafts until Karan approves');
  // Article 1 published Dec 9 (Karan: "just publish article 1 to see how it looks"); the rest stay drafts.
  assert.deepEqual(publishedArticles().map(a=>[a.slug,a.status,a.published]),[['what-a-buyer-looks-for','published','2026-12-09']]);
  assert.deepEqual(resources.filter(r=>r.kind==='Article').map(r=>r.href),['/resources/what-a-buyer-looks-for']);
  assert.equal(articleFor('what-a-buyer-looks-for').title,'What a buyer looks for in an HVAC company');
  assert.ok(!articleDrafts.some(a=>a.slug==='what-a-buyer-looks-for'),'not kept as a draft too');
  for(const d of articleDrafts){assert.equal(articleFor(d.slug),undefined,d.slug+' is not served publicly');assert.equal(articleFor(d.slug,articleDrafts).slug,d.slug);}
  assert.equal(articleFor('nope',articleDrafts),undefined);
});
test('every outside link in an article is in its sources; no dashes pair; slugs unique',()=>{
  assert.equal(new Set(articles.map(a=>a.slug)).size,articles.length);
  for(const a of articles){
    const text=a.sections.map(s=>s.body).join('\n');assert.ok(!/--/.test(text.replace(/^\|( *-+ *\|)+$/gm,'')+a.summary+a.title),'no double dash outside table rules');
    const links=[...text.matchAll(/\]\((https?:\/\/[^)]+)\)/g)].map(m=>m[1]).filter(u=>!u.startsWith('https://kalling.co/'));
    const listed=new Set(a.sources.map(s=>s.url));
    for(const u of links)assert.ok(listed.has(u),`${a.slug}: ${u} is in its sources`);
    for(const s of a.sources)assert.match(s.url,/^https:\/\//);
    for(const u of text.matchAll(/https:\/\/kalling\.co\/#(\/[^)]*)/g))assert.match(u[1],/^\/(value|guide|resources(\/[a-z-]+)?)$/);
  }
});
test('the body format: paragraphs, lists, tables, bold and links, and nothing else',()=>{
  assert.deepEqual(inline('See **this** and [that](https://example.test/a).'),[{text:'See '},{text:'this',bold:true},{text:' and '},{text:'that',href:'https://example.test/a'},{text:'.'}]);
  assert.deepEqual(inline('<script>x</script> [bad](javascript:alert(1))'),[{text:'<script>x</script> [bad](javascript:alert(1))'}],'no HTML, no script links');
  const b=parseBody('One line\nand more.\n\n1. First\n2. Second\n\n- A\n- B\n\n| H1 | H2 |\n| --- | --- |\n| a | b |');
  assert.deepEqual(b.map(x=>x.kind),['p','ol','ul','table']);
  assert.equal(b[0].text[0].text,'One line and more.');assert.equal(b[1].items.length,2);assert.equal(b[3].rows[0][1][0].text,'b');
  for(const a of articles)for(const s of a.sections)assert.ok(parseBody(s.body).length>0);
});
test('only the local preview loads drafts: nothing the public site imports pulls them in',async()=>{
  const {readFile}=await import('node:fs/promises');
  for(const f of ['lib/articles.ts','lib/resources.ts','src/site/Resources.tsx','src/site/BrokerSite.tsx'])assert.ok(!/(from|import)\s*\(?['"][^'"]*articleDrafts/.test(await readFile(new URL('../'+f,import.meta.url),'utf8')),f);
  assert.match(await readFile(new URL('../src/site/Article.tsx',import.meta.url),'utf8'),/import\.meta\.env\?\.DEV\?Object\.values\(import\.meta\.glob/);
});
