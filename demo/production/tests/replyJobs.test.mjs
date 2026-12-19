import assert from 'node:assert/strict';
import {after, before, test} from 'node:test';
import {executionFixture} from './execution-helpers.mjs';
import {replyPacket} from '../../lib/replyModel.ts';

// Dec 16: "reply" assignments. One owner reply and its date go to the firm's own research computer, and nothing
// else. Fictional data only.
const enqueue = 'select public.kalling_agent_enqueue($1,$2,$3)';
const denied = {code: '42501'};
let s, analyst, viewer, otherFirm;

async function account(name) {
  const id = crypto.randomUUID();
  await s.db.query('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())', [id, `fictional-reply-job-${name}@marketplace.invalid`]);
  return {id, email: `fictional-reply-job-${name}@marketplace.invalid`};
}
async function staff(role) {
  const person = await account(role);
  const token = await s.one(s.owner, 'select public.kalling_invite_member($1,$2,$3)', [s.firm, person.email, role]);
  await s.one(person.id, 'select public.kalling_accept_invite($1)', [token]);
  return person;
}
async function pair(version) {
  const code = await s.one(s.owner, 'select public.kalling_agent_create_pairing($1,$2)', [s.firm, 'Fictional Mac ' + version]);
  const p = await s.one(null, 'select public.kalling_worker_pair($1,$2)', [code, version], 'anon');
  await s.one(null, 'select public.kalling_worker_heartbeat($1,$2,$3,$4,$5)', [p.token, 'ready', 'ok', version, 'qwen3:4b'], 'anon');
  return p.token;
}

before(async () => {
  s = await executionFixture();
  analyst = await staff('analyst');
  viewer = (await s.db.query("select user_id from public.kalling_members where firm_id=$1 and role='viewer' limit 1", [s.firm])).rows[0]?.user_id;
  otherFirm = await s.one(s.outsider, 'select public.kalling_create_firm($1,$2)', ['Fictional other brokerage', {firm: {name: 'Fictional other brokerage'}, companies: [{id: 'c9', name: 'Fictional Other HVAC'}], deals: [], events: []}]);
});
after(async () => s?.db.close());

test('a Kalling advisor sends one reply and its date; the same reply is one assignment', async () => {
  const p = await replyPacket('Got your letter. My wife handles the books, talk to her.', '2026-12-15');
  const id = await s.one(analyst.id, enqueue, [s.firm, 'reply', JSON.stringify(p)]);
  assert.ok(id);
  assert.equal(await s.one(analyst.id, enqueue, [s.firm, 'reply', JSON.stringify(p)]), id, 'asking twice does not queue twice');
  const row = (await s.db.query('select company_id,kind from public.kalling_agent_jobs where id=$1', [id])).rows[0];
  assert.deepEqual(row, {company_id: 'sourcing', kind: 'reply'});
});

test('only house-firm advisors; only the reply and its date', async () => {
  const p = await replyPacket('Please send more details about the check.', '2026-12-15');
  if (viewer) await assert.rejects(s.one(viewer, enqueue, [s.firm, 'reply', JSON.stringify(p)]), /./);
  for (const user of [s.buyer, s.seller]) await assert.rejects(s.one(user, enqueue, [s.firm, 'reply', JSON.stringify(p)]), /./);
  await assert.rejects(s.one(s.outsider, enqueue, [otherFirm, 'reply', JSON.stringify(p)]), denied, 'another firm cannot send replies to its own computer');
  const bad = [
    [{...p, company: {id: 'c1', name: 'Fictional HVAC'}}, /Only the reply and its date/],
    [{...p, data: {...p.data, owner: 'Fictional Owner'}}, /Only the reply and its date/],
    [{...p, id: 'reply-' + 'a'.repeat(40)}, /Unsupported reply assignment/],
    [{...p, data: {...p.data, text: ' '}}, /Unsupported reply assignment/],
    [{...p, data: {...p.data, text: 'x'.repeat(2001)}}, /Unsupported reply assignment/],
    [{...p, scopeId: 'c1'}, /Unsupported reply assignment/],
    [{...p, playbook: 'local-research-v1'}, /playbook does not match/],
  ];
  for (const [packet, message] of bad) await assert.rejects(s.one(analyst.id, enqueue, [s.firm, 'reply', JSON.stringify(packet)]), message);
});

test('workers before kalling-worker-4 never receive a reply; a current worker gets only the reply', async () => {
  const old = await pair('kalling-worker-3'), current = await pair('kalling-worker-4');
  await s.db.query("update public.kalling_agent_jobs set status='cancelled' where status in ('queued','retry','running')");
  const p = await replyPacket('Not sure yet. Depends on my health and the business next year.', '2026-12-14');
  const id = await s.one(analyst.id, enqueue, [s.firm, 'reply', JSON.stringify(p)]);
  assert.equal(await s.one(null, 'select public.kalling_worker_claim($1)', [old], 'anon'), null, 'an old worker skips it');
  const claim = await s.one(null, 'select public.kalling_worker_claim($1)', [current], 'anon');
  assert.equal(claim?.id, id);
  const sent = typeof claim.packet === 'string' ? JSON.parse(claim.packet) : claim.packet;
  assert.deepEqual(Object.keys(sent).sort(), ['data', 'id', 'inputHash', 'kind', 'playbook', 'scopeId', 'version']);
  assert.deepEqual(Object.keys(sent.data).sort(), ['receivedOn', 'text']);
  const result = JSON.stringify({executionPolicy: 'local-only-required-v2', playbook: 'local-reply-v1', id: p.id, inputHash: p.inputHash, kind: 'reply', provider: 'Ollama local', answer: {kind: 'Not now', quote: 'Depends on my health and the business next year.', reason: 'They may revisit next year.'}});
  assert.equal(await s.one(null, 'select public.kalling_worker_finish($1,$2,$3,$4)', [current, id, claim.lease_token, result], 'anon'), 'ok');
});

test('every other assignment still needs a company in the firm workspace', async () => {
  const packet = company => JSON.stringify({version: 1, playbook: 'local-teaser-v1', id: 'fictional-teaser-' + company, company: {id: company, name: 'Fictional'}});
  await assert.rejects(s.one(analyst.id, enqueue, [s.firm, 'teaser', packet('sourcing')]), /Company not in this firm/);
  assert.ok(await s.one(analyst.id, enqueue, [s.firm, 'teaser', packet('c1')]));
});

test('review of #110: firm viewers cannot read reply rows, and still read every other assignment', async () => {
  const p = await replyPacket('Got your letter. Fictional words only an advisor should read.', '2026-12-13');
  const id = await s.one(analyst.id, enqueue, [s.firm, 'reply', JSON.stringify(p)]);
  const other = await s.one(analyst.id, enqueue, [s.firm, 'teaser', JSON.stringify({version: 1, playbook: 'local-teaser-v1', id: 'fictional-teaser-viewer', company: {id: 'c1', name: 'Fictional'}})]);
  const seen = async user => (await s.as(user, 'select id,kind,packet,result from public.kalling_agent_jobs where id = any($1)', [[id, other]])).map(r => r.kind).sort();
  const v = await staff('viewer');
  assert.deepEqual(await seen(v.id), ['teaser'], 'a viewer sees the teaser, not the reply');
  assert.deepEqual(await seen(analyst.id), ['reply', 'teaser'], 'an advisor sees both');
  assert.deepEqual(await seen(s.buyer), [], 'outsiders see neither');
});

test('review of #110: the reply must be a JSON string and the date a real calendar date', async () => {
  const p = await replyPacket('A fictional reply for type checks.', '2026-12-15');
  const bad = [
    {...p, data: {...p.data, text: {nested: 'object'}}},
    {...p, data: {...p.data, text: ['array']}},
    {...p, data: {...p.data, receivedOn: '2026-02-30'}},
    {...p, data: {...p.data, receivedOn: 20261215}},
    {...p, version: '1'},
  ];
  for (const packet of bad) await assert.rejects(s.one(analyst.id, enqueue, [s.firm, 'reply', JSON.stringify(packet)]), /Unsupported reply assignment/);
  const retry = await replyPacket('A fictional reply for type checks.', '2026-12-15', 2);
  assert.notEqual(await s.one(analyst.id, enqueue, [s.firm, 'reply', JSON.stringify(retry)]), await s.one(analyst.id, enqueue, [s.firm, 'reply', JSON.stringify(p)]), 'a new try is a new assignment');
});

test('review of #110: a computer that restarts on an older worker never resumes a reply', async () => {
  await s.db.query("update public.kalling_agent_jobs set status='cancelled' where status in ('queued','retry','running')");
  const code = await s.one(s.owner, 'select public.kalling_agent_create_pairing($1,$2)', [s.firm, 'Fictional Mac that downgrades']);
  const {token} = await s.one(null, 'select public.kalling_worker_pair($1,$2)', [code, 'kalling-worker-4'], 'anon');
  const beat = version => s.one(null, 'select public.kalling_worker_heartbeat($1,$2,$3,$4,$5)', [token, 'ready', 'ok', version, 'qwen3:4b'], 'anon');
  await beat('kalling-worker-4');
  const id = await s.one(analyst.id, enqueue, [s.firm, 'reply', JSON.stringify(await replyPacket('A fictional reply claimed on worker 4.', '2026-12-15'))]);
  assert.equal((await s.one(null, 'select public.kalling_worker_claim($1)', [token], 'anon')).id, id);
  await beat('kalling-worker-3');
  assert.equal(await s.one(null, 'select public.kalling_worker_claim($1)', [token], 'anon'), null, 'the running reply is not handed back to worker 3');
  await beat('kalling-worker-4');
  assert.equal((await s.one(null, 'select public.kalling_worker_claim($1)', [token], 'anon')).id, id, 'back on worker 4, it resumes');
});
