import assert from 'node:assert/strict';
import {after, before, test} from 'node:test';
import {executionFixture} from './execution-helpers.mjs';
import {readFile} from 'node:fs/promises';

// Dec 16: replies, follow-up dates and follow-up letters. Fictional data only.
const optOut = "If you'd rather not hear from us, tell me and I won't write again.";
const letter = n => `Dear Fictional Owner,\n\nLetter ${n}.\n\n${optOut}\n\nFictional Advisor`;
const stepSql = 'select public.kalling_sourcing_step($1,$2,$3,$4,$5,$6) as decision';
const permissionDenied = {code: '42501'};
const day = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const reply = (over = {}) => ({text: 'Maybe next year, after the busy season.', channel: 'Phone call', received_on: day(-1), kind: 'Not now', evidence: 'Maybe next year, after the busy season.', by: 'rules', ...over});
let s, analyst, admin, cpa;

const step = (user, license, status, {text = null, note = null, r = null, follow = null} = {}, role = 'authenticated') =>
  s.one(user, stepSql, [license, status, text, note, r === null ? null : JSON.stringify(r), follow], role);
const events = async license =>
  (await s.db.query('select from_status,to_status,"by",detail from public.kalling_sourcing_events where license_no=$1 order by id', [license])).rows;

async function account(name) {
  const id = crypto.randomUUID();
  const email = `fictional-replies-${name}@marketplace.invalid`;
  await s.db.query('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())', [id, email]);
  return {id, email};
}
async function staff(role) {
  const person = await account(role);
  const token = await s.one(s.owner, 'select public.kalling_invite_member($1,$2,$3)', [s.firm, person.email, role]);
  await s.one(person.id, 'select public.kalling_accept_invite($1)', [token]);
  return person;
}
async function mailFirst(license) {
  await step(analyst.id, license, 'Letter drafted', {text: letter(1)});
  await step(admin.id, license, 'Letter approved');
  return step(s.owner, license, 'Mailed');
}

before(async () => {
  s = await executionFixture();
  // Outreach is cleared for these tests; the hold itself is tested in outreachHold.test.mjs.
  await s.db.query("insert into kalling_private.outreach_clearance(covers,cleared_on,attorney) values (array['Letter','Email'],'2026-12-01','Fictional Counsel LLP')");
  analyst = await staff('analyst');
  admin = await staff('admin');
  cpa = await account('cpa');
  const token = await s.one(s.seller, 'select public.kalling_pro_add($1,$2,$3,$4,$5,$6)', ['seller', 'Fictional CPA', cpa.email, '', 'CPA', 30]);
  await s.one(cpa.id, 'select public.kalling_pro_accept($1)', [token]);
});
after(async () => s?.db.close());

test('only house-firm advisors call the new function; analysts record replies but cannot approve or mail', async () => {
  const license = 'FICTIONAL-REPLY-ACCESS';
  for (const [user, role] of [[s.buyer, 'authenticated'], [s.seller, 'authenticated'], [cpa.id, 'authenticated'], [s.outsider, 'authenticated'], [null, 'anon'], [null, 'service_role']])
    await assert.rejects(step(user, license, 'Do not contact', {}, role), permissionDenied);
  await mailFirst(license);
  const later = await step(analyst.id, license, 'Follow up later', {r: reply(), follow: day(30)});
  assert.deepEqual([later.status, later.reply_kind, later.reply_channel, later.reply_by, later.follow_up_on, later.letters], ['Follow up later', 'Not now', 'Phone call', 'rules', day(30), 1]);
  await step(analyst.id, license, 'Follow-up drafted', {text: letter('checking in')});
  await assert.rejects(step(analyst.id, license, 'Follow-up approved'), permissionDenied);
  const approved = await step(admin.id, license, 'Follow-up approved');
  assert.equal(approved.approved_by, admin.email);
  await assert.rejects(step(analyst.id, license, 'Mailed'), permissionDenied);
  assert.equal((await step(s.owner, license, 'Mailed')).letters, 2);
});

test('a follow-up has its own draft and approval; the history keeps each mailed letter word for word', async () => {
  const license = 'FICTIONAL-FOLLOW-UPS';
  await mailFirst(license);
  await assert.rejects(step(analyst.id, license, 'Letter drafted', {text: letter(2)}), /Decisions only move forward/);
  await assert.rejects(step(analyst.id, license, 'Follow-up drafted'), /Write the follow-up letter/);
  await step(analyst.id, license, 'Follow-up drafted', {text: 'Dear Fictional Owner,\n\n[Write your answer here]\n\n' + optOut});
  await assert.rejects(step(admin.id, license, 'Follow-up approved'), /\[brackets\]/);
  await assert.rejects(step(admin.id, license, 'Follow-up approved', {text: letter(2) + ' --'}), /single hyphens/);
  await assert.rejects(step(admin.id, license, 'Follow-up approved', {text: 'Dear Fictional Owner, no opt-out.'}), /opt-out sentence/);
  await step(admin.id, license, 'Follow-up approved', {text: letter(2)});
  await step(s.owner, license, 'Mailed');
  await step(analyst.id, license, 'Follow-up drafted', {text: letter(3)});
  await step(admin.id, license, 'Follow-up approved');
  assert.equal((await step(s.owner, license, 'Mailed')).letters, 3);
  await assert.rejects(step(analyst.id, license, 'Follow-up drafted', {text: letter(4)}), {code: '55000', message: /3 letters without a reply is the limit/});
  const mailed = (await events(license)).filter(e => e.to_status === 'Mailed').map(e => e.detail.letter);
  assert.deepEqual(mailed, [letter(1), letter(2), letter(3)]);
  await assert.rejects(s.db.query("update public.kalling_sourcing_events set detail='{}' where license_no=$1", [license]), /cannot be changed/);
  const answered = await step(analyst.id, license, 'Replied', {r: reply({kind: 'Question', text: 'What does the check cost?', evidence: 'What does the check cost?', channel: 'Letter'})});
  assert.equal(answered.reply_kind, 'Question');
  assert.equal((await step(analyst.id, license, 'Follow-up drafted', {text: letter('answer')})).status, 'Follow-up drafted', 'an owner who wrote back can be answered past the limit');
});

test('replies are checked before anything is saved: words, date, channel, kind and follow-up date', async () => {
  const license = 'FICTIONAL-REPLY-CHECKS';
  await mailFirst(license);
  const before = (await events(license)).length;
  const bad = [
    [reply({evidence: 'Words the owner never wrote.'}), /come from the reply/],
    [reply({received_on: day(2)}), /today or earlier/],
    [reply({received_on: 'soon'}), /today or earlier/],
    [reply({channel: 'Carrier pigeon'}), /how they replied/],
    [reply({kind: 'Maybe'}), /what kind of reply/],
    [reply({by: 'someone'}), /who sorted/],
    [reply({text: '   '}), /Write down what they said/],
    [reply({text: 'x'.repeat(2001), evidence: ''}), /2,000 characters/],
  ];
  for (const [r, message] of bad) await assert.rejects(step(analyst.id, license, 'Replied', {r}), message);
  await assert.rejects(step(analyst.id, license, 'Follow up later', {r: reply()}), /follow-up date/);
  await assert.rejects(step(analyst.id, license, 'Follow up later', {r: reply(), follow: day(-3)}), /today or later/);
  assert.equal((await events(license)).length, before, 'a refused step leaves no history');
  const saved = await step(analyst.id, license, 'Replied', {r: reply({text: '  Maybe next year,\n after the   busy season. ', evidence: 'Maybe next year, after the busy season.'})});
  assert.equal(saved.reply_text, 'Maybe next year, after the busy season.', 'spacing is tidied, words are kept');
  assert.deepEqual((await events(license)).at(-1).detail.reply.kind, 'Not now');
});

test('a request to stop is permanent, through either function; the first function still refuses the new steps', async () => {
  const license = 'FICTIONAL-REMOVE-ME';
  await mailFirst(license);
  await step(analyst.id, license, 'Do not contact', {r: reply({kind: 'Remove me', text: 'Please take me off your list.', evidence: 'Please take me off your list.', channel: 'Letter'})});
  for (const status of ['Follow up later', 'Follow-up drafted', 'Replied'])
    await assert.rejects(step(s.owner, license, status, {text: letter(9), follow: day(9)}), /asked not to be contacted/);
  await assert.rejects(s.one(s.owner, 'select public.kalling_sourcing_decide($1,$2,$3,$4)', [license, 'Replied', null, null]), /asked not to be contacted/);
  await assert.rejects(s.db.query("update public.kalling_sourcing_decisions set status='Mailed' where license_no=$1", [license]), /Do not contact is permanent/);
  await assert.rejects(s.one(s.owner, 'select public.kalling_sourcing_decide($1,$2,$3,$4)', ['FICTIONAL-OLD', 'Follow up later', null, null]), /Choose a sourcing decision/);
  const listed = (await s.one(admin.id, 'select public.kalling_sourcing_list() as decisions', [])).find(d => d.license_no === license);
  assert.deepEqual([listed.status, listed.reply_kind, listed.letters], ['Do not contact', 'Remove me', 1]);
});

test('review of #109: a stop is final, dates use the UTC day, quotes follow the app\'s rules, a reply withdraws a pending follow-up', async () => {
  const license = 'FICTIONAL-REVIEW-109';
  await mailFirst(license);
  const stop = reply({kind: 'Remove me', text: 'Please stop.', evidence: 'Please stop.', channel: 'Letter'});
  await assert.rejects(step(analyst.id, license, 'Follow up later', {r: stop, follow: day(30)}), /can only be saved as do not contact/);
  await assert.rejects(step(analyst.id, license, 'Replied', {r: stop}), /can only be saved as do not contact/);
  await assert.rejects(step(analyst.id, license, 'Follow up later', {r: reply({kind: 'Wrong person'}), follow: day(30)}), /cannot be saved as "Follow up later"/);
  // A database session far ahead of UTC still uses the UTC day, as the app does.
  await s.db.query("set time zone 'Pacific/Kiritimati'");
  try {
    await assert.rejects(step(analyst.id, license, 'Replied', {r: reply({kind: 'Question', received_on: day(1)})}), /today or earlier/);
    await assert.rejects(step(analyst.id, license, 'Follow up later', {r: reply(), follow: day(-1)}), /today or later/);
  } finally { await s.db.query("set time zone 'UTC'"); }
  await assert.rejects(step(analyst.id, license, 'Replied', {r: reply({kind: 'Question', text: 'a'.repeat(401) + '?', evidence: 'a'.repeat(401)})}), /400 characters or fewer/);
  const nb = await step(analyst.id, license, 'Follow up later', {r: reply({text: 'Maybe next   year.', evidence: 'Maybe next year.'}), follow: day(30)});
  assert.equal(nb.reply_text, 'Maybe next year.', 'a no-break space counts as a space, as in the app');
  await step(analyst.id, license, 'Follow-up drafted', {text: letter(2)});
  await step(admin.id, license, 'Follow-up approved');
  const back = await step(analyst.id, license, 'Replied', {r: reply({kind: 'Interested', text: 'Yes, call me.', evidence: 'Yes, call me.'})});
  assert.deepEqual([back.status, back.letter, back.letters], ['Replied', letter(1), 1], 'the withdrawn follow-up gives way to the last letter mailed');
  const done = await step(analyst.id, license, 'Do not contact', {r: stop});
  assert.equal(done.reply_kind, 'Remove me');
});

test('re-review of #109: a letter mailed before this update comes back when a later follow-up is withdrawn; lengths count characters as people do', async () => {
  const license = 'FICTIONAL-PRE-UPDATE';
  // The row as it stood before the update: mailed, with no letter in the history and nothing counted yet.
  await s.db.query("insert into public.kalling_sourcing_decisions(license_no,status,letter,approved_by,approved_at,mailed_at,updated_by,updated_at) values($1,'Mailed',$2,'Fictional Admin',now(),now(),'Fictional Admin',now())", [license, letter(1)]);
  await s.db.query('update public.kalling_sourcing_decisions set letters=0,last_mailed=null where license_no=$1', [license]);
  // The update's own backfill statement, as written in the migration file.
  const sql = await readFile(new URL('../migrations/20261216090000_kalling_sourcing_replies.sql', import.meta.url), 'utf8');
  const backfill = sql.match(/^update public\.kalling_sourcing_decisions set letters=1,last_mailed=letter[^;]*;/m)[0];
  await s.db.query(backfill.replace("where mailed_at", "where license_no='" + license + "' and mailed_at"));
  await step(analyst.id, license, 'Follow-up drafted', {text: letter(2)});
  await step(admin.id, license, 'Follow-up approved');
  const back = await step(analyst.id, license, 'Replied', {r: reply({kind: 'Interested', text: 'Yes, call me.', evidence: 'Yes, call me.'})});
  assert.deepEqual([back.letter, back.last_mailed, back.letters], [letter(1), letter(1), 1], 'the withdrawn follow-up gives way to the letter mailed before the update');
  // 399 letters and one emoji are 400 characters, in the database and in the app alike.
  const quote = 'a'.repeat(399) + '🙂';
  const ok = await step(analyst.id, license, 'Follow up later', {r: reply({kind: 'Not now', text: quote + ' Maybe next year.', evidence: quote}), follow: day(30)});
  assert.equal([...ok.reply_evidence].length, 400);
  await assert.rejects(step(analyst.id, license, 'Follow up later', {r: reply({kind: 'Not now', text: 'a' + quote + ' Later.', evidence: 'a' + quote}), follow: day(30)}), /400 characters or fewer/);
});

test('Dec 19 (follow-up from review of #109): another reply while Replied keeps the earlier one', async () => {
  await mailFirst('FICTIONAL-AGAIN-1');
  const first = reply({text: 'Sounds interesting, call me.', evidence: 'call me', kind: 'Interested', received_on: day(-3)});
  const d1 = await step(analyst.id, 'FICTIONAL-AGAIN-1', 'Replied', {r: first});
  assert.equal(d1.status, 'Replied');
  assert.deepEqual(d1.earlier_replies, []);
  await assert.rejects(step(analyst.id, 'FICTIONAL-AGAIN-1', 'Replied'), {code: '22023', message: /Write down what they said before saving another reply/});
  const second = reply({text: 'One question: do you charge up front?', evidence: 'do you charge up front?', kind: 'Question', received_on: day(-1)});
  const d2 = await step(analyst.id, 'FICTIONAL-AGAIN-1', 'Replied', {r: second});
  assert.equal(d2.status, 'Replied');
  assert.equal(d2.reply_text, 'One question: do you charge up front?');
  assert.equal(d2.earlier_replies.length, 1);
  assert.equal(d2.earlier_replies[0].text, 'Sounds interesting, call me.');
  assert.equal(d2.earlier_replies[0].kind, 'Interested');
  assert.equal(d2.earlier_replies[0].received_on, day(-3));
  const h = await events('FICTIONAL-AGAIN-1');
  assert.deepEqual(h.filter(e => e.detail?.reply).map(e => e.detail.reply.text), ['Sounds interesting, call me.', 'One question: do you charge up front?'], 'the history keeps both too');
  // Only the 20 most recent earlier replies are kept on the record; the history keeps every one.
  for (let i = 0; i < 22; i++) await step(analyst.id, 'FICTIONAL-AGAIN-1', 'Replied', {r: reply({text: `Fictional reply ${i}.`, evidence: '', kind: 'Question'})});
  const d3 = (await s.one(s.owner, 'select public.kalling_sourcing_list() as l')).find(x => x.license_no === 'FICTIONAL-AGAIN-1');
  assert.equal(d3.earlier_replies.length, 20);
  assert.equal(d3.earlier_replies.at(-1).text, 'Fictional reply 20.');
  assert.equal(d3.reply_text, 'Fictional reply 21.');
  await assert.rejects(s.db.query("update public.kalling_sourcing_decisions set earlier_replies='{}'::jsonb where license_no='FICTIONAL-AGAIN-1'"), /earlier_replies/, 'the column is always a list');
});

test('Dec 19 (follow-up from review of #112): an approved letter goes back for review with a reason, and needs a new approval', async () => {
  await step(analyst.id, 'FICTIONAL-BACK-1', 'Letter drafted', {text: letter(1)});
  await step(admin.id, 'FICTIONAL-BACK-1', 'Letter approved');
  await assert.rejects(step(analyst.id, 'FICTIONAL-BACK-1', 'Letter drafted'), {code: '22023', message: /Say why the letter goes back for review/});
  const back = await step(analyst.id, 'FICTIONAL-BACK-1', 'Letter drafted', {note: 'The list now names a different owner.'});
  assert.equal(back.status, 'Letter drafted');
  assert.equal(back.letter, letter(1));
  assert.equal(back.approved_by, null);
  assert.equal(back.approved_at, null);
  await assert.rejects(step(s.owner, 'FICTIONAL-BACK-1', 'Mailed'), {code: '55000'}, 'nothing goes out without a new approval');
  await step(analyst.id, 'FICTIONAL-BACK-1', 'Letter drafted', {text: letter(2)});
  assert.equal((await step(admin.id, 'FICTIONAL-BACK-1', 'Letter approved')).status, 'Letter approved');
  assert.equal((await step(s.owner, 'FICTIONAL-BACK-1', 'Mailed')).letters, 1);
  const h = await events('FICTIONAL-BACK-1');
  assert.ok(h.some(e => e.from_status === 'Letter approved' && e.to_status === 'Letter drafted'), 'the history shows it went back');
  // A follow-up goes back the same way.
  await step(analyst.id, 'FICTIONAL-BACK-1', 'Follow-up drafted', {text: letter(3)});
  await step(admin.id, 'FICTIONAL-BACK-1', 'Follow-up approved');
  assert.equal((await step(analyst.id, 'FICTIONAL-BACK-1', 'Follow-up drafted', {note: 'The list now names a different owner.'})).status, 'Follow-up drafted');
  // The buyer-side and anonymous roles still cannot touch it.
  await assert.rejects(step(cpa.id, 'FICTIONAL-BACK-1', 'Follow-up approved'), permissionDenied);
});
