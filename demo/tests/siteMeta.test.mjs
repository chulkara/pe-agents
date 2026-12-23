// Every public page carries its own words for search and answer engines, within their limits.
import test from 'node:test';
import assert from 'node:assert/strict';
import {fixedPublicPages} from '../lib/publicRoutes.ts';
import {indexedPages,pageMeta,SITE_ORIGIN} from '../lib/siteMeta.ts';
import {buyerDoors} from '../lib/buyerDoors.ts';
import {publishedArticles} from '../lib/articles.ts';

test('every public page has a title and a description sized for search results',()=>{
  for(const page of ['',...fixedPublicPages,...buyerDoors.map(d=>'buy/'+d.slug),...publishedArticles().map(a=>'resources/'+a.slug)]){
    const m=pageMeta[page];
    assert.ok(m,page||'home');
    assert.ok(m.title.length>0&&m.title.length<=70,`${page||'home'} title: ${m.title.length} characters`);
    assert.ok(m.description.length>=60&&m.description.length<=170,`${page||'home'} description: ${m.description.length} characters`);
    assert.doesNotMatch(m.title+m.description,/--/,'plain dashes only');
    assert.doesNotMatch(m.description,/\bAI\b|agentic/i,`${page||'home'}: plain words for owners`);
  }
});

test('the six buyer doors are distinct and honest about the shared spine',()=>{
  assert.equal(new Set(buyerDoors.map(d=>d.slug)).size,6);
  for(const d of buyerDoors){
    assert.ok(d.leads.length>=3&&d.leads.length<=4,d.slug);
    assert.ok(d.verify.length===3,d.slug);
    assert.ok(d.verify.some(v=>/confidentiality agreement/i.test(v)),d.slug+': the agreement is part of every door');
    assert.doesNotMatch(JSON.stringify(d),/--/,d.slug+': plain dashes only');
  }
  assert.ok(buyerDoors.find(d=>d.slug==='co-buyers').type===null,'co-buyers pick a type each');
});

test('the sitemap lists only public pages meant to be found',()=>{
  const all=new Set(['',...fixedPublicPages,...buyerDoors.map(d=>'buy/'+d.slug),...publishedArticles().map(a=>'resources/'+a.slug)]);
  for(const page of indexedPages)assert.ok(all.has(page),page);
  assert.ok(!indexedPages.includes('account'),'a buyer account is not a landing page');
  assert.equal(SITE_ORIGIN,'https://kalling.co');
});

test('an article\'s built card says who wrote what and when, and its sitemap date is its own',async()=>{
  const {pageJsonLd,lastmodFor}=await import('../lib/siteMeta.ts');
  for(const a of publishedArticles()){
    const card=pageJsonLd['resources/'+a.slug];
    assert.equal(card['@type'],'Article');
    assert.equal(card.headline,a.title);
    assert.equal(card.datePublished,a.published);
    assert.ok(card.dateModified>=a.published||card.dateModified>=a.checkedOn);
    assert.equal(card.author.name,'Kalling');
    assert.notEqual(lastmodFor('resources/'+a.slug,'2099-01-01'),'2099-01-01','an article keeps its own date');
  }
  assert.equal(lastmodFor('sell','2026-12-22'),'2026-12-22','other pages move with the build');
});
