import { mkdir, readFile, writeFile, rename, open, unlink } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

const METRICS = ['views', 'engagedViews', 'estimatedMinutesWatched', 'averageViewDuration', 'averageViewPercentage'];
const RETENTION = ['elapsedVideoTimeRatio', 'audienceWatchRatio', 'relativeRetentionPerformance'];
const numeric = value => (typeof value === 'number' || (typeof value === 'string' && /^\d+(\.\d+)?$/.test(value))) && Number.isFinite(Number(value)) && Number(value) >= 0 ? Number(value) : null;
const blank = keys => Object.fromEntries(keys.map(key => [key, null]));
function date(value) {
 if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(Date.parse(value)) || new Date(value).toISOString().slice(0, 10) !== value) throw new Error('invalid_date');
 return value;
}
function period(start, end) { date(start); date(end); if (start > end) throw new Error('invalid_period'); }
function video(value) { if (typeof value !== 'string' || !/^[A-Za-z0-9_-]{11}$/.test(value)) throw new Error('invalid_video_id'); }
function rows(payload, keys) {
 if (!Array.isArray(payload?.columnHeaders) || !Array.isArray(payload?.rows)) return [];
 return payload.rows.filter(Array.isArray).map(row => Object.fromEntries(keys.map(key => [key, numeric(row[payload.columnHeaders.findIndex(header => header.name === key)])])));
}

/** Explicitly approved, read-only calls. Tokens and provider error bodies never enter results. */
export async function collectYouTubeMetrics({ videoId, startDate, endDate, accessToken, liveReadApproved = false, fetchImpl = globalThis.fetch }) {
 if (liveReadApproved !== true) throw new Error('live_read_approval_required');
 video(videoId); period(startDate, endDate);
 if (typeof accessToken !== 'string' || !accessToken.trim() || /[\r\n]/.test(accessToken)) throw new Error('invalid_access_token');
 const errors = [];
 async function get(endpoint, params, source) {
  const url = new URL(endpoint); url.search = new URLSearchParams(params).toString();
  try {
   const response = await fetchImpl(url, { method: 'GET', redirect: 'error', headers: { Authorization: `Bearer ${accessToken}` }, signal: AbortSignal.timeout(30000) });
   if (!response.ok) { errors.push({ source, reason: 'http_error', status: response.status }); return null; }
   return await response.json();
  } catch { errors.push({ source, reason: 'request_failed' }); return null; }
 }
 const data = await get('https://www.googleapis.com/youtube/v3/videos', { part: 'statistics', id: videoId }, 'data');
 const base = { ids: 'channel==MINE', startDate, endDate, filters: `video==${videoId}` };
 const analytics = await get('https://youtubeanalytics.googleapis.com/v2/reports', { ...base, metrics: METRICS.join(',') }, 'analytics');
 const retention = await get('https://youtubeanalytics.googleapis.com/v2/reports', { ...base, dimensions: 'elapsedVideoTimeRatio', metrics: RETENTION.slice(1).join(',') }, 'retention');
 const statistics = data?.items?.find(item => item.id === videoId)?.statistics;
 const points = rows(retention, RETENTION).filter(point => point.elapsedVideoTimeRatio !== null && point.elapsedVideoTimeRatio <= 1);
 return { videoId, startDate, endDate, measuredAt: new Date().toISOString(), lifetime: { views: numeric(statistics?.viewCount), likes: numeric(statistics?.likeCount), comments: numeric(statistics?.commentCount) }, metrics: rows(analytics, METRICS)[0] ?? blank(METRICS), retention: points.length ? points : null, errors };
}

export function buildTrackingUrl(baseUrl, contentId) {
 const url = new URL(baseUrl);
 if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || !/^[A-Za-z0-9._-]{1,61}$/.test(contentId)) throw new Error('invalid_tracking_url');
 url.searchParams.set('utm_source', 'youtube'); url.searchParams.set('utm_medium', 'shorts'); url.searchParams.set('utm_campaign', `yt-${contentId.toLowerCase()}`);
 url.searchParams.delete('utm_content');
 return url.toString();
}
const average = values => values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
const sum = values => values.length ? values.reduce((a, b) => a + b, 0) : null;
const valid = (items, metric) => items.map(item => numeric(item.metrics?.[metric])).filter(value => value !== null);
function lengthBucket(seconds) { const n = numeric(seconds); return n === null ? 'unknown' : n <= 15 ? '0-15s' : n <= 30 ? '16-30s' : n <= 45 ? '31-45s' : n <= 60 ? '46-60s' : '61s+'; }
function groups(videos, dimension) {
 const groups = new Map();
 for (const item of videos) {
  const value = dimension === 'length' ? lengthBucket(item.durationSeconds) : typeof item[dimension] === 'string' ? item[dimension].slice(0, 100) : 'unknown';
  groups.set(value, [...(groups.get(value) ?? []), item]);
 }
 return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([value, items]) => ({ value, videos: items.length, validRetentionVideos: valid(items, 'averageViewPercentage').length, views: sum(valid(items, 'views')), meanViewsPerVideo: average(valid(items, 'views')), meanAverageViewPercentage: average(valid(items, 'averageViewPercentage')) }));
}

/** Calendar-week descriptive analysis. Thresholds are operational gates, not statistical significance. */
export function buildWeeklyReport(input, history = { experiments: [], reports: [] }) {
 const { weekStart, weekEnd, videos } = input;
 period(weekStart, weekEnd);
 if ((Date.parse(weekEnd) - Date.parse(weekStart)) / 86400000 !== 6) throw new Error('report_requires_seven_days');
 if (!Array.isArray(videos)) throw new Error('invalid_videos');
 const seen = new Set();
 for (const item of videos) {
  video(item.videoId); if (seen.has(item.videoId)) throw new Error('duplicate_video'); seen.add(item.videoId);
  if (item.startDate !== weekStart || item.endDate !== weekEnd) throw new Error('mixed_period');
 }
 if (!Array.isArray(history.experiments) || !Array.isArray(history.reports)) throw new Error('invalid_history');
 const edition=input.edition??'classic';
 if(!['classic','story'].includes(edition))throw Error('unsupported_edition');
 const existing = history.experiments.find(item => (item.edition??'classic')===edition&&['proposed', 'running'].includes(item.status));
 const experiment = existing ? structuredClone(existing) : {
  edition, id: `${edition==='story'?'story-':''}hook-${weekStart}`, status: 'proposed', variable: 'hook', hypothesis: edition==='story'?'A direct scenario may retain attention better than an imagine-first preamble.':'A question-first opening may improve average view percentage versus a definition-first opening.',
  variants: edition==='story'?{A:'scenario-first',B:'imagine-first'}:{ A: 'definition-first', B: 'question-first' }, primaryMetric: 'averageViewPercentage', minValidVideosPerArm: 14, plannedDays: 28,
  controls: ['topic', 'format', 'durationSeconds', 'postingTime', 'cta'], observationWindow: 'first 72 hours; collect separately from weekly aggregates', assignments: [], nextVariant: 'A', policyVersion: 1,
 };
 const assignments = new Map((experiment.assignments ?? []).map(item => [item.videoId, item]));
 for (const item of videos) if (item.experimentId === experiment.id && ['A', 'B'].includes(item.variant)) {
  const prior = assignments.get(item.videoId);
  if (prior && prior.variant !== item.variant) throw new Error('immutable_variant_conflict');
  assignments.set(item.videoId, { videoId: item.videoId, variant: item.variant });
 }
 experiment.assignments = [...assignments.values()];
 const counts = { A: experiment.assignments.filter(item => item.variant === 'A').length, B: experiment.assignments.filter(item => item.variant === 'B').length };
 experiment.nextVariant = counts.A <= counts.B ? 'A' : 'B';
 const comparisons = Object.fromEntries(['topic', 'hook', 'format', 'length'].map(dimension => [dimension, groups(videos, dimension)]));
 const eligibleHooks = comparisons.hook.filter(group => group.validRetentionVideos >= 14);
 const conclusion = eligibleHooks.length < 2 ? 'insufficient_data' : 'descriptive_only';
 const totals = Object.fromEntries(METRICS.slice(0, 3).map(metric => [metric, sum(valid(videos, metric))]));
 const siteVisitors = numeric(input.attribution?.siteVisitors); const signups = numeric(input.attribution?.signups);
 return {
  schemaVersion: 1, weekStart, weekEnd, videos: videos.length, totals, coverage: Object.fromEntries(METRICS.map(metric => [metric, valid(videos, metric).length])), comparisons, conclusion,
  attribution: { source: 'manual_aggregate_import', siteVisitors, signups, signupPerVisitor: siteVisitors > 0 && signups !== null ? signups / siteVisitors : null, visitsPerView: totals.views > 0 && siteVisitors !== null ? siteVisitors / totals.views : null },
  hypotheses: [experiment.hypothesis], experiment,
  limitations: ['Missing values are not zero.', 'Weekly cohorts have different exposure ages; no causal winner is inferred.', 'Group retention means are unweighted per-video means, not channel average retention.', 'Visits per view is a cross-system reference ratio, not YouTube click-through rate.', 'Evaluate experiments using matched first-72-hour observations and review before adopting a variant.'],
 };
}

async function atomicJson(path, value) {
 const temp = `${path}.${process.pid}.tmp`;
 await writeFile(temp, `${JSON.stringify(value, null, 2)}\n`, { mode: 0o600 }); await rename(temp, path);
}
export async function writeWeeklyReport({ input, outputDir }) {
 const dir = resolve(outputDir); await mkdir(dir, { recursive: true });
 // A crashed process leaves a lock: inspect and remove it manually before retrying.
 const lockPath = join(dir, '.report.lock'); const lock = await open(lockPath, 'wx', 0o600);
 try {
  let history = { schemaVersion: 1, experiments: [], reports: [] };
  try { history = JSON.parse(await readFile(join(dir, 'history.json'), 'utf8')); } catch (error) { if (error.code !== 'ENOENT') throw new Error('invalid_history'); }
  const report = buildWeeklyReport(input, history);
  history.experiments = [...history.experiments.filter(item => item.id !== report.experiment.id), report.experiment];
  history.reports = [...history.reports.filter(item => item.weekStart !== report.weekStart), { weekStart: report.weekStart, weekEnd: report.weekEnd, conclusion: report.conclusion, totals: report.totals }].sort((a, b) => a.weekStart.localeCompare(b.weekStart));
  await atomicJson(join(dir, `${report.weekStart}.json`), report);
  const markdown = `# YouTube Shorts weekly report: ${report.weekStart} – ${report.weekEnd}\n\nStatus: ${report.conclusion}\n\nViews: ${report.totals.views ?? 'unavailable'}; valid videos: ${report.coverage.views}/${report.videos}\n\n## Comparisons\n\n\`\`\`json\n${JSON.stringify(report.comparisons, null, 2)}\n\`\`\`\n\n## Next experiment (proposal only)\n\n${report.experiment.hypothesis}\n\nExperiment: ${report.experiment.id}; next variant: ${report.experiment.nextVariant}\n\n## Attribution\n\nSite visitors: ${report.attribution.siteVisitors ?? 'unavailable'}; signups: ${report.attribution.signups ?? 'unavailable'}\n\n${report.limitations.map(value => `- ${value}`).join('\n')}\n`;
  await writeFile(join(dir, `${report.weekStart}.md`), markdown, { mode: 0o600 });
  await atomicJson(join(dir, 'history.json'), history); return report;
 } finally { await lock.close(); await unlink(lockPath); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
 try {
  const { positionals, values } = parseArgs({ allowPositionals: true, options: { input: { type: 'string' }, output: { type: 'string' } } });
  if (positionals.length !== 1 || positionals[0] !== 'report' || !values.input || !values.output) throw new Error('usage');
  const input = JSON.parse(await readFile(values.input, 'utf8'));
  const report = await writeWeeklyReport({ input, outputDir: values.output });
  console.log(JSON.stringify({ weekStart: report.weekStart, conclusion: report.conclusion, experimentId: report.experiment.id }));
 } catch { console.error('analytics_report_failed: verify input, output directory and history; no network requests performed'); process.exitCode = 1; }
}
