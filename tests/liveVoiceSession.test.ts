import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import type { AddressInfo } from 'node:net';
import { createLiveVoiceSessionRouter } from '../server/liveVoiceSession';
import { connectPglite, migrate } from '../server/community/db';
import type { Community } from '../server/community/router';

async function withRouter(router: express.Router, run: (url: string) => Promise<void>) {
  const app = express();
  app.use(express.json());
  app.use('/api/voice', router);
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', resolve));
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/voice/live/session`;
  try { await run(url); } finally { await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve())); }
}

async function withMember(token: string, run: (community: Community) => Promise<void>) {
  const sql = await connectPglite();
  await migrate(sql);
  await sql.query('INSERT INTO users (id, handle, name, email_idx, email_enc, pass_hash) VALUES ($1, $2, $3, $4, $5, $6)', ['member-1', 'member', 'Member', 'member@example.test', 'encrypted', 'hash']);
  const community = {
    ready: async () => ({ sql }),
    status: async () => ({ enabled: true }),
    userFrom: async (req: express.Request) => req.headers.authorization === `Bearer ${token}`
      ? { id: 'member-1', handle: 'member', name: 'Member', role: 'user', status: 'active', lang: 'ar' }
      : undefined,
  } as unknown as Community;
  try { await run(community); } finally { await sql.close(); }
}

const post = (url: string, body: unknown, token?: string) => fetch(url, {
  method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body),
});

test('live voice session denies anonymous requests and never contacts the provider', async () => {
  await withMember('member-token', async (community) => {
    let calls = 0;
    const router = createLiveVoiceSessionRouter({
      community, env: { OPENAI_API_KEY: 'server-only-key' },
      fetch: async () => { calls++; throw new Error('must not call'); },
    });
    await withRouter(router, async (url) => {
      const response = await post(url, { language: 'ar' });
      assert.equal(response.status, 401);
      assert.deepEqual(await response.json(), { code: 'MEMBER_REQUIRED' });
      assert.equal(response.headers.get('cache-control'), 'no-store');
      assert.equal(calls, 0);
    });
  });
});

test('live voice session validates language before consuming quota or calling provider', async () => {
  await withMember('member-token', async (community) => {
    let calls = 0;
    const router = createLiveVoiceSessionRouter({
      community, env: { OPENAI_API_KEY: 'server-only-key', SHAM_LIVE_VOICE_SESSIONS_PER_HOUR: '1' },
      fetch: async () => { calls++; throw new Error('must not call'); },
    });
    await withRouter(router, async (url) => {
      const response = await post(url, { language: 'bogus' }, 'member-token');
      assert.equal(response.status, 400);
      assert.deepEqual(await response.json(), { code: 'INVALID_LANGUAGE' });
      assert.equal(calls, 0);
      const context = await community.ready();
      const [row] = await context!.sql.query('SELECT count(*)::int AS count FROM voice_session_limits');
      assert.equal(row.count, 0);
    });
  });
});

test('authenticated voice bootstrap returns only the ephemeral secret and never leaks provider key', async () => {
  await withMember('member-token', async (community) => {
    let sent: Record<string, unknown> | undefined;
    const router = createLiveVoiceSessionRouter({
      community, env: { OPENAI_API_KEY: 'server-only-key', SHAM_LIVE_VOICE_NAME: 'invalid' },
      fetch: async (_url, init) => {
        assert.equal(new Headers(init?.headers).get('authorization'), 'Bearer server-only-key');
        sent = JSON.parse(String(init?.body)) as Record<string, unknown>;
        return new Response(JSON.stringify({ client_secret: { value: 'ephemeral-secret', expires_at: 1_900_000_000 } }), { status: 200, headers: { 'Content-Type': 'application/json' } });
      },
    });
    await withRouter(router, async (url) => {
      const response = await post(url, { language: 'ar' }, 'member-token');
      assert.equal(response.status, 200);
      assert.equal(response.headers.get('cache-control'), 'no-store');
      assert.deepEqual(await response.json(), { clientSecret: 'ephemeral-secret', model: 'gpt-realtime', voice: 'cedar', expiresAt: 1_900_000_000 });
      assert.equal(JSON.stringify(sent).includes('server-only-key'), false);
      assert.equal(JSON.stringify(sent).includes('tools'), false);
      assert.match(JSON.stringify(sent), /العربية المصرية/);
      const session = sent?.session as { audio?: { input?: { transcription?: Record<string, unknown> } } };
      assert.equal(session.audio?.input?.transcription?.language, undefined);
    });
  });
});

test('live voice bootstrap enforces the hourly per-member cap in shared community storage', async () => {
  await withMember('member-token', async (community) => {
    let calls = 0;
    const router = createLiveVoiceSessionRouter({
      community, env: { OPENAI_API_KEY: 'server-only-key', SHAM_LIVE_VOICE_SESSIONS_PER_HOUR: '1' },
      fetch: async () => { calls++; return new Response(JSON.stringify({ value: 'short-secret' }), { status: 200 }); },
    });
    await withRouter(router, async (url) => {
      const responses = await Promise.all([
        post(url, { language: 'en' }, 'member-token'),
        post(url, { language: 'en' }, 'member-token'),
      ]);
      assert.deepEqual(responses.map((response) => response.status).sort(), [200, 429]);
      const limited = responses.find((response) => response.status === 429)!;
      assert.equal(limited.headers.get('retry-after'), '3600');
      assert.equal(calls, 1);
      const context = await community.ready();
      const [row] = await context!.sql.query('SELECT count(*)::int AS count FROM voice_session_limits WHERE user_id = $1', ['member-1']);
      assert.equal(row.count, 1);
    });
  });
});
