#!/usr/bin/env node
const fs = require('fs');
const os = require('os');
const path = require('path');
const zlib = require('zlib');

const STATS_PATH = path.join(os.homedir(), '.claude', 'stats-cache.json');

if (!fs.existsSync(STATS_PATH)) {
  console.error(`No stats cache at ${STATS_PATH}. Run Claude Code at least once.`);
  process.exit(1);
}

const stats = JSON.parse(fs.readFileSync(STATS_PATH, 'utf8'));

const PRICING = {
  opus:   { in: 15,  out: 75, cw: 18.75, cr: 1.50 },
  sonnet: { in: 3,   out: 15, cw: 3.75,  cr: 0.30 },
  haiku:  { in: 1,   out: 5,  cw: 1.25,  cr: 0.10 },
};

function tierFor(model) {
  const m = model.toLowerCase();
  if (m.includes('opus')) return PRICING.opus;
  if (m.includes('haiku')) return PRICING.haiku;
  return PRICING.sonnet;
}

function prettyModel(model) {
  const m = model.toLowerCase();
  if (m.includes('opus-4-8')) return 'OPUS 4.8';
  if (m.includes('opus-4-7')) return 'OPUS 4.7';
  if (m.includes('opus-4-6')) return 'OPUS 4.6';
  if (m.includes('sonnet-4-6')) return 'SONNET 4.6';
  if (m.includes('sonnet-4-5')) return 'SONNET 4.5';
  if (m.includes('haiku-4-5')) return 'HAIKU 4.5';
  if (m.includes('fable')) return 'FABLE 5';
  return model.toUpperCase().replace(/CLAUDE-/, '');
}

const items = [];
let grandTotal = 0;
let totalTokens = 0;

for (const [model, u] of Object.entries(stats.modelUsage || {})) {
  const t = tierFor(model);
  const cost =
    (u.inputTokens || 0) / 1e6 * t.in +
    (u.outputTokens || 0) / 1e6 * t.out +
    (u.cacheCreationInputTokens || 0) / 1e6 * t.cw +
    (u.cacheReadInputTokens || 0) / 1e6 * t.cr;
  const tokens =
    (u.inputTokens || 0) +
    (u.outputTokens || 0) +
    (u.cacheCreationInputTokens || 0) +
    (u.cacheReadInputTokens || 0);
  if (tokens === 0) continue;
  items.push({
    m: prettyModel(model),
    i: u.inputTokens || 0,
    o: u.outputTokens || 0,
    cw: u.cacheCreationInputTokens || 0,
    cr: u.cacheReadInputTokens || 0,
    ws: u.webSearchRequests || 0,
    c: +cost.toFixed(2),
  });
  grandTotal += cost;
  totalTokens += tokens;
}

items.sort((a, b) => b.c - a.c);

const hourCounts = stats.hourCounts || {};
let peakHour = null, peakCount = 0;
for (const [h, c] of Object.entries(hourCounts)) {
  if (c > peakCount) { peakCount = c; peakHour = +h; }
}

let busiestDay = null, busiestMsgs = 0;
for (const d of stats.dailyActivity || []) {
  if (d.messageCount > busiestMsgs) { busiestMsgs = d.messageCount; busiestDay = d.date; }
}

const payload = {
  v: 1,
  d: stats.lastComputedDate,
  first: stats.firstSessionDate,
  msgs: stats.totalMessages || 0,
  sess: stats.totalSessions || 0,
  items,
  total: +grandTotal.toFixed(2),
  tokens: totalTokens,
  longest: stats.longestSession ? {
    ms: stats.longestSession.duration,
    msgs: stats.longestSession.messageCount,
    at: stats.longestSession.timestamp,
  } : null,
  peakHour,
  busiestDay,
  busiestMsgs,
  savedMs: stats.totalSpeculationTimeSavedMs || 0,
  days: (stats.dailyActivity || []).length,
};

const json = JSON.stringify(payload);
const gz = zlib.gzipSync(json, { level: 9 });
const token = gz.toString('base64')
  .replace(/\+/g, '-')
  .replace(/\//g, '_')
  .replace(/=+$/, '');

const arg = process.argv[2] || '';
if (arg === '--json') {
  console.log(json);
} else if (arg.startsWith('--url=')) {
  const base = arg.slice(6);
  console.log(`${base}#${token}`);
} else {
  console.log('');
  console.log('  Your Claude Code receipt token:');
  console.log('');
  console.log('  ' + token);
  console.log('');
  console.log(`  (${token.length} chars — paste into the receipt site)`);
  console.log('');
}
