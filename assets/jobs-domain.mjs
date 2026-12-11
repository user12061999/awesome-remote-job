import { categories, normalize } from './domain.mjs';

export const employmentLabels = { 'full-time': 'Full-time', 'part-time': 'Part-time', contract: 'Hợp đồng', freelance: 'Freelance', internship: 'Thực tập', unknown: 'Chưa nêu hình thức' };
export const levelLabels = { junior: 'Junior / mới đi làm', mid: 'Middle', senior: 'Senior', lead: 'Lead / quản lý', unknown: 'Chưa nêu cấp bậc' };
export const eligibilityLabels = { yes: 'Chấp nhận từ Việt Nam', no: 'Giới hạn địa điểm khác', unknown: 'Chưa xác định cho Việt Nam' };
export const timezoneLabels = { utc7: 'Có nêu khung giờ chứa UTC+7', specified: 'Có nêu múi giờ khác', unknown: 'Chưa nêu múi giờ' };
export const stages = [
  { id: 'interested', label: 'Quan tâm' }, { id: 'applied', label: 'Đã ứng tuyển' },
  { id: 'interview', label: 'Phỏng vấn' }, { id: 'offer', label: 'Offer' }, { id: 'closed', label: 'Đóng' },
];
export const jobFilterDefaults = { eligibility: '', level: '', employment: '', skill: '', timezone: '', posted: '', salary: '' };

export function readJobFilters(search = '') {
  const params = new URLSearchParams(search);
  const valid = (key, values) => values.includes(params.get(key)) ? params.get(key) : '';
  return {
    eligibility: valid('eligibility', Object.keys(eligibilityLabels)),
    level: valid('level', Object.keys(levelLabels)),
    employment: valid('employment', Object.keys(employmentLabels)),
    skill: (params.get('skill') || '').slice(0, 60),
    timezone: valid('timezone', Object.keys(timezoneLabels)),
    posted: valid('posted', ['1', '7', '30']),
    salary: valid('salary', ['yes']),
  };
}

export function safeWebUrl(value) {
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password ? url.href : '';
  } catch { return ''; }
}

export function isJobActive(job, now = Date.now()) {
  if (job.status !== 'active' || job.kind === 'talent-pool') return false;
  if (job.expiresAt && (!Number.isFinite(Date.parse(job.expiresAt)) || Date.parse(job.expiresAt) <= now)) return false;
  // An old, unchecked cache must not keep advertising jobs as active indefinitely.
  return Number.isFinite(Date.parse(job.checkedAt)) && now - Date.parse(job.checkedAt) <= 48 * 60 * 60 * 1000;
}

export function filterJobs(jobs, state, now = Date.now()) {
  const words = normalize(state.query || '').trim().split(/\s+/).filter(Boolean);
  return jobs.filter((job) => {
    if (!isJobActive(job, now)) return false;
    if (state.category && !job.categories.includes(state.category)) return false;
    if (state.eligibility && job.vietnam.status !== state.eligibility) return false;
    if (state.level && job.level !== state.level) return false;
    if (state.employment && !job.employment.includes(state.employment)) return false;
    if (state.skill && !job.skills.some((skill) => normalize(skill) === normalize(state.skill))) return false;
    if (state.timezone && job.timezone !== state.timezone) return false;
    if (state.salary === 'yes' && !job.salary?.text) return false;
    if (state.posted && (!job.publishedAt || now - Date.parse(job.publishedAt) > Number(state.posted) * 86400000)) return false;
    const text = job.searchText ?? normalize(`${job.title} ${job.company} ${job.location} ${job.description} ${job.skills.join(' ')}`);
    return words.every((word) => text.includes(word));
  }).sort((a, b) => {
    if (state.sort === 'az') return a.title.localeCompare(b.title, 'vi');
    if (state.sort === 'za') return b.title.localeCompare(a.title, 'vi');
    return Date.parse(b.publishedAt || 0) - Date.parse(a.publishedAt || 0) || a.id.localeCompare(b.id);
  });
}

export function searchSignature(filters) {
  return JSON.stringify(Object.fromEntries(['query', 'category', ...Object.keys(jobFilterDefaults)]
    .map((key) => [key, normalize(filters[key] || '').trim()])));
}

export function unseenJobs(jobs, search, now = Date.now()) {
  const seen = new Set(search.seenIds);
  return filterJobs(jobs, search.filters, now).filter((job) => !seen.has(job.id));
}

export function markSearchSeen(search, jobs, now = Date.now()) {
  const matched = filterJobs(jobs, search.filters, now).map((job) => job.id);
  return { ...search, seenIds: [...new Set([...search.seenIds, ...matched])].slice(-10000), lastSeenAt: new Date(now).toISOString() };
}

export function validateWorkspace(raw) {
  if (!raw || typeof raw !== 'object' || raw.version !== 1 || !Array.isArray(raw.applications) || !Array.isArray(raw.searches)) throw new Error('Tệp sao lưu không đúng định dạng Remote Atlas.');
  if (raw.applications.length > 2000 || raw.searches.length > 100) throw new Error('Tệp vượt giới hạn 2.000 hồ sơ hoặc 100 tìm kiếm.');
  const text = (value, limit) => String(value ?? '').slice(0, limit);
  const ids = new Set();
  const applications = raw.applications.map((item) => {
    if (!item || typeof item.id !== 'string' || !item.id || item.id.length > 100 || ids.has(item.id) || !item.title || !item.company || !safeWebUrl(item.url) || (item.resumeUrl && !safeWebUrl(item.resumeUrl)) || !stages.some((stage) => stage.id === item.stage)) throw new Error('Một hồ sơ có dữ liệu không hợp lệ hoặc bị trùng.');
    ids.add(item.id);
    const date = /^\d{4}-\d{2}-\d{2}$/.test(item.appliedAt || '') ? item.appliedAt : '';
    return {
      id: text(item.id, 100), jobId: text(item.jobId, 100), title: text(item.title, 200), company: text(item.company, 150),
      url: safeWebUrl(item.url), stage: item.stage, notes: text(item.notes, 10000), appliedAt: date,
      resumeUrl: safeWebUrl(item.resumeUrl || ''), createdAt: Number.isFinite(Date.parse(item.createdAt)) ? item.createdAt : new Date().toISOString(),
      updatedAt: Number.isFinite(Date.parse(item.updatedAt)) ? item.updatedAt : new Date().toISOString(),
    };
  });
  const searchIds = new Set();
  const searches = raw.searches.map((item) => {
    if (!item || typeof item.id !== 'string' || !item.id || item.id.length > 100 || searchIds.has(item.id) || !item.name || !item.filters || typeof item.filters !== 'object' || Array.isArray(item.filters) || !Array.isArray(item.seenIds)) throw new Error('Một tìm kiếm đã lưu có dữ liệu không hợp lệ.');
    searchIds.add(item.id);
    const params = new URLSearchParams(item.filters);
    const filters = { ...readJobFilters(params.toString()), query: text(item.filters.query, 200), category: categories.some((category) => category.id === item.filters.category) ? item.filters.category : '', sort: ['recommended', 'az', 'za'].includes(item.filters.sort) ? item.filters.sort : 'recommended' };
    return { id: text(item.id, 100), name: text(item.name, 100), filters, seenIds: item.seenIds.filter((id) => typeof id === 'string').slice(-10000), lastSeenAt: Number.isFinite(Date.parse(item.lastSeenAt)) ? item.lastSeenAt : '' };
  });
  return { version: 1, applications, searches };
}
