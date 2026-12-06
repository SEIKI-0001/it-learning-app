import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { chmod, mkdir, open, readFile, rename, rm, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const UPLOAD_URL = 'https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status';
export const DEFAULT_STATE_DIR = join(homedir(), '.local', 'state', 'it-learning-shorts', 'youtube');

function requireLive({ approveLive, env = process.env }) {
  if (approveLive !== true || env.YOUTUBE_LIVE_UPLOAD_APPROVED !== 'yes') {
    throw new Error('Live approval requires approveLive=true and YOUTUBE_LIVE_UPLOAD_APPROVED=yes.');
  }
}
function required(value, label) {
  if (typeof value !== 'string' || !value.trim()) throw new Error(`${label} is required.`);
  return value;
}

/** Returns secrets for the caller to persist privately; never writes or opens a browser. */
export function createOAuthRequest({ clientId, redirectUri, includeAnalytics = false }) {
  required(clientId, 'clientId'); required(redirectUri, 'redirectUri');
  const redirect = new URL(redirectUri);
  if (redirect.protocol !== 'https:' && !(redirect.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(redirect.hostname))) throw new Error('OAuth redirect must use HTTPS or loopback HTTP.');
  const state = randomBytes(32).toString('base64url');
  const codeVerifier = randomBytes(48).toString('base64url');
  const scopes = ['https://www.googleapis.com/auth/youtube.upload'];
  if (includeAnalytics === true) scopes.push('https://www.googleapis.com/auth/yt-analytics.readonly', 'https://www.googleapis.com/auth/youtube.readonly');
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  url.search = new URLSearchParams({ client_id: clientId, redirect_uri: redirectUri, response_type: 'code', scope: scopes.join(' '), access_type: 'offline', prompt: 'consent', state, code_challenge_method: 'S256', code_challenge: createHash('sha256').update(codeVerifier).digest('base64url') }).toString();
  return { url: url.href, state, codeVerifier, redirectUri, createdAt: new Date().toISOString() };
}

// Bound both connection and response-body reads. Never include upstream text or URLs in errors.
async function request(url, options, { fetchImpl = globalThis.fetch, timeoutMs = 30_000 }) {
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0 || timeoutMs > 300_000) throw new Error('Invalid request timeout.');
  const controller = new AbortController();
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => { controller.abort(); reject(new Error('YouTube request timeout.')); }, timeoutMs);
  });
  try {
    return await Promise.race([timeout, (async () => {
      try {
        const response = await fetchImpl(url, { ...options, redirect: 'error', signal: controller.signal });
        const text = await response.text();
        let data = null;
        if (text.length <= 1_048_576) { try { data = JSON.parse(text); } catch { /* Non-JSON HTTP errors stay sanitized. */ } }
        return { status: response.status, headers: response.headers, data };
      } catch { throw new Error('YouTube network request failed; retry to probe saved upload status.'); }
    })()]);
  } finally { clearTimeout(timer); }
}
async function tokenRequest(fields, options) {
  requireLive(options);
  required(fields.client_id, 'clientId');
  const response = await request(TOKEN_URL, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(Object.fromEntries(Object.entries(fields).filter(([, v]) => v !== undefined))).toString() }, options);
  if (response.status !== 200 || typeof response.data?.access_token !== 'string') throw new Error(`OAuth token request failed (HTTP ${response.status}).`);
  // Do not propagate arbitrary provider fields into private token storage.
  return { access_token: response.data.access_token, ...(typeof response.data.refresh_token === 'string' ? { refresh_token: response.data.refresh_token } : {}), ...(Number.isFinite(response.data.expires_in) ? { expires_at: Date.now() + response.data.expires_in * 1000 } : {}) };
}
export async function exchangeAuthorizationCode(options) {
  const { expectedState, receivedState, clientId, clientSecret, redirectUri, code, codeVerifier } = options;
  const a = Buffer.from(required(expectedState, 'OAuth state')); const b = Buffer.from(required(receivedState, 'OAuth state'));
  if (a.length !== b.length || !timingSafeEqual(a, b)) throw new Error('OAuth state mismatch.');
  return tokenRequest({ grant_type: 'authorization_code', client_id: clientId, client_secret: clientSecret, redirect_uri: required(redirectUri, 'redirectUri'), code: required(code, 'code'), code_verifier: required(codeVerifier, 'codeVerifier') }, options);
}
export async function refreshAccessToken(options) {
  requireLive(options);
  return tokenRequest({ grant_type: 'refresh_token', client_id: options.clientId, client_secret: options.clientSecret, refresh_token: required(options.refreshToken, 'refreshToken') }, options);
}

async function privateDirectory(dir) { await mkdir(dir, { recursive: true, mode: 0o700 }); await chmod(dir, 0o700); }
async function atomicJson(file, data) {
  await privateDirectory(dirname(file));
  const temporary = `${file}.${randomBytes(8).toString('hex')}.tmp`;
  let handle;
  try {
    handle = await open(temporary, 'wx', 0o600);
    await handle.writeFile(`${JSON.stringify(data, null, 2)}\n`);
    await handle.sync(); await handle.close(); handle = null;
    await rename(temporary, file);
    await chmod(file, 0o600);
    const directory = await open(dirname(file), 'r');
    try { await directory.sync(); } finally { await directory.close(); }
  } finally { if (handle) await handle.close(); await rm(temporary, { force: true }); }
}
function trustedSession(value) {
  let url;
  try { url = new URL(value); } catch { throw new Error('Invalid upload session URL; reconcile before retrying.'); }
  if (url.protocol !== 'https:' || url.hostname !== 'www.googleapis.com' || url.port || url.username || url.password || url.hash || url.pathname !== '/upload/youtube/v3/videos' || !url.searchParams.get('upload_id')) throw new Error('Untrusted upload session URL; reconcile before retrying.');
  return url.href;
}
function result(entry, mode, duplicate = false) { return { mode, contentSha256: entry.contentSha256, videoId: entry.videoId, privacyStatus: 'private', duplicate }; }

/** All real requests are gated. A completed hash cannot be uploaded again through this API. */
export async function uploadPrivateVideo(options) {
  const { file, title, description = '', tags = [], mode = 'mock', accessToken, stateDir = DEFAULT_STATE_DIR } = options;
  if (!['mock', 'live'].includes(mode)) throw new Error('mode must be mock or live.');
  if (options.privacyStatus && options.privacyStatus !== 'private') throw new Error('Only private uploads are supported.');
  required(title, 'title');
  if (!Array.isArray(tags) || tags.some(tag => typeof tag !== 'string' || !tag.trim() || /[<>]/.test(tag)) || tags.reduce((total, tag) => total + tag.length + (/\s/.test(tag) ? 2 : 0), Math.max(0, tags.length - 1)) > 500) throw new Error('Invalid tags: nonempty strings, maximum 500 characters including separators and quoted spaces.');
  if (title.length > 100 || typeof description !== 'string' || Buffer.byteLength(description) > 5000) throw new Error('Invalid YouTube title or description length.');
  if (mode === 'live') { requireLive(options); required(accessToken, 'access token'); }
  const info = await stat(required(file, 'file'));
  if (!info.isFile() || info.size === 0 || info.size > 256 * 1024 * 1024) throw new Error('Video must be a nonempty file at most 256 MiB.');
  // One immutable byte snapshot prevents file mutation between hashing and transfer.
  const bytes = await readFile(file);
  if (bytes.length === 0 || bytes.length > 256 * 1024 * 1024) throw new Error('Invalid video size.');
  const hash = createHash('sha256').update(bytes).digest('hex');
  if (mode === 'live') {
    required(options.qualityFile, 'qualityFile');
    let quality;
    try { quality = JSON.parse(await readFile(options.qualityFile, 'utf8')); }
    catch { throw new Error('Media quality report is missing or unreadable; verify the video again.'); }
    if (quality?.automatedChecks !== 'passed' || quality.mediaSha256 !== hash) {
      throw new Error('Media quality report failed or does not match video bytes; verify the video again.');
    }
  }
  const directory = join(stateDir, mode);
  await privateDirectory(directory);
  const lockFile = join(directory, 'upload.lock');
  let lock;
  try { lock = await open(lockFile, 'wx', 0o600); }
  catch (error) { if (error.code === 'EEXIST') throw new Error('Upload lock exists; verify no uploader is running before manual recovery.'); throw error; }
  try {
    await lock.writeFile(JSON.stringify({ pid: process.pid, createdAt: new Date().toISOString() })); await lock.sync();
    const historyFile = join(directory, 'history.json');
    let history;
    try { history = JSON.parse(await readFile(historyFile, 'utf8')); }
    catch (error) { if (error.code === 'ENOENT') history = { version: 1, entries: {} }; else throw new Error('Upload history is unreadable; reconcile before retrying.'); }
    if (history.version !== 1 || !history.entries || Array.isArray(history.entries)) throw new Error('Invalid upload history; reconcile before retrying.');
    let entry = history.entries[hash];
    if (entry?.status === 'completed') {
      if (typeof entry.videoId !== 'string' || !entry.videoId) throw new Error('Invalid completed history; reconcile before retrying.');
      return result(entry, mode, true);
    }
    const save = () => atomicJson(historyFile, history);
    const complete = async videoId => {
      entry.status = 'completed'; entry.videoId = videoId; entry.completedAt = new Date().toISOString();
      delete entry.sessionUrl;
      await save(); return result(entry, mode);
    };
    if (mode === 'mock') {
      entry = history.entries[hash] = { contentSha256: hash, size: bytes.length, createdAt: new Date().toISOString() };
      return await complete(`mock-${hash.slice(0, 16)}`);
    }
    const headers = { Authorization: `Bearer ${accessToken}` };
    let offset = 0;
    let sessionUrl;
    const inspect = async response => {
      if ([200, 201].includes(response.status)) {
        if (typeof response.data?.id !== 'string' || !/^[A-Za-z0-9_-]+$/.test(response.data.id)) throw new Error('Upload completion is ambiguous; retry status probe, then reconcile in YouTube Studio.');
        return complete(response.data.id);
      }
      if ([404, 410].includes(response.status)) throw new Error('Upload session expired or missing; reconcile in YouTube Studio. Automatic reupload is disabled.');
      if (response.status !== 308) throw new Error(`Upload request failed (HTTP ${response.status}); retry to probe saved status.`);
      const range = response.headers.get('range');
      if (range === null) offset = 0;
      else {
        const match = /^bytes=0-(\d+)$/.exec(range);
        if (!match) throw new Error('Invalid upload range; reconcile before retrying.');
        offset = Number(match[1]) + 1;
      }
      if (!Number.isSafeInteger(offset) || offset < 0 || offset >= bytes.length) throw new Error('Upload completion is ambiguous; reconcile before retrying.');
      return null;
    };
    if (entry) {
      if (!entry.sessionUrl) throw new Error('Session initiation is ambiguous; reconcile in YouTube Studio before retrying.');
      sessionUrl = trustedSession(entry.sessionUrl);
      const completed = await inspect(await request(sessionUrl, { method: 'PUT', headers: { ...headers, 'Content-Length': '0', 'Content-Range': `bytes */${bytes.length}` } }, options));
      if (completed) return completed;
    } else {
      // Persist intent before the external side effect. An interrupted initiation is never blindly retried.
      entry = history.entries[hash] = { contentSha256: hash, size: bytes.length, status: 'initiating', createdAt: new Date().toISOString() };
      await save();
      const response = await request(UPLOAD_URL, { method: 'POST', headers: { ...headers, 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Length': String(bytes.length), 'X-Upload-Content-Type': 'video/mp4' }, body: JSON.stringify({ snippet: { title, description, ...(tags.length ? { tags } : {}), categoryId: '27' }, status: { privacyStatus: 'private', selfDeclaredMadeForKids: false } }) }, options);
      if (![200, 201].includes(response.status)) throw new Error(`Session initiation failed (HTTP ${response.status}); reconcile before retrying.`);
      sessionUrl = trustedSession(response.headers.get('location'));
      entry.status = 'uploading'; entry.sessionUrl = sessionUrl;
      await save();
    }
    // One bounded transfer per invocation; partial/failed transfers are probed on the next invocation.
    const completed = await inspect(await request(sessionUrl, { method: 'PUT', headers: { ...headers, 'Content-Type': 'video/mp4', 'Content-Length': String(bytes.length - offset), 'Content-Range': `bytes ${offset}-${bytes.length - 1}/${bytes.length}` }, body: bytes.subarray(offset) }, options));
    if (!completed) throw new Error('Upload remains incomplete; retry to probe saved status.');
    return completed;
  } finally { await lock.close(); await rm(lockFile, { force: true }); }
}

export async function runYouTubeCli(argv = process.argv.slice(2), env = process.env) {
  const { values, positionals } = parseArgs({ args: argv, allowPositionals: true, options: { file: { type: 'string' }, 'quality-file': { type: 'string' }, title: { type: 'string' }, description: { type: 'string' }, tags: { type: 'string' }, 'include-analytics': { type: 'boolean', default: false }, mode: { type: 'string', default: 'mock' }, 'state-dir': { type: 'string', default: DEFAULT_STATE_DIR }, 'approve-live': { type: 'boolean', default: false } } });
  const command = positionals[0];
  const options = { env, approveLive: values['approve-live'], clientId: env.YOUTUBE_CLIENT_ID, clientSecret: env.YOUTUBE_CLIENT_SECRET };
  const tokenFile = join(values['state-dir'], 'live', 'oauth-tokens.json');
  const oauthFile = join(values['state-dir'], 'live', 'oauth-pending.json');
  if (command === 'oauth-start') {
    const oauth = createOAuthRequest({ clientId: options.clientId, redirectUri: env.YOUTUBE_REDIRECT_URI, includeAnalytics: values['include-analytics'] });
    await atomicJson(oauthFile, oauth);
    return { authorizationUrl: oauth.url };
  }
  if (command === 'oauth-exchange') {
    const pending = JSON.parse(await readFile(oauthFile, 'utf8'));
    if (!Number.isFinite(Date.parse(pending.createdAt)) || Date.now() - Date.parse(pending.createdAt) > 10 * 60_000) throw new Error('OAuth state expired; start again.');
    const tokens = await exchangeAuthorizationCode({ ...options, ...pending, expectedState: pending.state, receivedState: env.YOUTUBE_OAUTH_STATE, code: env.YOUTUBE_OAUTH_CODE });
    await atomicJson(tokenFile, tokens); await rm(oauthFile);
    return { saved: true };
  }
  if (command === 'oauth-refresh') {
    const tokens = JSON.parse(await readFile(tokenFile, 'utf8'));
    const refreshed = await refreshAccessToken({ ...options, refreshToken: tokens.refresh_token });
    await atomicJson(tokenFile, { ...tokens, ...refreshed }); return { saved: true };
  }
  if (command === 'upload') {
    let accessToken = env.YOUTUBE_ACCESS_TOKEN;
    if (values.mode === 'live') {
      requireLive(options);
      if (!accessToken) {
        const tokens = JSON.parse(await readFile(tokenFile, 'utf8'));
        if (!tokens.expires_at || tokens.expires_at <= Date.now() + 60_000) throw new Error('Saved access token expired; run oauth-refresh.');
        accessToken = tokens.access_token;
      }
    }
    return uploadPrivateVideo({ ...options, file: values.file, qualityFile: values['quality-file'], title: values.title, description: values.description, tags: values.tags === undefined ? [] : values.tags.split(',').map(tag => tag.trim()), mode: values.mode, stateDir: values['state-dir'], accessToken });
  }
  throw new Error('Use oauth-start, oauth-exchange, oauth-refresh, or upload --file VIDEO --title TITLE [--mode mock|live] [--approve-live].');
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  runYouTubeCli().then(value => console.log(JSON.stringify(value, null, 2))).catch(error => {
    // Filesystem errors may contain private paths. HTTP errors above are already sanitized.
    console.error(error.code || error instanceof SyntaxError ? 'YouTube local state/file operation failed. Check files and permissions.' : error.message);
    process.exitCode = 1;
  });
}
