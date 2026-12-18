import assert from 'node:assert/strict';
import {after, before, test} from 'node:test';
import {executionFixture} from './execution-helpers.mjs';

// Dec 16: letters by email. Kalling never sends; an approved email is marked sent like a letter. Fictional data only.
const optOut = "If you'd rather not hear from us, tell me and I won't write again.";
const solicitation = 'This email is a business solicitation from Kalling.';
const postal = '12 Example Road, Edison, NJ 08817';
const letter = n => `Dear Fictional Owner,\n\nLetter ${n}.\n\n${optOut}\n\nFictional Advisor`;
const email = (n, {subject = 'A free sale-ready check for Fictional HVAC', address = postal} = {}) =>
  `Subject: ${subject}\n\n${letter(n)}\n\n${solicitation} Kalling, ${address}.`;
const stepSql = 'select public.kalling_sourcing_step($1,$2,$3,$4,$5,$6) as decision';
const channelSql = 'select public.kalling_sourcing_channel($1,$2,$3) as decision';
const permissionDenied = {code: '42501'};
let s, analyst, admin;

const step = (user, license, status, text = null) => s.one(user, stepSql, [license, status, text, null, null, null]);
const channel = (user, license, how, to = null, role = 'authenticated') => s.one(user, channelSql, [license, how, to], role);
const approveSql = 'select public.kalling_sourcing_approve($1,$2,$3,$4,$5,$6) as decision';
const approve = (user, license, status, text = null, how = 'Email', to = 'owner@example.com') => s.one(user, approveSql, [license, status, text, null, how, to]);
const events = async license =>
  (await s.db.query('select to_status,detail from public.kalling_sourcing_events where license_no=$1 order by id', [license])).rows;

async function staff(role) {
  const id = crypto.randomUUID(), mail = `fictional-email-${role}@marketplace.invalid`;
  await s.db.query('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())', [id, mail]);
  const token = await s.one(s.owner, 'select public.kalling_invite_member($1,$2,$3)', [s.firm, mail, role]);
  await s.one(id, 'select public.kalling_accept_invite($1)', [token]);
  return {id, email: mail};
}

before(async () => {
  s = await executionFixture();
  // Outreach is cleared for these tests; the hold itself is tested in outreachHold.test.mjs.
  await s.db.query("insert into kalling_private.outreach_clearance(covers,cleared_on,attorney) values (array['Letter','Email'],'2026-12-01','Fictional Counsel LLP')");
  analyst = await staff('analyst');
  admin = await staff('admin');
});
after(async () => s?.db.close());

test('only house-firm advisors choose how a letter goes; the address is checked and stored in lower case', async () => {
  const license = 'FICTIONAL-EMAIL-ACCESS';
  for (const [user, role] of [[s.buyer, 'authenticated'], [s.seller, 'authenticated'], [s.outsider, 'authenticated'], [null, 'anon'], [null, 'service_role']])
    await assert.rejects(channel(user, license, 'Email', 'owner@example.com', role), permissionDenied);
  await assert.rejects(channel(analyst.id, license, 'Fax'), /letter or an email/);
  await assert.rejects(channel(analyst.id, license, 'Email', 'not an address'), /owner@example.com/);
  const set = await channel(analyst.id, license, 'Email', '  Owner@Example.COM ');
  assert.deepEqual([set.status, set.channel, set.email_to], ['New', 'Email', 'owner@example.com']);
  const keep = await channel(analyst.id, license, 'Email', null);
  assert.equal(keep.email_to, 'owner@example.com', 'choosing email again keeps the address');
  const back = await channel(analyst.id, license, 'Letter', 'owner@example.com');
  assert.deepEqual([back.channel, back.email_to], ['Letter', null], 'a letter keeps no email address');
  await assert.rejects(s.as(analyst.id, "update public.kalling_sourcing_decisions set channel='Email' where license_no=$1", [license]));
});

test('an email is approved only with the address, subject, opt-out, solicitation line and postal address', async () => {
  const license = 'FICTIONAL-EMAIL-RULES';
  await channel(analyst.id, license, 'Email');
  await step(analyst.id, license, 'Letter drafted', email(1));
  await assert.rejects(step(admin.id, license, 'Letter approved'), /owner's email address/);
  await channel(analyst.id, license, 'Email', 'owner@example.com');
  await assert.rejects(approve(admin.id, license, 'Letter approved', letter(1)), /subject line/);
  await assert.rejects(approve(admin.id, license, 'Letter approved', email(1, {subject: 'Hi'})), /subject line/);
  await assert.rejects(approve(admin.id, license, 'Letter approved', email(1, {subject: 'x'.repeat(121)})), /subject line/);
  await assert.rejects(approve(admin.id, license, 'Letter approved', email(1).replace(solicitation, 'From Kalling.')), /solicitation/);
  await assert.rejects(approve(admin.id, license, 'Letter approved', email(1, {address: 'Edison, NJ'})), /postal address/);
  await assert.rejects(approve(admin.id, license, 'Letter approved', email(1).replace(optOut, '')), /opt-out sentence/);
  await assert.rejects(approve(admin.id, license, 'Letter approved', email(1, {address: "[Kalling's postal address]"})), /\[brackets\]/);
  const ok = await approve(admin.id, license, 'Letter approved', email(1, {address: 'PO Box 41, Edison, NJ 08818-0041'}));
  assert.equal(ok.status, 'Letter approved');
  await assert.rejects(channel(analyst.id, license, 'Letter'), /already approved/);
  await assert.rejects(s.db.query("update public.kalling_sourcing_decisions set email_to='other@example.com' where license_no=$1", [license]), /approved/);
  const sent = await step(s.owner, license, 'Mailed');
  assert.equal(sent.letters, 1);
  const mailed = (await events(license)).filter(e => e.to_status === 'Mailed');
  assert.deepEqual([mailed[0].detail.channel, mailed[0].detail.email_to], ['Email', 'owner@example.com']);
  assert.match(mailed[0].detail.letter, /^Subject: /);
});

test('a letter cannot be approved with an email draft; follow-ups can switch channel before approval', async () => {
  const license = 'FICTIONAL-EMAIL-SWITCH';
  await step(analyst.id, license, 'Letter drafted', email(1));
  await assert.rejects(step(admin.id, license, 'Letter approved'), /This draft is an email/);
  await step(admin.id, license, 'Letter approved', letter(1));
  await step(s.owner, license, 'Mailed');
  assert.equal((await events(license)).at(-1).detail.channel, undefined, 'a paper letter carries no channel note');
  await channel(analyst.id, license, 'Email', 'owner@example.com');
  await step(analyst.id, license, 'Follow-up drafted', email(2));
  await assert.rejects(step(admin.id, license, 'Follow-up approved'), /from the letter screen/, 'an email is never approved without the address the approver saw');
  const approved = await approve(admin.id, license, 'Follow-up approved');
  assert.deepEqual([approved.channel, approved.email_to], ['Email', 'owner@example.com']);
  await step(s.owner, license, 'Mailed');
  await step(analyst.id, license, 'Do not contact');
  await assert.rejects(channel(analyst.id, license, 'Letter'), /asked not to be contacted/);
  const row = await s.one(s.owner, 'select public.kalling_sourcing_list() as d').then(d => d.find(x => x.license_no === license));
  assert.equal(row.email_to, 'owner@example.com', 'an opt-out keeps the address so it is never written to again');
});

test('re-review of #111: approval binds to the address the approver saw', async () => {
  const license = 'FICTIONAL-EMAIL-BIND';
  await channel(analyst.id, license, 'Email', 'first@example.com');
  await step(analyst.id, license, 'Letter drafted', email(1));
  // Another advisor changes the address while the draft is open.
  await channel(analyst.id, license, 'Email', 'second@example.com');
  await assert.rejects(approve(admin.id, license, 'Letter approved', null, 'Email', 'first@example.com'), {code: '40001', message: /It now goes by email to second@example\.com/});
  await assert.rejects(approve(admin.id, license, 'Letter approved', null, 'Letter', null), /changed while you were reading it/);
  const ok = await approve(admin.id, license, 'Letter approved', null, 'Email', 'Second@Example.com');
  assert.deepEqual([ok.status, ok.email_to], ['Letter approved', 'second@example.com']);
  for (const [user, role] of [[s.buyer, 'authenticated'], [null, 'anon']])
    await assert.rejects(s.one(user, approveSql, [license, 'Letter approved', null, null, 'Email', 'second@example.com'], role), permissionDenied);
  await assert.rejects(approve(admin.id, license, 'Mailed'), /only to approve/);
});

test('re-review of #111: an address that opted out is off limits under every record', async () => {
  await channel(analyst.id, 'FICTIONAL-OPTOUT-A', 'Email', 'stop@example.com');
  await step(analyst.id, 'FICTIONAL-OPTOUT-A', 'Do not contact');
  await assert.rejects(channel(analyst.id, 'FICTIONAL-OPTOUT-B', 'Email', 'STOP@example.com'), /asked not to be contacted/);
  // An address set before the opt-out cannot be approved after it.
  await channel(analyst.id, 'FICTIONAL-OPTOUT-C', 'Email', 'later@example.com');
  await step(analyst.id, 'FICTIONAL-OPTOUT-C', 'Letter drafted', email(1));
  await channel(analyst.id, 'FICTIONAL-OPTOUT-D', 'Email', 'later@example.com');
  await step(analyst.id, 'FICTIONAL-OPTOUT-D', 'Do not contact');
  await assert.rejects(approve(admin.id, 'FICTIONAL-OPTOUT-C', 'Letter approved', null, 'Email', 'later@example.com'), /asked not to be contacted/);
  assert.ok(await channel(analyst.id, 'FICTIONAL-OPTOUT-C', 'Letter'), 'a printed letter is still possible');
});

test('re-review of #111: a reply that withdraws a follow-up restores how the last letter went out', async () => {
  const license = 'FICTIONAL-EMAIL-WITHDRAW';
  await channel(analyst.id, license, 'Email', 'withdraw@example.com');
  await step(analyst.id, license, 'Letter drafted', email(1));
  await approve(admin.id, license, 'Letter approved', null, 'Email', 'withdraw@example.com');
  const sent = await step(s.owner, license, 'Mailed');
  assert.deepEqual([sent.last_channel, sent.last_email_to], ['Email', 'withdraw@example.com']);
  await channel(analyst.id, license, 'Letter');
  await step(analyst.id, license, 'Follow-up drafted', letter(2));
  const reply = {text: 'Yes, call me.', channel: 'Email', received_on: new Date().toISOString().slice(0, 10), kind: 'Interested', evidence: 'Yes, call me.', by: 'rules'};
  const back = await s.one(analyst.id, 'select public.kalling_sourcing_step($1,$2,$3,$4,$5,$6) as decision', [license, 'Replied', null, null, JSON.stringify(reply), null]);
  assert.deepEqual([back.letter, back.channel, back.email_to], [email(1), 'Email', 'withdraw@example.com'], 'the sent email, its channel and its address');
});

test('third review of #111: an opt-out covers every address a record ever emailed or named in its stop; an approved email is not sent after an opt-out', async () => {
  // A record emails prior@, then later@, then is told to stop.
  const a = 'FICTIONAL-HISTORY-A';
  await channel(analyst.id, a, 'Email', 'h-prior@example.com');
  await step(analyst.id, a, 'Letter drafted', email(1));
  await approve(admin.id, a, 'Letter approved', null, 'Email', 'h-prior@example.com');
  await step(s.owner, a, 'Mailed');
  await channel(analyst.id, a, 'Email', 'h-later@example.com');
  await step(analyst.id, a, 'Follow-up drafted', email(2));
  await approve(admin.id, a, 'Follow-up approved', null, 'Email', 'h-later@example.com');
  const sent = await step(s.owner, a, 'Mailed');
  assert.deepEqual(sent.emailed_to, ['h-prior@example.com', 'h-later@example.com']);
  await step(analyst.id, a, 'Do not contact');
  await assert.rejects(channel(analyst.id, 'FICTIONAL-HISTORY-B', 'Email', 'h-prior@example.com'), /asked not to be contacted/, 'the earlier address is covered too');
  // A stop that names an address covers it, even one the record never used.
  const c = 'FICTIONAL-HISTORY-C';
  await channel(analyst.id, c, 'Email', 'h-office@example.com');
  await step(analyst.id, c, 'Letter drafted', email(1));
  await approve(admin.id, c, 'Letter approved', null, 'Email', 'h-office@example.com');
  await step(s.owner, c, 'Mailed');
  const stop = {text: 'Please stop emailing owner.home@example.com and this office.', channel: 'Email', received_on: new Date().toISOString().slice(0, 10), kind: 'Remove me', evidence: 'Please stop emailing owner.home@example.com and this office.', by: 'person'};
  await s.one(analyst.id, 'select public.kalling_sourcing_step($1,$2,$3,$4,$5,$6) as d', [c, 'Do not contact', null, null, JSON.stringify(stop), null]);
  await assert.rejects(channel(analyst.id, 'FICTIONAL-HISTORY-D', 'Email', 'Owner.Home@example.com'), /asked not to be contacted/);
  // An email approved before another record's opt-out is never marked sent after it.
  const e = 'FICTIONAL-HISTORY-E', f = 'FICTIONAL-HISTORY-F';
  await channel(analyst.id, e, 'Email', 'h-shared@example.com');
  await step(analyst.id, e, 'Letter drafted', email(1));
  await approve(admin.id, e, 'Letter approved', null, 'Email', 'h-shared@example.com');
  await channel(analyst.id, f, 'Email', 'h-shared@example.com');
  await step(analyst.id, f, 'Do not contact');
  await assert.rejects(step(s.owner, e, 'Mailed'), /since this email was approved/);
  assert.equal((await step(analyst.id, e, 'Do not contact')).status, 'Do not contact', 'it can still be closed');
});

test('fourth review of #111: a stop that names an address covers that whole address only, never one it ends with', async () => {
  const a = 'FICTIONAL-SUFFIX-A';
  await channel(analyst.id, a, 'Email', 'sfx-main@example.com');
  await step(analyst.id, a, 'Letter drafted', email(1));
  await approve(admin.id, a, 'Letter approved', null, 'Email', 'sfx-main@example.com');
  await step(s.owner, a, 'Mailed');
  const stop = {text: 'Please stop emailing backoffice-sfx@example.com.', channel: 'Email', received_on: new Date().toISOString().slice(0, 10), kind: 'Remove me', evidence: 'Please stop emailing backoffice-sfx@example.com.', by: 'person'};
  await s.one(analyst.id, 'select public.kalling_sourcing_step($1,$2,$3,$4,$5,$6) as d', [a, 'Do not contact', null, null, JSON.stringify(stop), null]);
  assert.ok(await channel(analyst.id, 'FICTIONAL-SUFFIX-B', 'Email', 'office-sfx@example.com'), 'a different mailbox that is a suffix is not blocked');
  assert.ok(await channel(analyst.id, 'FICTIONAL-SUFFIX-C', 'Email', 'sfx@example.com'), 'a shorter suffix is not blocked either');
  await assert.rejects(channel(analyst.id, 'FICTIONAL-SUFFIX-D', 'Email', 'BackOffice-sfx@example.com'), /asked not to be contacted/, 'the address written in the stop is');
});

test('fifth review of #111: a stop for o\'connor@ covers that mailbox and not connor@', async () => {
  const a = 'FICTIONAL-APOS-A';
  await channel(analyst.id, a, 'Email', 'apos-main@example.com');
  await step(analyst.id, a, 'Letter drafted', email(1));
  await approve(admin.id, a, 'Letter approved', null, 'Email', 'apos-main@example.com');
  await step(s.owner, a, 'Mailed');
  const stop = {text: "Please stop emailing o'connor-apos@example.com.", channel: 'Email', received_on: new Date().toISOString().slice(0, 10), kind: 'Remove me', evidence: "Please stop emailing o'connor-apos@example.com.", by: 'person'};
  await s.one(analyst.id, 'select public.kalling_sourcing_step($1,$2,$3,$4,$5,$6) as d', [a, 'Do not contact', null, null, JSON.stringify(stop), null]);
  assert.ok(await channel(analyst.id, 'FICTIONAL-APOS-B', 'Email', 'connor-apos@example.com'), 'a different mailbox is not blocked');
  await assert.rejects(channel(analyst.id, 'FICTIONAL-APOS-C', 'Email', "O'Connor-apos@example.com"), /asked not to be contacted/);
});

test('sixth review of #111: a stop for joséowner@ covers that mailbox and not owner@', async () => {
  const a = 'FICTIONAL-ACCENT-A';
  await channel(analyst.id, a, 'Email', 'accent-main@example.com');
  await step(analyst.id, a, 'Letter drafted', email(1));
  await approve(admin.id, a, 'Letter approved', null, 'Email', 'accent-main@example.com');
  await step(s.owner, a, 'Mailed');
  const text = 'Please stop emailing joséowner-acc@example.com.';
  await s.one(analyst.id, 'select public.kalling_sourcing_step($1,$2,$3,$4,$5,$6) as d', [a, 'Do not contact', null, null, JSON.stringify({text, channel: 'Email', received_on: new Date().toISOString().slice(0, 10), kind: 'Remove me', evidence: text, by: 'person'}), null]);
  assert.ok(await channel(analyst.id, 'FICTIONAL-ACCENT-B', 'Email', 'owner-acc@example.com'), 'a different mailbox is not blocked');
  await assert.rejects(channel(analyst.id, 'FICTIONAL-ACCENT-C', 'Email', 'joséowner-acc@example.com'), /asked not to be contacted/);
});

test('seventh review of #111: a labelled address in a signature is covered by the opt-out', async () => {
  const a = 'FICTIONAL-LABEL-A';
  await channel(analyst.id, a, 'Email', 'label-main@example.com');
  await step(analyst.id, a, 'Letter drafted', email(1));
  await approve(admin.id, a, 'Letter approved', null, 'Email', 'label-main@example.com');
  await step(s.owner, a, 'Mailed');
  const text = 'Please stop emailing me.\nAddress:joséowner-lab@example.com\nDirección:joséowner2-lab@example.com';
  await s.one(analyst.id, 'select public.kalling_sourcing_step($1,$2,$3,$4,$5,$6) as d', [a, 'Do not contact', null, null, JSON.stringify({text, channel: 'Email', received_on: new Date().toISOString().slice(0, 10), kind: 'Remove me', evidence: 'Please stop emailing me.', by: 'person'}), null]);
  await assert.rejects(channel(analyst.id, 'FICTIONAL-LABEL-B', 'Email', 'joséowner-lab@example.com'), /asked not to be contacted/);
  await assert.rejects(channel(analyst.id, 'FICTIONAL-LABEL-D', 'Email', 'joséowner2-lab@example.com'), /asked not to be contacted/);
  assert.ok(await channel(analyst.id, 'FICTIONAL-LABEL-C', 'Email', 'owner-lab@example.com'));
});

test('Codex review of #111: an opt-out keeps a pending email follow-up address after a paper letter', async () => {
  const a = 'FICTIONAL-PENDING-A';
  await step(analyst.id, a, 'Letter drafted', letter(1));
  await approve(admin.id, a, 'Letter approved', null, 'Letter', null);
  await step(s.owner, a, 'Mailed');
  await channel(analyst.id, a, 'Email', 'pending-x@example.com');
  await step(analyst.id, a, 'Follow-up drafted', email(2));
  const stop = {text: 'Please stop.', channel: 'Letter', received_on: new Date().toISOString().slice(0, 10), kind: 'Remove me', evidence: 'Please stop.', by: 'person'};
  const out = await s.one(analyst.id, 'select public.kalling_sourcing_step($1,$2,$3,$4,$5,$6) as d', [a, 'Do not contact', null, null, JSON.stringify(stop), null]);
  assert.equal((out.d ?? out).channel, 'Letter', 'the record goes back to how the last letter went out');
  await assert.rejects(channel(analyst.id, 'FICTIONAL-PENDING-B', 'Email', 'pending-x@example.com'), /asked not to be contacted/);
});
