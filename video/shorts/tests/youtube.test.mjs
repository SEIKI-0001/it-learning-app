import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile, stat, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { createOAuthRequest, exchangeAuthorizationCode, refreshAccessToken, uploadPrivateVideo } from '../lib/youtube.mjs';
const approved = { approveLive: true, env: { YOUTUBE_LIVE_UPLOAD_APPROVED: 'yes' } };
const session = 'https://www.googleapis.com/upload/youtube/v3/videos?upload_id=SECRET';
const reply = (status, body = null, headers = {}) => new Response(body === null ? null : JSON.stringify(body), { status, headers });
async function fixture(t) {
  const dir = await mkdtemp(join(tmpdir(), 'youtube-test-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const file = join(dir, 'video.mp4');
  await writeFile(file, Buffer.from('video-bytes'));
  const qualityFile = join(dir, 'quality.json');
  await writeFile(qualityFile, JSON.stringify({ mediaSha256: createHash('sha256').update(await readFile(file)).digest('hex'), automatedChecks: 'passed', reviewRequired: ['human review'] }));
  return { file, qualityFile, stateDir: join(dir, 'state'), title: 'Test', ...approved, accessToken: 'ACCESS_SECRET' };
}
test('OAuth generates random state and S256 PKCE with upload-only scope', () => {
  const a = createOAuthRequest({ clientId: 'client', redirectUri: 'http://127.0.0.1:8080/callback' });
  const b = createOAuthRequest({ clientId: 'client', redirectUri: 'http://127.0.0.1:8080/callback' });
  const u = new URL(a.url);
  assert.notEqual(a.state, b.state);
  assert.equal(u.searchParams.get('state'), a.state);
  assert.equal(u.searchParams.get('scope'), 'https://www.googleapis.com/auth/youtube.upload');
  assert.equal(u.searchParams.get('code_challenge_method'), 'S256');
  assert.equal(u.searchParams.get('code_challenge'), createHash('sha256').update(a.codeVerifier).digest('base64url'));
});
test('OAuth rejects wrong state before network and sends PKCE on valid exchange', async () => {
  let calls = 0;
  const fetchImpl = async (_url, o) => { calls++; assert.equal(new URLSearchParams(o.body).get('code_verifier'), 'verifier'); return reply(200, { access_token: 'token' }); };
  const args = { clientId: 'client', clientSecret: 'secret', redirectUri: 'http://localhost/cb', code: 'code', codeVerifier: 'verifier', expectedState: 'state', receivedState: 'wrong', fetchImpl, ...approved };
  await assert.rejects(exchangeAuthorizationCode(args), /state/);
  assert.equal(calls, 0);
  assert.equal((await exchangeAuthorizationCode({ ...args, receivedState: 'state' })).access_token, 'token');
});
test('refresh requires approval and sanitizes errors', async () => {
  let calls = 0;
  const fetchImpl = async () => { calls++; throw new Error('secret https://tokens.example'); };
  await assert.rejects(refreshAccessToken({ refreshToken: 'secret', fetchImpl, env: {} }), /approval/i);
  assert.equal(calls, 0);
  await assert.rejects(refreshAccessToken({ clientId: 'id', refreshToken: 'secret', fetchImpl, ...approved }), e => !e.message.includes('secret') && !e.message.includes('https:'));
});
test('mock persists private results without network and deduplicates bytes across paths', async t => {
  const args = await fixture(t);
  const fetchImpl = () => { throw new Error('network forbidden'); };
  const a = await uploadPrivateVideo({ ...args, mode: 'mock', fetchImpl });
  assert.equal(a.mode, 'mock');
  assert.equal(a.privacyStatus, 'private');
  const copy = join(args.stateDir, 'copy.mp4');
  await writeFile(copy, await readFile(args.file));
  const b = await uploadPrivateVideo({ ...args, file: copy, mode: 'mock', fetchImpl });
  assert.equal(b.videoId, a.videoId);
  assert.equal(b.duplicate, true);
});
test('live upload needs both approval gates and token', async t => {
  const args = await fixture(t);
  let calls = 0;
  const fetchImpl = () => { calls++; throw new Error('network forbidden'); };
  for (const change of [{ approveLive: false }, { env: {} }, { accessToken: '' }]) await assert.rejects(uploadPrivateVideo({ ...args, ...change, mode: 'live', fetchImpl }), /approval|token/i);
  assert.equal(calls, 0);
});
test('live forces private metadata, persists private history and skips duplicates', async t => {
  const args = await fixture(t);
  const requests = [];
  const fetchImpl = async (url, o) => { requests.push({ url, ...o }); return o.method === 'POST' ? reply(200, null, { location: session }) : reply(201, { id: 'real-id' }); };
  const result = await uploadPrivateVideo({ ...args, mode: 'live', fetchImpl });
  assert.equal(result.videoId, 'real-id');
  assert.equal(JSON.parse(requests[0].body).status.privacyStatus, 'private');
  assert.equal(requests[0].redirect, 'error');
  assert.equal(requests[1].headers['Content-Range'], 'bytes 0-10/11');
  const history = JSON.parse(await readFile(join(args.stateDir, 'live', 'history.json'), 'utf8'));
  assert.equal(Object.values(history.entries)[0].status, 'completed');
  assert.equal((await stat(join(args.stateDir, 'live', 'history.json'))).mode & 0o777, 0o600);
  assert.ok(!JSON.stringify(history).includes('ACCESS_SECRET'));
  assert.ok(!JSON.stringify(result).includes('SECRET'));
  assert.equal((await uploadPrivateVideo({ ...args, mode: 'live', fetchImpl })).duplicate, true);
  assert.equal(requests.length, 2);
});
test('lost completion is recovered by status probe without new session', async t => {
  const args = await fixture(t);
  await assert.rejects(uploadPrivateVideo({ ...args, mode: 'live', fetchImpl: async (_url, o) => o.method === 'POST' ? reply(200, null, { location: session }) : Promise.reject(new Error('secret')) }), /network/);
  let probes = 0;
  const result = await uploadPrivateVideo({ ...args, mode: 'live', fetchImpl: async (url, o) => {
    probes++; assert.equal(url, session); assert.equal(o.method, 'PUT');
    assert.equal(o.headers['Content-Range'], 'bytes */11'); assert.equal(o.headers['Content-Length'], '0');
    return reply(201, { id: 'recovered' });
  } });
  assert.equal(result.videoId, 'recovered'); assert.equal(probes, 1);
});
test('partial session resumes from server offset', async t => {
  const args = await fixture(t);
  await assert.rejects(uploadPrivateVideo({ ...args, mode: 'live', fetchImpl: async (_url, o) => o.method === 'POST' ? reply(200, null, { location: session }) : Promise.reject(new Error('lost')) }));
  let calls = 0;
  const result = await uploadPrivateVideo({ ...args, mode: 'live', fetchImpl: async (_url, o) => {
    if (++calls === 1) return reply(308, null, { range: 'bytes=0-3' });
    assert.equal(o.headers['Content-Range'], 'bytes 4-10/11'); assert.equal(Buffer.from(o.body).toString(), 'o-bytes');
    return reply(200, { id: 'resumed' });
  } });
  assert.equal(result.videoId, 'resumed');
});
test('ambiguous completion and expired session never automatically reupload', async t => {
  const args = await fixture(t);
  await assert.rejects(uploadPrivateVideo({ ...args, mode: 'live', fetchImpl: async (_url, o) => o.method === 'POST' ? reply(200, null, { location: session }) : reply(201, {}) }), /ambiguous/i);
  let calls = 0;
  await assert.rejects(uploadPrivateVideo({ ...args, mode: 'live', fetchImpl: async (_url, o) => { calls++; assert.equal(o.method, 'PUT'); return reply(404); } }), /reconcile/i);
  assert.equal(calls, 1);
});
test('rejects untrusted session URLs before forwarding credentials', async t => {
  const args = await fixture(t); let calls = 0;
  await assert.rejects(uploadPrivateVideo({ ...args, mode: 'live', fetchImpl: async () => { calls++; return reply(200, null, { location: 'https://www.googleapis.com.evil.test/upload?secret=x' }); } }), /session/i);
  assert.equal(calls, 1);
});
test('exclusive lock prevents concurrent upload', async t => {
  const args = await fixture(t); let release; let started;
  const blocked = new Promise(resolve => { release = resolve; });
  const ready = new Promise(resolve => { started = resolve; });
  const first = uploadPrivateVideo({ ...args, mode: 'live', fetchImpl: async (_url, o) => {
    if (o.method === 'POST') { started(); await blocked; return reply(200, null, { location: session }); }
    return reply(201, { id: 'once' });
  } });
  await ready;
  await assert.rejects(uploadPrivateVideo({ ...args, mode: 'live', fetchImpl: () => { throw new Error('should not call'); } }), /lock/i);
  release(); await first;
});
test('timeout terminates hung fetch', async () => {
  await assert.rejects(refreshAccessToken({ ...approved, clientId: 'id', refreshToken: 'secret', timeoutMs: 10, fetchImpl: () => new Promise(() => {}) }), /timeout/);
});
test('mock history cannot suppress a live upload of identical bytes', async t => {
  const args = await fixture(t);
  await uploadPrivateVideo({ ...args, mode: 'mock' });
  let calls = 0;
  const live = await uploadPrivateVideo({ ...args, mode: 'live', fetchImpl: async (_url, o) => {
    calls++;
    return o.method === 'POST' ? reply(200, null, { location: session }) : reply(201, { id: 'separate-live' });
  } });
  assert.equal(live.videoId, 'separate-live'); assert.equal(calls, 2);
});
test('failed initiation is never blindly retried', async t => {
  const args = await fixture(t);
  await assert.rejects(uploadPrivateVideo({ ...args, mode: 'live', fetchImpl: async () => { throw new Error('connection lost'); } }), /network/);
  await assert.rejects(uploadPrivateVideo({ ...args, mode: 'live', fetchImpl: async () => { assert.fail('must reconcile, not POST again'); } }), /initiation is ambiguous/);
});
test('rejects explicit public mode without network', async t => {
  const args = await fixture(t);
  await assert.rejects(uploadPrivateVideo({ ...args, mode: 'live', privacyStatus: 'public', fetchImpl: async () => { assert.fail('must not call'); } }), /private/);
});
test('rejects insecure and credential-bearing session URLs', async t => {
  for (const location of ['http://www.googleapis.com/upload/youtube/v3/videos?upload_id=x', 'https://user@www.googleapis.com/upload/youtube/v3/videos?upload_id=x', 'https://www.googleapis.com/other?upload_id=x']) {
    const args = await fixture(t);
    let calls = 0;
    await assert.rejects(uploadPrivateVideo({ ...args, mode: 'live', fetchImpl: async () => { calls++; return reply(200, null, { location }); } }), /session/);
    assert.equal(calls, 1);
  }
});
test('CLI sanitizes malformed private token state', async t => {
  const args = await fixture(t);
  const { mkdir } = await import('node:fs/promises');
  const { execFile } = await import('node:child_process');
  const { promisify } = await import('node:util');
  await mkdir(join(args.stateDir, 'live'), { recursive: true });
  await writeFile(join(args.stateDir, 'live', 'oauth-tokens.json'), 'PRIVATE_TOKEN_SECRET_not_json');
  await assert.rejects(promisify(execFile)(process.execPath, [new URL('../lib/youtube.mjs', import.meta.url).pathname, 'oauth-refresh', '--state-dir', args.stateDir, '--approve-live'], { env: { ...process.env, YOUTUBE_LIVE_UPLOAD_APPROVED: 'yes' } }), error => {
    assert.ok(!error.stderr.includes('PRIVATE_TOKEN_SECRET'));
    assert.match(error.stderr, /local state/);
    return true;
  });
});
test('analytics OAuth scopes are explicit opt-in', () => {
  const args = { clientId: 'client', redirectUri: 'http://localhost/callback' };
  const normal = new URL(createOAuthRequest(args).url).searchParams.get('scope');
  const analytics = new URL(createOAuthRequest({ ...args, includeAnalytics: true }).url).searchParams.get('scope').split(' ');
  assert.ok(!normal.includes('yt-analytics'));
  assert.ok(analytics.includes('https://www.googleapis.com/auth/yt-analytics.readonly'));
  assert.ok(analytics.includes('https://www.googleapis.com/auth/youtube.readonly'));
});
test('upload validates tags and includes them in snippet', async t => {
  const args = await fixture(t);
  for (const tags of ['invalid', [''], ['a', 1], ['x'.repeat(501)]]) await assert.rejects(uploadPrivateVideo({ ...args, mode: 'mock', tags }), /tags/i);
  const result = await uploadPrivateVideo({ ...args, mode: 'live', tags: ['IT', '基本情報'], fetchImpl: async (_url, o) => {
    if (o.method === 'POST') { assert.deepEqual(JSON.parse(o.body).snippet.tags, ['IT', '基本情報']); return reply(200, null, { location: session }); }
    return reply(201, { id: 'tagged' });
  } });
  assert.equal(result.videoId, 'tagged');
});

test('live requires a passing quality report for exact media bytes before network or state', async t => {
  const scenarios = [
    undefined,
    { automatedChecks: 'failed', mediaSha256: 'matching' },
    { automatedChecks: 'passed', mediaSha256: '0'.repeat(64) },
    { automatedChecks: 'passed' },
    null,
    'malformed',
  ];
  for (const report of scenarios) {
    const args = await fixture(t);
    if (report !== undefined) {
      const actual = report && typeof report === 'object' && report.mediaSha256 === 'matching' ? { ...report, mediaSha256: createHash('sha256').update(await readFile(args.file)).digest('hex') } : report;
      await writeFile(args.qualityFile, report === 'malformed' ? 'PRIVATE_BAD_JSON' : JSON.stringify(actual));
    }
    let requests = 0;
    await assert.rejects(uploadPrivateVideo({ ...args, qualityFile: report === undefined ? undefined : args.qualityFile, mode: 'live', fetchImpl: async () => { requests++; return reply(500); } }), /quality/i);
    assert.equal(requests, 0);
    await assert.rejects(stat(args.stateDir), { code: 'ENOENT' });
  }
});
test('changing media after verification invalidates quality report', async t => {
  const args = await fixture(t);
  await writeFile(args.file, 'changed-video');
  await assert.rejects(uploadPrivateVideo({ ...args, mode: 'live', fetchImpl: async () => { assert.fail('network forbidden'); } }), /quality/i);
  await assert.rejects(stat(args.stateDir), { code: 'ENOENT' });
});
test('mock does not require quality report', async t => {
  const args = await fixture(t);
  const result = await uploadPrivateVideo({ ...args, qualityFile: undefined, mode: 'mock' });
  assert.equal(result.mode, 'mock');
});
