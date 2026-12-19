import assert from 'node:assert/strict';
import {after, before, test} from 'node:test';
import {executionFixture} from './execution-helpers.mjs';

// Review of #112 (Dec 16): the database holds approval and mailing until the attorney's clearance is recorded.
// Fictional data only.
const optOut = "If you'd rather not hear from us, tell me and I won't write again.";
const letter = `Dear Fictional Owner,\n\nA fictional letter.\n\n${optOut}\n\nFictional Advisor`;
const email = `Subject: A free sale-ready check\n\n${letter}\n\nThis email is a business solicitation from Kalling. Kalling, 12 Example Road, Edison, NJ 08817.`;
const step = (user, license, status, text = null) => s.one(user, 'select public.kalling_sourcing_step($1,$2,$3,$4,$5,$6) as d', [license, status, text, null, null, null]);
const clear = covers => s.db.query('insert into kalling_private.outreach_clearance(covers,cleared_on,attorney) values ($1,$2,$3)', [covers, '2026-12-01', 'Fictional Counsel LLP']);
let s;
before(async () => { s = await executionFixture(); });
after(async () => s?.db.close());

test('nothing is approved or mailed before the clearance; drafts and opt-outs always are allowed', async () => {
  assert.equal(await s.one(s.owner, 'select public.kalling_outreach_clearance()'), null);
  await step(s.owner, 'FICTIONAL-HOLD-1', 'Letter drafted', letter);
  await assert.rejects(step(s.owner, 'FICTIONAL-HOLD-1', 'Letter approved'), {code: '55000', message: /wait until Kalling's attorney clears outreach/});
  await assert.rejects(s.one(s.owner, 'select public.kalling_sourcing_decide($1,$2,$3,$4)', ['FICTIONAL-HOLD-1', 'Letter approved', letter, null]), /attorney/, 'the first function is held too');
  await assert.rejects(s.db.query("update public.kalling_sourcing_decisions set status='Letter approved',approved_by='x',approved_at=now() where license_no='FICTIONAL-HOLD-1'"), /attorney/, 'and a direct write');
  assert.equal((await step(s.owner, 'FICTIONAL-HOLD-1', 'Do not contact')).status, 'Do not contact');
  for (const [user, role] of [[s.buyer, 'authenticated'], [null, 'anon']])
    await assert.rejects(s.one(user, 'select public.kalling_outreach_clearance()', [], role), {code: '42501'});
  await assert.rejects(s.as(s.owner, "insert into kalling_private.outreach_clearance(covers,cleared_on,attorney) values (array['Letter'],'2026-12-01','x')"), 'advisors cannot record a clearance themselves');
});

test('a clearance for letters only lets letters through, never email', async () => {
  await clear(['Letter']);
  assert.deepEqual((await s.one(s.owner, 'select public.kalling_outreach_clearance()')).covers, ['Letter']);
  await step(s.owner, 'FICTIONAL-HOLD-2', 'Letter drafted', letter);
  await step(s.owner, 'FICTIONAL-HOLD-2', 'Letter approved');
  assert.equal((await step(s.owner, 'FICTIONAL-HOLD-2', 'Mailed')).letters, 1);
  await s.one(s.owner, 'select public.kalling_sourcing_channel($1,$2,$3)', ['FICTIONAL-HOLD-3', 'Email', 'hold@example.com']);
  await step(s.owner, 'FICTIONAL-HOLD-3', 'Letter drafted', email);
  await assert.rejects(s.one(s.owner, 'select public.kalling_sourcing_approve($1,$2,$3,$4,$5,$6)', ['FICTIONAL-HOLD-3', 'Letter approved', null, null, 'Email', 'hold@example.com']), /has not cleared email yet/);
  await clear(['Letter', 'Email']);
  assert.equal((await s.one(s.owner, 'select public.kalling_sourcing_approve($1,$2,$3,$4,$5,$6)', ['FICTIONAL-HOLD-3', 'Letter approved', null, null, 'Email', 'hold@example.com'])).status, 'Letter approved');
});

test('the latest clearance is the one in force: a narrower one withdraws email', async () => {
  await clear(['Letter']);
  assert.deepEqual((await s.one(s.owner, 'select public.kalling_outreach_clearance()')).covers, ['Letter']);
  await s.one(s.owner, 'select public.kalling_sourcing_channel($1,$2,$3)', ['FICTIONAL-HOLD-4', 'Email', 'hold4@example.com']);
  await step(s.owner, 'FICTIONAL-HOLD-4', 'Letter drafted', email);
  await assert.rejects(s.one(s.owner, 'select public.kalling_sourcing_approve($1,$2,$3,$4,$5,$6)', ['FICTIONAL-HOLD-4', 'Letter approved', null, null, 'Email', 'hold4@example.com']), /has not cleared email yet/);
  await assert.rejects(step(s.owner, 'FICTIONAL-HOLD-3', 'Mailed'), /has not cleared email yet/, 'an email approved under the older clearance is not sent under the newer one');
  await step(s.owner, 'FICTIONAL-HOLD-5', 'Letter drafted', letter);
  assert.equal((await step(s.owner, 'FICTIONAL-HOLD-5', 'Letter approved')).status, 'Letter approved', 'letters still go');
});
