import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import { normalizeJobicy, deduplicateJobs } from './jobs.mjs';
import { isJobActive } from '../assets/jobs-domain.mjs';
import { root } from './generate-data.mjs';

export async function fetchJson(url, fetcher = fetch) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const response = await fetcher(url, { headers: { Accept: 'application/json', 'User-Agent': 'RemoteAtlas/2.0 (+https://github.com/user12061999/awesome-remote-job)' }, signal: AbortSignal.timeout(25000) });
    if (response.status === 429 && attempt < 2) {
      const seconds = Math.min(30, Math.max(1, Number(response.headers.get('Retry-After')) || 2));
      await response.text();
      await delay(seconds * 1000);
      continue;
    }
    if (!response.ok) throw new Error(`Jobicy HTTP ${response.status}`);
    const data = await response.json();
    if (data.success === false || !Array.isArray(data.jobs)) throw new Error('Jobicy returned an invalid payload');
    return data;
  }
}

export async function syncJobs({ fetcher = fetch, directory = root, now = new Date() } = {}) {
  const file = resolve(directory, 'data/jobs.json');
  let previous = { jobs: [], syncedAt: null };
  try { previous = JSON.parse(await readFile(file, 'utf8')); } catch { /* First synchronization. */ }
  const checkedAt = now.toISOString();
  let limited = false;
  const incoming = [];
  try {
    // Prioritize Asia and global listings, then add the wider market. All eligibility
    // decisions use each record's location, never membership in an API geo query.
    for (const [geo, maxPages] of [['anywhere,apac,vietnam', 4], ['', 8]]) {
      const params = new URLSearchParams({ count: '100' });
      if (geo) params.set('geo', geo);
      let cursor = null;
      for (let page = 0; page < maxPages; page++) {
        if (cursor) params.set('cursor', cursor);
        const data = await fetchJson(`https://jobicy.com/api/jobs?${params}`, fetcher);
        incoming.push(...data.jobs.map((job) => normalizeJobicy(job, checkedAt)).filter(Boolean));
        cursor = data.nextCursor;
        if (!cursor) break;
        if (page === maxPages - 1) limited = true;
        await delay(150);
      }
    }
    const incomingIds = new Set(incoming.map((job) => job.id));
    const missing = (previous.jobs || []).filter((job) => !incomingIds.has(job.id) && (!job.expiresAt || Date.parse(job.expiresAt) > now.getTime()));
    const retained = [];
    for (let offset = 0; offset < missing.length; offset += 100) {
      const batch = missing.slice(offset, offset + 100);
      const statuses = await fetchJson(`https://jobicy.com/api/jobs/status?ids=${batch.map((job) => job.sourceId).join(',')}`, fetcher);
      const byId = new Map(statuses.jobs.map((job) => [String(job.id), job.status]));
      retained.push(...batch.map((job) => ({ ...job, status: byId.get(job.sourceId) || 'unknown', checkedAt })));
      await delay(150);
    }
    const jobs = deduplicateJobs([...incoming, ...retained]).filter((job) => !job.expiresAt || Date.parse(job.expiresAt) > now.getTime());
    const snapshot = { version: 1, syncedAt: checkedAt, attemptedAt: checkedAt, source: 'Jobicy', sourceUrl: 'https://jobicy.com', limited, error: null, jobs };
    await mkdir(resolve(directory, 'data'), { recursive: true });
    await writeFile(file, `${JSON.stringify(snapshot)}\n`);
    const active = jobs.filter((job) => isJobActive(job, now.getTime()));
    console.log(`Jobicy: ${active.length} current vacancies, ${active.filter((job) => job.vietnam.status === 'yes').length} explicitly global/Vietnam; synced ${checkedAt}${limited ? ' (bounded feed sample)' : ''}.`);
    return snapshot;
  } catch (error) {
    if (!Array.isArray(previous.jobs) || !previous.jobs.length) throw error;
    const fallback = { ...previous, attemptedAt: checkedAt, error: 'Nguồn đang tạm gián đoạn. Đang hiển thị bản đồng bộ trước.' };
    await writeFile(file, `${JSON.stringify(fallback)}\n`);
    console.warn(`${error.message}. Retaining snapshot from ${previous.syncedAt}; its freshness timestamp was not advanced.`);
    return fallback;
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await syncJobs();
