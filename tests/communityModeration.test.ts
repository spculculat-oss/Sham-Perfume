import assert from 'node:assert/strict';
import test from 'node:test';
import { Vault } from '../server/community/crypto';
import { SCHEMA_VERSION, connectPglite, migrate, type Sql } from '../server/community/db';
import * as service from '../server/community/service';
import * as social from '../server/community/social';
import * as admin from '../server/community/admin';
import * as appeals from '../server/community/appeals';
import { classifyCommunityPost } from '../server/community/contentModeration';

const KEY = 'moderation-test-data-key-0123456789';
const fx = async () => ({ base: 'USD', updatedAt: '2026-11-13T00:00:00Z', rates: { USD: 1 } });

test('text moderation catches explicit terms with normalization but leaves ordinary perfumery discussion alone', () => {
  assert.deepEqual(classifyCommunityPost('An explicit porn link is not welcome'), { category: 'explicit_sexual', ruleCode: 'explicit_lexicon_v1' });
  assert.equal(classifyCommunityPost('This perfume has a beautiful rose heart and oud base'), null);
  assert.equal(classifyCommunityPost('What is sex education?'), null, 'generic educational wording is not a match');
  assert.equal(classifyCommunityPost('العطر عكس المتوقع'), null, 'Arabic terms are matched as whole words');
  assert.deepEqual(classifyCommunityPost('كلام قَحْبَة'), { category: 'explicit_sexual', ruleCode: 'explicit_lexicon_v1' });
  assert.deepEqual(classifyCommunityPost('you are a BITCH'), { category: 'obscene_profanity', ruleCode: 'profanity_lexicon_v1' });
});

test('first post violation removes the post and suspends posting; second repeat bans sessions, with audited admin reversal', async () => {
  const sql: Sql = await connectPglite();
  try {
    await migrate(sql);
    const ctx: service.Ctx = { sql, vault: new Vault(KEY), fx, env: {} };
    const email = 'moderation.member@example.com';
    const { me, token } = await service.register(ctx, { name: 'Moderation Member', email, password: 'Sham2026pass', country: 'EG' });

    await assert.rejects(social.createPost(ctx, me.id, { body: 'An explicit porn post' }), { code: 'POST_REMOVED_POSTING_SUSPENDED' });
    const [first] = await sql.query(`SELECT id, status FROM posts WHERE author_id = $1`, [me.id]);
    assert.equal(first.status, 'deleted', 'removed content is no longer visible but retained for accountable review');
    const [state1] = await sql.query(`SELECT moderation_strikes, post_suspended_until, status FROM users WHERE id = $1`, [me.id]);
    assert.equal(Number(state1.moderation_strikes), 1);
    assert.equal(state1.status, 'active', 'first strike does not ban the whole account');
    assert.ok(new Date(state1.post_suspended_until).getTime() > Date.now());
    await assert.rejects(social.createPost(ctx, me.id, { body: 'A clean post during the suspension' }), { code: 'POSTING_SUSPENDED' });
    assert.ok(await service.authenticate(ctx, token), 'first strike retains a valid community session');
  } finally { await sql.close(); }
});

test('a second violation during the first 14-day restriction bans the account and an admin can reverse a false positive', async () => {
  const sql: Sql = await connectPglite();
  try {
    await migrate(sql);
    const ctx: service.Ctx = { sql, vault: new Vault(`${KEY}-second`), fx, env: {} };
    const email = 'moderation.repeat@example.com';
    const { me, token } = await service.register(ctx, { name: 'Repeat Member', email, password: 'Sham2026pass', country: 'EG' });
    await assert.rejects(social.createPost(ctx, me.id, { body: 'A profanity: shit' }), { code: 'POST_REMOVED_POSTING_SUSPENDED' });
    const [case1] = await sql.query(`SELECT id FROM moderation_cases WHERE user_id = $1 ORDER BY created_at`, [me.id]);
    await assert.rejects(social.createPost(ctx, me.id, { body: 'Repeated explicit porn content' }), { code: 'POST_REMOVED_ACCOUNT_BANNED' });
    const [account] = await sql.query(`SELECT status, moderation_strikes FROM users WHERE id = $1`, [me.id]);
    assert.equal(account.status, 'banned');
    assert.equal(Number(account.moderation_strikes), 2);
    assert.equal(await service.authenticate(ctx, token), undefined);
    assert.equal((await sql.query(`SELECT count(*)::int AS n FROM sessions WHERE user_id = $1`, [me.id]))[0].n, 0);
    await assert.rejects(service.login(ctx, { email, password: 'Sham2026pass' }), { code: 'ACCOUNT_BANNED' });

    const cases = await admin.moderationCases(ctx);
    assert.equal(cases.length, 2);
    const secondCase = cases.find((item) => item.strike === 2)!;
    await admin.reviewModerationCase(ctx, secondCase.id, { decision: 'reversed', note: 'Human review: false positive' });
    const [restored] = await sql.query(`SELECT status, moderation_strikes FROM users WHERE id = $1`, [me.id]);
    assert.equal(restored.status, 'active');
    assert.equal(Number(restored.moderation_strikes), 1);
    const [secondPost] = await sql.query(`SELECT status FROM posts WHERE author_id = $1 ORDER BY created_at DESC LIMIT 1`, [me.id]);
    assert.equal(secondPost.status, 'visible', 'a reversed case restores the post for admin-reviewed appeal');
    await admin.reviewModerationCase(ctx, case1.id, { decision: 'confirmed', note: 'Human review confirmed' });
    assert.equal((await admin.moderationCases(ctx)).length, 0);
  } finally { await sql.close(); }
});


test('members can appeal their own automatic moderation case and an accepted appeal restores the post', async () => {
  const sql: Sql = await connectPglite();
  try {
    await migrate(sql);
    const ctx: service.Ctx = { sql, vault: new Vault(`${KEY}-appeal`), fx, env: {} };
    const { me } = await service.register(ctx, { name: 'Appeal Member', email: 'appeal.member@example.com', password: 'Sham2026pass', country: 'EG' });
    await assert.rejects(social.createPost(ctx, me.id, { body: 'An explicit porn post for review' }), { code: 'POST_REMOVED_POSTING_SUSPENDED' });
    const ownCases = await appeals.mine(ctx, me.id);
    assert.equal(ownCases.length, 1);
    assert.equal(ownCases[0].appeal, null);
    const caseId = ownCases[0].id;
    await assert.rejects(appeals.submit(ctx, 'not-the-owner', caseId, 'This is my explanation for the decision.'), { code: 'NOT_FOUND' });
    const submitted = await appeals.submit(ctx, me.id, caseId, 'This is my explanation for why the automated decision should be reviewed.');
    assert.equal(submitted.status, 'open');
    await assert.rejects(appeals.submit(ctx, me.id, caseId, 'A second explanation should not be accepted.'), { code: 'APPEAL_ALREADY_SUBMITTED' });
    const queue = await appeals.list(ctx, 'open');
    assert.equal(queue.length, 1);
    assert.equal(queue[0].userId, me.id);
    // An independent administrator ban must never be lifted by a post appeal.
    await sql.query(`UPDATE users SET status = 'banned' WHERE id = $1`, [me.id]);
    await appeals.review(ctx, submitted.id, { decision: 'accepted', note: 'Human review found this was a false positive.' });
    assert.equal((await appeals.list(ctx, 'open')).length, 0);
    const [member] = await sql.query(`SELECT moderation_strikes, post_suspended_until, status FROM users WHERE id = $1`, [me.id]);
    assert.equal(Number(member.moderation_strikes), 0);
    assert.equal(member.post_suspended_until, null);
    assert.equal(member.status, 'banned');
    const [post] = await sql.query(`SELECT status FROM posts WHERE author_id = $1`, [me.id]);
    assert.equal(post.status, 'visible');
    const [caseRow] = await sql.query(`SELECT review_status, review_note FROM moderation_cases WHERE user_id = $1`, [me.id]);
    assert.equal(caseRow.review_status, 'reversed');
    assert.match(caseRow.review_note, /false positive/);
    const [audit] = await sql.query(`SELECT count(*)::int AS n FROM audit WHERE action = 'community_appeal_accepted'`);
    assert.equal(audit.n, 1);
  } finally { await sql.close(); }
});


test('a rejected appeal confirms the moderation case without restoring the removed post', async () => {
  const sql: Sql = await connectPglite();
  try {
    await migrate(sql);
    const ctx: service.Ctx = { sql, vault: new Vault(`${KEY}-appeal-reject`), fx, env: {} };
    const { me } = await service.register(ctx, { name: 'Appeal Rejected', email: 'appeal.rejected@example.com', password: 'Sham2026pass', country: 'EG' });
    await assert.rejects(social.createPost(ctx, me.id, { body: 'An explicit porn post awaiting review' }), { code: 'POST_REMOVED_POSTING_SUSPENDED' });
    const [caseRow] = await sql.query(`SELECT id FROM moderation_cases WHERE user_id = $1`, [me.id]);
    const appeal = await appeals.submit(ctx, me.id, caseRow.id, 'Please review this moderation decision and its context.');
    await appeals.review(ctx, appeal.id, { decision: 'rejected', note: 'Human review confirmed the policy violation.' });
    const [post] = await sql.query(`SELECT status FROM posts WHERE author_id = $1`, [me.id]);
    const [member] = await sql.query(`SELECT moderation_strikes FROM users WHERE id = $1`, [me.id]);
    const [moderation] = await sql.query(`SELECT review_status FROM moderation_cases WHERE id = $1`, [caseRow.id]);
    assert.equal(post.status, 'deleted');
    assert.equal(Number(member.moderation_strikes), 1);
    assert.equal(moderation.review_status, 'confirmed');
    await assert.rejects(appeals.review(ctx, appeal.id, { decision: 'accepted', note: 'Attempt to review twice.' }), { code: 'APPEAL_ALREADY_REVIEWED' });
  } finally { await sql.close(); }
});


test('the current schema upgrades an existing v15 database with appeals and formula snapshots', async () => {
  const sql: Sql = await connectPglite();
  try {
    await migrate(sql);
    await sql.query(`DROP TABLE moderation_appeals`);
    await sql.query(`UPDATE community_meta SET value = '15' WHERE key = 'schema'`);
    await migrate(sql);
    const [table] = await sql.query(`SELECT to_regclass('moderation_appeals') AS name`);
    const [version] = await sql.query(`SELECT value FROM community_meta WHERE key = 'schema'`);
    assert.equal(table.name, 'moderation_appeals');
    assert.equal(Number(version.value), SCHEMA_VERSION);
  } finally { await sql.close(); }
});
