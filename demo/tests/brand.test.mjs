// The press and brand kit stays in step with the real design tokens and the logo files (Dec 8).
import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {boilerplate,brandColours,brandFonts,logoFile,pressEmail} from '../lib/brand.ts';
const tokens=readFileSync(new URL('../src/design/tokens.css',import.meta.url),'utf8').toLowerCase();
const typo=readFileSync(new URL('../../demo/docs/typography.md',import.meta.url),'utf8');

test('every brand colour is a real design token',()=>{
  for(const c of brandColours.filter(c=>c.hex!=='#000000'))assert.ok(tokens.includes(c.hex.toLowerCase()),c.name+' '+c.hex+' is in tokens.css');
  assert.equal(new Set(brandColours.map(c=>c.hex)).size,brandColours.length);
});
test('the fonts are the four in the typography rules',()=>{for(const f of brandFonts)assert.match(typo,new RegExp(f.name));assert.equal(brandFonts.length,4);});
test('logo downloads are recoloured, titled and keep the outlines',()=>{
  const svg=readFileSync(new URL('../src/design/brand/kalling-wordmark.svg',import.meta.url),'utf8');
  const f=logoFile(svg,'#000000');assert.doesNotMatch(f,/currentColor/);assert.match(f,/fill="#000000"/);assert.match(f,/<title>Kalling<\/title>/);assert.equal(f.length>svg.length-50,true);
});
test('plain words, no double hyphens, no invented press address',()=>{
  for(const t of [boilerplate.short,boilerplate.long])assert.ok(!t.includes('--'));
  assert.match(boilerplate.short,/New Jersey and New York/);assert.equal(pressEmail,'arylamgt@gmail.com','the press address Karan chose on Dec 9, for now');
});
