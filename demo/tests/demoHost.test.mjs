import test from 'node:test';
import assert from 'node:assert/strict';
import {demoHost} from '../lib/demoHost.ts';

// The email-only owner sign-in must never appear on the deployed site (Codex review of #53).
test('the demo shortcuts run only on this computer', () => {
  for (const h of ['localhost', '127.0.0.1', '::1', '[::1]', 'kalling.localhost', 'kalling.test', 'LOCALHOST']) assert.equal(demoHost(h), true, h);
  for (const h of ['kalling.co', 'www.kalling.co', 'chulkara.github.io', 'localhost.kalling.co', 'test.kalling.co', '127.0.0.1.nip.io', '']) assert.equal(demoHost(h), false, h);
});
