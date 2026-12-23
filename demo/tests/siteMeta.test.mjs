// Every public page carries its own words for search and answer engines, within their limits.
import test from 'node:test';
import assert from 'node:assert/strict';
import {fixedPublicPages} from '../lib/publicRoutes.ts';
import {indexedPages,pageMeta,SITE_ORIGIN} from '../lib/siteMeta.ts';

test('every public page has a title and a description sized for search results',()=>{
  for(const page of ['',...fixedPublicPages]){
    const m=pageMeta[page];
    assert.ok(m,page||'home');
    assert.ok(m.title.length>0&&m.title.length<=70,`${page||'home'} title: ${m.title.length} characters`);
    assert.ok(m.description.length>=60&&m.description.length<=170,`${page||'home'} description: ${m.description.length} characters`);
    assert.doesNotMatch(m.title+m.description,/--/,'plain dashes only');
    assert.doesNotMatch(m.description,/\bAI\b|agentic/i,`${page||'home'}: plain words for owners`);
  }
});

test('the sitemap lists only public pages meant to be found',()=>{
  const all=new Set(['',...fixedPublicPages]);
  for(const page of indexedPages)assert.ok(all.has(page),page);
  assert.ok(!indexedPages.includes('account'),'a buyer account is not a landing page');
  assert.equal(SITE_ORIGIN,'https://kalling.co');
});
