import test from 'node:test';
import assert from 'node:assert/strict';
import {legacyPublicTarget,parsePublicRoute,privateApp,siteBase} from '../lib/publicRoutes.ts';

test('public paths use the query string and strip only the GitHub Pages project prefix', () => {
  const root = new URL('https://kalling.co/listings/KL-1047?state=NY');
  const project = new URL('https://chulkara.github.io/pe-agents/listings/KL-1047?state=NY');
  assert.equal(siteBase(project), '/pe-agents');
  assert.deepEqual(parsePublicRoute(project), parsePublicRoute(root));
  assert.equal(parsePublicRoute(root).query.get('state'), 'NY');
  assert.equal(siteBase(new URL('https://kalling.co/pe-agents/listings')), '');
});

test('legacy bookmarks keep filters and carry invitation tokens only in the fragment', () => {
  assert.equal(legacyPublicTarget(new URL('https://kalling.co/#/listings?state=NJ')), '/listings?state=NJ');
  assert.equal(legacyPublicTarget(new URL('https://chulkara.github.io/pe-agents/#/professional?token=a%2Bb')), '/pe-agents/professional#token=a%2Bb');
  assert.equal(parsePublicRoute(new URL('https://kalling.co/professional#token=a%2Bb')).token, 'a+b');
  assert.equal(legacyPublicTarget(new URL('https://kalling.co/?code=fixture#/account')), '/account?code=fixture');
});

test('the private app links and sign-in fragments are preserved', () => {
  for (const [hash, app] of [['#owner','owner'],['#portal=fixture','owner'],['#/advisor/deal/123','advisor'],['#helper?token=fixture','helper'],['#sample','sample']]) {
    const url = new URL('https://kalling.co/' + hash);
    assert.equal(privateApp(url), app);
    assert.equal(legacyPublicTarget(url), null);
  }
  const callback = new URL('https://kalling.co/account#access_token=fixture');
  assert.equal(privateApp(callback), null);
  assert.equal(legacyPublicTarget(callback), null);
});
