// The owner dashboard's routing and remembered settings (Codex review of #107).
import test from 'node:test';import assert from 'node:assert/strict';
import {pageFor,allowedPage,readPage,savePage,readTextSize,saveTextSize,pageKey,SIZE_KEY,PAGE_IDS} from '../lib/portalNav.ts';

const memory=()=>{const m=new Map();return {getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),m};};
const refusing={getItem(){throw Error('denied');},setItem(){throw Error('denied');},removeItem(){throw Error('denied');}};

test('every button target opens the page that holds it',()=>{
  const cases={'req-abc':'documents','portal-requests':'documents','portal-documents':'documents','portal-letter':'documents','portal-dataroom':'documents','portal-opened':'documents','portal-helpers':'documents','portal-pros':'documents',
    'portal-sale-ready':'business','portal-teaser':'business','portal-memo':'business','portal-about':'business',
    'portal-buyers':'buyers','portal-offers':'buyers','portal-offer-deadline':'buyers','portal-closing':'buyers','portal-messages':'messages','portal-next':'home','':'home','unknown':'home'};
  for(const [t,p] of Object.entries(cases))assert.equal(pageFor(t),p,t);
  for(const p of Object.values(cases))assert.ok(PAGE_IDS.includes(p));
});

test('a remembered page the owner may not see yet shows Home; each portal remembers its own page',()=>{
  const before=['home','business','documents','messages'];
  assert.equal(allowedPage('buyers',before),'home','buyers are hidden before signing');
  assert.equal(allowedPage('documents',before),'documents');
  const s=memory();
  savePage(s,'p1','buyers');savePage(s,'p2','messages');
  assert.equal(readPage(s,'p1'),'buyers');assert.equal(readPage(s,'p2'),'messages');
  assert.equal(allowedPage(readPage(s,'p1'),before),'home','restored, then refused until signing');
  savePage(s,'','documents');assert.equal(s.m.size,2,'nothing is saved before the portal is known');
  s.setItem(pageKey('p3'),'settings');assert.equal(readPage(s,'p3'),'home','an unknown page is Home');
  assert.equal(readPage(null,'p1'),'home');
});

test('storage that refuses or holds nonsense falls back without breaking the page',()=>{
  assert.equal(readPage(refusing,'p1'),'home');
  assert.doesNotThrow(()=>savePage(refusing,'p1','documents'));
  assert.equal(readTextSize(refusing),0);
  assert.doesNotThrow(()=>saveTextSize(refusing,2));
  const s=memory();
  for(const [v,want] of [['2',2],['1',1],['3',0],['-1',0],['1.5',0],['big',0]]){s.setItem(SIZE_KEY,v);assert.equal(readTextSize(s),want,v);}
  s.removeItem(SIZE_KEY);assert.equal(readTextSize(s),0);
});

test('text size is saved only when chosen, and Standard stores nothing',()=>{
  const s=memory();
  assert.equal(readTextSize(s),0);assert.equal(s.m.size,0,'opening the portal stores nothing');
  saveTextSize(s,2);assert.equal(s.getItem(SIZE_KEY),'2');assert.equal(readTextSize(s),2);
  saveTextSize(s,0);assert.equal(s.getItem(SIZE_KEY),null);assert.equal(s.m.size,0);
  saveTextSize(null,2);
});
