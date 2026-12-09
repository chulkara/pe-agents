import test from 'node:test';
import assert from 'node:assert/strict';
import {demoHost,ownerInviteToken} from '../lib/demoHost.ts';
import {ownerPortalConnection} from '../lib/cloud.ts';
import {retryableInviteFailure} from '../lib/portalCloud.ts';

// The email-only owner sign-in must never appear on the deployed site (Codex review of #53).
test('the demo shortcuts run only on this computer', () => {
  for (const h of ['localhost', '127.0.0.1', '::1', '[::1]', 'kalling.localhost', 'kalling.test', 'LOCALHOST']) assert.equal(demoHost(h), true, h);
  for (const h of ['kalling.co', 'www.kalling.co', 'chulkara.github.io', 'localhost.kalling.co', 'test.kalling.co', '127.0.0.1.nip.io', '']) assert.equal(demoHost(h), false, h);
});

// Disconnecting a device switches the public site to the demo, but never cuts an owner off on a deployed address.
test('the owner portal keeps its real connection on a deployed address after a disconnect', () => {
  assert.ok(ownerPortalConnection(null, true, false), 'deployed address, disconnected: still the deployed project');
  assert.ok(ownerPortalConnection(null, false, false), 'deployed address, connected');
  assert.equal(ownerPortalConnection(null, true, true), null, 'this computer, disconnected: the demo');
  assert.ok(ownerPortalConnection(null, false, true), 'this computer, connected');
});

// A project saved in Accounts and cloud never redirects an owner's sign-in on a deployed address (Codex review 3 of #53).
test('hosted owner sign-in is pinned to the deployed project', () => {
  const other = JSON.stringify({url: 'https://otherproject.supabase.co', publishableKey: 'sb_publishable_' + 'x'.repeat(30)});
  assert.equal(ownerPortalConnection(other, false, false).url, 'https://ymbciapnzdmymtthevjp.supabase.co');
  assert.equal(ownerPortalConnection(other, true, false).url, 'https://ymbciapnzdmymtthevjp.supabase.co');
  assert.equal(ownerPortalConnection(other, false, true).url, 'https://otherproject.supabase.co', 'on this computer the saved project applies');
});

// A browser-local demo invitation is dropped on a deployed address, so it cannot block the owner's real portals.
test('local demo invitations are dropped on a deployed address', () => {
  const local = t => t === 'demo-token';
  assert.equal(ownerInviteToken('demo-token', false, local), '');
  assert.equal(ownerInviteToken('real-token', false, local), 'real-token');
  assert.equal(ownerInviteToken('demo-token', true, local), 'demo-token');
  assert.equal(ownerInviteToken('', false, local), '');
});

// A passing outage keeps the owner's invitation for a retry; a used or unknown one is dropped (Codex review 4 of #53).
test('invitation failures: outages are retried, bad invitations are dropped', () => {
  for (const status of [undefined, 0, 408, 429, 500, 502, 503, 504]) assert.equal(retryableInviteFailure({status}), true, String(status));
  for (const status of [400, 401, 403, 404, 409, 422]) assert.equal(retryableInviteFailure({status}), false, String(status));
});

test('the advisor workspace on a deployed address always uses the deployed project (Karan, Dec 8)', async () => {
  const {advisorConnection} = await import('../lib/cloud.ts');
  const {deployedCloudProject} = await import('../lib/cloudProject.ts');
  const other = JSON.stringify({url:'https://otherproject.supabase.co',publishableKey:'sb_publishable_'+'x'.repeat(30)});
  assert.equal(advisorConnection(other, false, false).url, deployedCloudProject.url, 'a saved project is ignored on kalling.co');
  assert.equal(advisorConnection(null, true, false).url, deployedCloudProject.url, 'disconnecting cannot open the connect form on kalling.co');
  assert.equal(advisorConnection(other, false, true).url, 'https://otherproject.supabase.co', 'on this computer the saved project still applies');
  assert.equal(advisorConnection(null, true, true), null);
  const src = (await import('node:fs')).readFileSync(new URL('../src/CloudApp.tsx', import.meta.url), 'utf8');
  assert.match(src, /const open=demoHost\(location\.hostname\)/);
  assert.match(src, /if \(view === 'demo' && open\)/, 'the local demo opens only on this computer');
  assert.doesNotMatch((await import('node:fs')).readFileSync(new URL('../src/site/BrokerSite.tsx', import.meta.url), 'utf8'), /href="#advisor"/, 'no advisor link on the public site');
});
