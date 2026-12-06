import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildTrackingUrl, collectYouTubeMetrics, buildWeeklyReport, writeWeeklyReport } from '../lib/analytics.mjs';
const videoId = 'abcdefghijk';
const dates = { startDate: '2026-11-01', endDate: '2026-11-07' };
const fixture = (value, status = 200) => new Response(JSON.stringify(value), { status });
test('approval and validation stop API reads', async () => {
 let calls = 0; const fetchImpl = async () => { calls++; return fixture({}); };
 await assert.rejects(collectYouTubeMetrics({ videoId, ...dates, fetchImpl }), /approval/);
 for (const input of [{ videoId: 'bad' }, { startDate: '2026-02-30' }, { endDate: '2026-10-01' }]) await assert.rejects(collectYouTubeMetrics({ videoId, ...dates, liveReadApproved: true, accessToken: 'secret', fetchImpl, ...input }), /invalid/);
 assert.equal(calls, 0);
});
test('period metrics and retention are separate from lifetime statistics', async () => {
 const urls = [];
 const fetchImpl = async (url, init) => {
  urls.push(new URL(url)); assert.equal(init.method, 'GET'); assert.equal(init.redirect, 'error'); assert.equal(init.headers.Authorization, 'Bearer secret');
  if (urls.length === 1) return fixture({ items: [{ id: videoId, statistics: { viewCount: '321' } }] });
  if (urls.length === 2) return fixture({ columnHeaders: [{ name: 'views' }, { name: 'engagedViews' }, { name: 'averageViewPercentage' }], rows: [[100, 60, 75]] });
  return fixture({ columnHeaders: [{ name: 'elapsedVideoTimeRatio' }, { name: 'audienceWatchRatio' }, { name: 'relativeRetentionPerformance' }], rows: [[0.5, 0.8, 0.6], [1, 0.4, 0.3]] });
 };
 const result = await collectYouTubeMetrics({ videoId, ...dates, liveReadApproved: true, accessToken: 'secret', fetchImpl });
 assert.equal(result.lifetime.views, 321); assert.equal(result.metrics.views, 100); assert.equal(result.metrics.averageViewDuration, null); assert.equal(result.retention[1].audienceWatchRatio, 0.4);
 assert.equal(urls[1].searchParams.get('ids'), 'channel==MINE'); assert.equal(urls[2].searchParams.get('dimensions'), 'elapsedVideoTimeRatio'); assert.equal(urls[2].searchParams.get('filters'), `video==${videoId}`);
 assert.ok(!JSON.stringify(result).includes('secret'));
});
test('unavailable metrics stay null and failure text stays private', async () => {
 let i = 0; const result = await collectYouTubeMetrics({ videoId, ...dates, liveReadApproved: true, accessToken: 'secret', fetchImpl: async () => { i++; if (i === 1) return fixture({ items: [] }); if (i === 2) return fixture({ error: 'secret' }, 403); throw new Error('secret'); } });
 assert.equal(result.lifetime.views, null); assert.equal(result.metrics.views, null); assert.equal(result.retention, null); assert.equal(result.errors.length, 2); assert.ok(!JSON.stringify(result).includes('secret'));
});
test('tracking uses supported attribution fields', () => {
 const url = new URL(buildTrackingUrl('https://example.com/learn', 'SHORT-001'));
 assert.equal(url.searchParams.get('utm_source'), 'youtube'); assert.equal(url.searchParams.get('utm_medium'), 'shorts'); assert.equal(url.searchParams.get('utm_campaign'), 'yt-short-001'); assert.equal(url.searchParams.has('utm_content'), false);
 assert.throws(() => buildTrackingUrl('javascript:alert(1)', 'ok'), /invalid/); assert.throws(() => buildTrackingUrl('https://example.com', 'bad space'), /invalid/);
});
const row = (id, overrides = {}) => ({ videoId: id, topic: 'network', hook: 'question', format: 'quiz', durationSeconds: 30, ...dates, metrics: { views: 100, engagedViews: 60, averageViewPercentage: 75 }, ...overrides });
const input = { weekStart: dates.startDate, weekEnd: dates.endDate, videos: [row(videoId)] };
test('small samples produce comparisons and hypotheses without conclusions', () => {
 const report = buildWeeklyReport(input);
 assert.equal(report.totals.views, 100); assert.equal(report.attribution.siteVisitors, null); assert.equal(report.comparisons.topic[0].value, 'network'); assert.equal(report.comparisons.length[0].value, '16-30s'); assert.equal(report.conclusion, 'insufficient_data'); assert.equal(report.experiment.status, 'proposed'); assert.equal(report.experiment.variable, 'hook'); assert.equal(report.experiment.nextVariant, 'A'); assert.equal(report.experiment.primaryMetric, 'averageViewPercentage'); assert.ok(report.hypotheses.length > 0);
});
test('mixed periods and duplicate videos rejected', () => {
 assert.throws(() => buildWeeklyReport({ ...input, videos: [row(videoId), row(videoId)] }), /duplicate/);
 assert.throws(() => buildWeeklyReport({ ...input, videos: [row(videoId, { startDate: '2026-10-01' })] }), /period/);
 assert.throws(() => buildWeeklyReport({ ...input, weekEnd: '2026-11-08' }), /seven/);
});
test('missing values excluded and zero denominators guarded', () => {
 const report = buildWeeklyReport({ ...input, videos: [row(videoId, { metrics: { views: 0 } }), row('abcdefghijl', { metrics: {} })], attribution: { siteVisitors: 0, signups: 0 } });
 assert.equal(report.totals.views, 0); assert.equal(report.coverage.views, 1); assert.equal(report.totals.engagedViews, null); assert.equal(report.attribution.signupPerVisitor, null); assert.equal(report.attribution.visitsPerView, null);
});
test('experiment and weekly report history persist idempotently', async () => {
 const dir = await mkdtemp(join(tmpdir(), 'shorts-analytics-'));
 try {
  const first = await writeWeeklyReport({ input, outputDir: dir }); const second = await writeWeeklyReport({ input, outputDir: dir }); assert.equal(first.experiment.id, second.experiment.id);
  const third = await writeWeeklyReport({ input: { weekStart: '2026-11-08', weekEnd: '2026-11-14', videos: [] }, outputDir: dir }); assert.equal(first.experiment.id, third.experiment.id);
  const history = JSON.parse(await readFile(join(dir, 'history.json'), 'utf8')); assert.equal(history.experiments.length, 1); assert.equal(history.reports.length, 2); assert.match(await readFile(join(dir, '2026-11-01.md'), 'utf8'), /insufficient_data/);
 } finally { await rm(dir, { recursive: true, force: true }); }
});
test('experiment allocation stays balanced and recorded variants are immutable', () => {
 const first = buildWeeklyReport(input);
 const assigned = buildWeeklyReport({ ...input, videos: [row(videoId, { experimentId: first.experiment.id, variant: 'A' })] }, { experiments: [first.experiment], reports: [] });
 assert.equal(assigned.experiment.nextVariant, 'B');
 assert.throws(() => buildWeeklyReport({ ...input, videos: [row(videoId, { experimentId: first.experiment.id, variant: 'B' })] }, { experiments: [assigned.experiment], reports: [] }), /immutable/);
});
test('empty responses never fabricate zeros and malformed numeric values remain null', async () => {
 const result = await collectYouTubeMetrics({ videoId, ...dates, liveReadApproved: true, accessToken: 'fixture', fetchImpl: async () => fixture({ columnHeaders: [{ name: 'views' }], rows: [[null]], items: [{ id: videoId, statistics: { viewCount: '' } }] }) });
 assert.equal(result.metrics.views, null); assert.equal(result.lifetime.views, null); assert.equal(result.retention, null);
});
test('descriptive comparisons with sufficient samples still do not declare a winner', () => {
 const videos = Array.from({ length: 28 }, (_, i) => row(`video${String(i).padStart(6, '0')}`, { hook: i < 14 ? 'question' : 'definition' }));
 assert.equal(buildWeeklyReport({ ...input, videos }).conclusion, 'descriptive_only');
});
