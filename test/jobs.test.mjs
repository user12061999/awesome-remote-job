import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile, mkdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { normalizeJobicy, assessVietnam, stripHtml, extractTimezone, deduplicateJobs } from '../scripts/jobs.mjs';
import { syncJobs } from '../scripts/sync-jobs.mjs';
import { filterJobs, isJobActive, readJobFilters, markSearchSeen, unseenJobs, validateWorkspace, safeWebUrl } from '../assets/jobs-domain.mjs';

const now = new Date('2026-12-11T08:00:00Z');
const raw = { id: 123, url: 'https://jobicy.com/jobs/123-developer', jobTitle: 'Senior React Developer', companyName: 'Example &amp; Co', jobIndustry: ['Software Engineering'], jobTypeSlugs: ['full-time'], jobLevelSlugs: ['senior'], jobGeo: 'Anywhere', jobDescription: '<p>Build React &amp; TypeScript apps. Work UTC+7.</p>', jobExcerpt: 'Build apps.', pubDate: '2026-12-10T08:00:00+00:00', expiryDate: '2026-12-30T23:59:59Z', salaryMin: 70000, salaryMax: 100000, salaryCurrency: 'USD', salaryPeriod: 'yearly' };
const job = normalizeJobicy(raw, now.toISOString());

test('normalizes API fields, salary periods, dates, skills, and attribution', () => {
  assert.equal(job.id, 'jobicy-123');
  assert.equal(job.company, 'Example & Co');
  assert.equal(job.salary.text, '70,000 – 100,000 USD / năm');
  assert.deepEqual(job.skills, ['TypeScript', 'React']);
  assert.equal(job.level, 'senior');
  assert.equal(job.source, 'Jobicy');
  assert.equal(job.vietnam.status, 'yes');
  assert.equal(job.timezone, 'utc7');
  assert.equal(normalizeJobicy({ ...raw, url: 'javascript:alert(1)' }), null);
  assert.equal(normalizeJobicy({ ...raw, url: 'https://other.example/job' }), null);
  assert.equal(normalizeJobicy({ ...raw, jobTitle: '' }), null);
});

test('Vietnam eligibility requires explicit global/Vietnam scope and handles conflicting restrictions', () => {
  assert.equal(assessVietnam('Worldwide').status, 'yes');
  assert.equal(assessVietnam('Vietnam, Thailand').status, 'yes');
  for (const geo of ['APAC', 'Asia', 'Remote', '', 'Asia Pacific']) assert.equal(assessVietnam(geo).status, 'unknown', geo);
  for (const geo of ['USA', 'UK, Germany', 'Singapore', 'Europe']) assert.equal(assessVietnam(geo).status, 'no', geo);
  assert.equal(assessVietnam('Worldwide', 'Candidates must be based in the United States.').status, 'unknown');
  assert.equal(assessVietnam('Anywhere', 'Not available in Vietnam.').status, 'unknown');
  assert.equal(assessVietnam('Anywhere', 'Candidates must be physically located in one of the approved countries below.').status, 'unknown');
  assert.equal(assessVietnam('Anywhere', 'US applicants only.').status, 'unknown');
  assert.equal(assessVietnam('Worldwide', 'Candidates must have authorization to work in the US.').status, 'unknown');
  assert.equal(assessVietnam('Anywhere', 'Location: Open to candidates in select countries. Countries we are considering consist of Canada, the UK and the USA.').status, 'unknown');
  assert.equal(assessVietnam('Anywhere', 'Requirements\n- Based in: Kenya, Tanzania or The Democratic Republic of Congo\n- English proficiency').status, 'unknown');
  assert.equal(assessVietnam('Anywhere', 'Location: This is a home-based role, we are hiring worldwide.').status, 'yes');
  assert.equal(assessVietnam('Anywhere', '- Based in: Worldwide, Remote').status, 'yes');
  assert.equal(assessVietnam('Anywhere except Vietnam').status, 'unknown');
  assert.equal(assessVietnam('USA', 'We have a global team working remotely.').status, 'no');
});

test('HTML descriptions become inert plain text, including entities and scripts', () => {
  assert.equal(stripHtml('<script>alert(1)</script><p>A &amp; B</p><p>Hi &#x1F44B; &#39;x&#39;</p>'), "A & B\nHi 👋 'x'");
  assert.ok(!stripHtml('<style>body{}</style><img src=x onerror=alert(1)>Text').includes('onerror'));
});

test('timezone classification only uses explicit offsets, ranges, or timezone mentions', () => {
  assert.equal(extractTimezone('Working UTC+5 to UTC+9'), 'utc7');
  assert.equal(extractTimezone('Working UTC-5 to UTC+2'), 'specified');
  assert.equal(extractTimezone('Working UTC+7:30 to UTC+9'), 'specified');
  assert.equal(extractTimezone('Working UTC+5:30 to UTC+7:30'), 'utc7');
  assert.equal(extractTimezone('Working UTC+7:30'), 'specified');
  assert.equal(extractTimezone('Working UTC+07:00'), 'utc7');
  assert.equal(extractTimezone('EST business hours'), 'specified');
  assert.equal(extractTimezone('Flexible schedule, worldwide'), 'unknown');
});

test('active results exclude expired, closed, unknown, and unchecked stale listings', () => {
  assert.equal(isJobActive(job, now.getTime()), true);
  assert.equal(isJobActive({ ...job, expiresAt: '2026-12-10T00:00:00Z' }, now.getTime()), false);
  for (const status of ['closed', 'unknown']) assert.equal(isJobActive({ ...job, status }, now.getTime()), false);
  assert.equal(isJobActive({ ...job, checkedAt: '2026-12-08T00:00:00Z' }, now.getTime()), false);
});

test('future-role and talent-network listings do not appear as current vacancies', () => {
  for (const fields of [
    { jobTitle: 'QA Tester (Future Roles)' },
    { jobDescription: '<p>This job post is for future opportunities.</p>' },
    { jobDescription: '<p>Note: This is not an active job opening. Join our global contributor network.</p>' },
  ]) {
    const future = normalizeJobicy({ ...raw, ...fields }, now.toISOString());
    assert.equal(future.kind, 'talent-pool');
    assert.equal(isJobActive(future, now.getTime()), false);
    assert.equal(filterJobs([future], {}, now.getTime()).length, 0);
  }
  assert.equal(job.kind, 'opening');
  assert.equal(normalizeJobicy({ ...raw, jobTitle: 'Talent Acquisition Manager', jobDescription: 'Build our talent network. This is an active opening.' }).kind, 'opening');
});

test('vacancy filters compose skill, eligibility, level, type, timezone, salary, age, and words', () => {
  const state = { ...readJobFilters(), query: 'react example', category: 'engineering', skill: 'React', eligibility: 'yes', level: 'senior', employment: 'full-time', timezone: 'utc7', salary: 'yes', posted: '7' };
  assert.equal(filterJobs([job], state, now.getTime()).length, 1);
  for (const [field, value] of [['skill', 'Python'], ['eligibility', 'unknown'], ['level', 'junior'], ['employment', 'part-time'], ['timezone', 'unknown'], ['query', 'react missing']]) {
    assert.equal(filterJobs([job], { ...state, [field]: value }, now.getTime()).length, 0, field);
  }
  assert.equal(filterJobs([{ ...job, salary: { text: '' } }], state, now.getTime()).length, 0);
});

test('deduplicates repeated pages and same job content without merging different locations', () => {
  const duplicate = { ...job, id: 'jobicy-124', url: 'https://jobicy.com/jobs/124-developer' };
  const differentLocation = { ...duplicate, id: 'jobicy-125', url: 'https://jobicy.com/jobs/125-developer', location: 'USA' };
  assert.equal(deduplicateJobs([job, job, duplicate, differentLocation]).length, 2);
});

test('saved-search new counts use stable unseen IDs and do not count an old seen job again', () => {
  let search = { id: 's1', filters: { query: 'react' }, seenIds: [] };
  assert.equal(unseenJobs([job], search, now.getTime()).length, 1);
  search = markSearchSeen(search, [job], now.getTime());
  assert.equal(unseenJobs([job], search, now.getTime()).length, 0);
  const newJob = { ...job, id: 'jobicy-456' };
  assert.equal(unseenJobs([job, newJob], search, now.getTime()).length, 1);
  assert.equal(unseenJobs([job, { ...newJob, status: 'closed' }], search, now.getTime()).length, 0);
});

test('backup validation preserves application notes and rejects unsafe links and invalid stages', () => {
  const record = { id: 'a1', jobId: job.id, title: job.title, company: job.company, url: job.url, stage: 'applied', notes: 'Call recruiter', appliedAt: '2026-12-11', resumeUrl: 'https://example.com/resume.pdf' };
  const backup = { version: 1, applications: [record], searches: [{ id: 's1', name: 'React', filters: { query: 'react', eligibility: 'yes' }, seenIds: [job.id] }] };
  assert.equal(validateWorkspace(backup).applications[0].notes, 'Call recruiter');
  assert.equal(validateWorkspace(backup).searches[0].filters.eligibility, 'yes');
  assert.throws(() => validateWorkspace({ ...backup, applications: [{ ...record, url: 'javascript:alert(1)' }] }));
  assert.throws(() => validateWorkspace({ ...backup, applications: [{ ...record, stage: 'invalid' }] }));
  assert.throws(() => validateWorkspace({ ...backup, applications: [{ ...record, resumeUrl: 'javascript:alert(1)' }] }));
  assert.throws(() => validateWorkspace({ ...backup, applications: [record, record] }));
  assert.equal(safeWebUrl('https://user:password@example.com/'), '');
});

test('imported search filters cannot introduce unsupported categories or malformed filter objects', () => {
  const search = { id: 's1', name: 'Imported search', filters: { category: 'missing-category', eligibility: 'invalid', query: 'react' }, seenIds: [] };
  const backup = { version: 1, applications: [], searches: [search] };
  const imported = validateWorkspace(backup).searches[0];
  assert.equal(imported.filters.category, '');
  assert.equal(imported.filters.eligibility, '');
  assert.equal(imported.filters.query, 'react');
  assert.equal(validateWorkspace({ ...backup, searches: [{ ...search, filters: { category: 'engineering' } }] }).searches[0].filters.category, 'engineering');
  for (const filters of ['engineering', [], null]) {
    assert.throws(() => validateWorkspace({ ...backup, searches: [{ ...search, filters }] }));
  }
});

test('saved-search sort survives backup validation and reload, with safe defaults for invalid values', () => {
  const search = { id: 's1', name: 'Vietnam jobs', filters: { eligibility: 'yes', sort: 'za' }, seenIds: [] };
  const backup = { version: 1, applications: [], searches: [search] };
  const alphabetical = { ...job, id: 'jobicy-456', title: 'A Developer' };
  for (const sort of ['recommended', 'az', 'za']) {
    const restored = validateWorkspace(JSON.parse(JSON.stringify({ ...backup, searches: [{ ...search, filters: { ...search.filters, sort } }] })));
    assert.equal(restored.searches[0].filters.sort, sort);
    assert.deepEqual(filterJobs([job, alphabetical], restored.searches[0].filters, now.getTime()).map((item) => item.id), filterJobs([job, alphabetical], { ...search.filters, sort }, now.getTime()).map((item) => item.id));
  }
  for (const sort of [undefined, 'invalid', null]) {
    const restored = validateWorkspace({ ...backup, searches: [{ ...search, filters: { ...search.filters, sort } }] });
    assert.equal(restored.searches[0].filters.sort, 'recommended');
  }
});

test('sync follows cursors, checks missing IDs, and does not infer closed from absence', async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'remote-atlas-jobs-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  await mkdir(join(directory, 'data'));
  const old = { ...job, id: 'jobicy-99', sourceId: '99', title: 'An older different vacancy', url: 'https://jobicy.com/jobs/99-old' };
  await writeFile(join(directory, 'data/jobs.json'), JSON.stringify({ jobs: [old] }));
  const calls = [];
  const fetcher = async (url) => {
    calls.push(url);
    const parsed = new URL(url);
    const body = parsed.pathname.endsWith('/status') ? { jobs: [{ id: 99, status: 'unknown' }] }
      : { jobs: [raw], nextCursor: !parsed.searchParams.has('geo') && !parsed.searchParams.has('cursor') ? 'second-page' : null };
    return new Response(JSON.stringify(body), { status: 200 });
  };
  const result = await syncJobs({ directory, fetcher, now });
  assert.ok(calls.some((url) => url.includes('cursor=second-page')));
  assert.equal(result.jobs.find((item) => item.sourceId === '99').status, 'unknown');
  assert.equal(result.syncedAt, now.toISOString());
  assert.equal(result.jobs.filter((item) => item.id === job.id).length, 1);
});

test('failed sync retains the last good snapshot without claiming a fresh sync', async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'remote-atlas-fallback-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  await mkdir(join(directory, 'data'));
  const previous = { version: 1, jobs: [job], syncedAt: '2026-12-10T00:00:00Z' };
  await writeFile(join(directory, 'data/jobs.json'), JSON.stringify(previous));
  const result = await syncJobs({ directory, now, fetcher: async () => new Response('down', { status: 503 }) });
  assert.equal(result.syncedAt, previous.syncedAt);
  assert.equal(result.jobs.length, 1);
  assert.ok(result.error);
  assert.equal(JSON.parse(await readFile(join(directory, 'data/jobs.json'), 'utf8')).attemptedAt, now.toISOString());
});
