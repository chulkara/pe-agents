// The Exit Engine concierge's script (Dec 31): plain keyword routing over canned answers written
// from the Maximize page - no model, no network. These tests pin the routing and the house rules:
// plain dashes only, a next step on every answer, and the only way out a mailto draft.
import test from 'node:test';import assert from 'node:assert/strict';
import {answerQuestion,allAnswers,suggestedQuestions,fallback,contactMailto,CONTACT_EMAIL} from '../lib/exitEngine.ts';

test('each suggested question gets its own scripted answer',()=>{
  const [raise,monthly,person]=suggestedQuestions.map(answerQuestion);
  assert.match(raise.text,/Recurring revenue is the first thing a buyer prices/);
  assert.equal(raise.next.kind,'plans');
  assert.match(monthly.text,/social posts drafted from your real jobs/);
  assert.equal(monthly.next.kind,'plans');
  assert.match(person.text,/hello@kalling\.co/);
  assert.equal(person.next.kind,'contact');
  assert.notEqual(raise.text,monthly.text);assert.notEqual(monthly.text,person.text);
});

test('the five services and the tiers each route to their answer',()=>{
  assert.match(answerQuestion('Can you do my social media posts?').text,/month of posts|social posts/);
  assert.match(answerQuestion('My office paperwork eats my evenings').text,/Operations, finance and outreach agents/);
  assert.match(answerQuestion('Will I show up in Google and AI answers?').text,/including AI answers/);
  assert.match(answerQuestion('Our trucks and logo look dated').text,/name, logo, trucks, uniforms/);
  assert.match(answerQuestion('I need a new website').text,/built to book visits/);
  assert.match(answerQuestion('What is Ultra?').text,/dedicated advisor/);
});

test('money questions promise a person and never invent a price',()=>{
  const a=answerQuestion('How much does it cost?');
  assert.equal(a.next.kind,'contact');
  assert.match(a.text,/price is agreed before any work starts/);
  for(const {text} of allAnswers())assert.ok(!/\$\s?\d/.test(text),'no dollar figures in a scripted answer: '+text);
});

test('valuation questions point at the free estimate',()=>{
  const a=answerQuestion('What is my company worth?');
  assert.equal(a.next.kind,'estimate');
  assert.match(a.text,/Nobody sees your numbers unless you ask for a review/);
});

test('a question the script cannot match gets the honest fallback with the contact step',()=>{
  const a=answerQuestion('Can you repair my heat pump on Tuesday?');
  assert.equal(a,fallback);
  assert.equal(a.next.kind,'contact');
  assert.match(a.text,/scripted/);
});

test('matching is case-insensitive and whole-word',()=>{
  assert.equal(answerQuestion('BRANDING?').text,answerQuestion('branding').text);
  // 'almost' must not match the key 'most'.
  assert.equal(answerQuestion('I am almost done qualifying xyzzy'),fallback);
});

test('every answer: plain dashes, sentence-cased, a labelled next step, ends with a full stop',()=>{
  for(const a of allAnswers()){
    assert.ok(!a.text.includes('--'),'plain dashes only: '+a.text);
    assert.ok(a.text.length>40&&a.text.endsWith('.'),'a whole sentence: '+a.text);
    assert.ok(['plans','estimate','contact'].includes(a.next.kind));
    assert.ok(a.next.label.length>3&&!a.next.label.includes('--'));
  }
  for(const q of suggestedQuestions)assert.ok(!q.includes('--'));
});

test('the contact step is a mailto draft to the firm, with an editable sentence',()=>{
  const m=contactMailto();
  assert.ok(m.startsWith('mailto:'+CONTACT_EMAIL+'?'),m);
  assert.equal(CONTACT_EMAIL,'hello@kalling.co');
  const body=decodeURIComponent(m.split('body=')[1]);
  assert.match(body,/^Hello Kalling - I run an HVAC company/);
  assert.ok(!body.includes('--'));
});
