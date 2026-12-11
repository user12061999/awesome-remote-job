import { createHash } from 'node:crypto';
import { safeWebUrl } from '../assets/jobs-domain.mjs';

const namedEntities = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', hellip: '…', ndash: '–', mdash: '—', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', bull: '•', euro: '€', pound: '£', copy: '©' };
export function stripHtml(value) {
  return String(value || '').replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<\/(p|li|h[1-6]|div)>|<br\s*\/?\s*>/gi, '\n').replace(/<[^>]*>/g, '')
    .replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (match, code) => {
      if (!code.startsWith('#')) return namedEntities[code.toLowerCase()] ?? match;
      const number = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : Number(code.slice(1));
      return number > 0 && number <= 0x10ffff ? String.fromCodePoint(number) : '';
    }).replace(/[ \t\r]+/g, ' ').replace(/\n\s*\n+/g, '\n\n').trim();
}

export function assessVietnam(location, description = '') {
  const geo = stripHtml(location).toLowerCase().trim();
  const text = stripHtml(description);
  const excluded = /(?:not (?:available|open) (?:in|to)|excluding|except|cannot (?:hire|accept)(?:\s+applicants)? (?:in|from))[^.\n]{0,60}\bviet\s?nam\b/i.test(`${geo}\n${text}`);
  const restriction = text.match(/(?:applicants?|candidates?|you)\s+(?:must|need to|are required to)\s+(?:be\s+)?(?:based|reside|located|living)\s+(?:in|within)\s+([^.!\n]{2,110})/i);
  const labeledLocations = [...text.matchAll(/(?:^|\n)\s*(?:[-•]\s*)?(?:based\s+in|(?:work\s+)?location|residency)\s*:\s*([^\n]{2,250})/gi)];
  const labeledRestriction = labeledLocations.some(([, value]) => !/\bviet\s?nam\b|\b(?:anywhere|worldwide|global(?:ly)?)\b/i.test(value));
  const residencyFence = /\b(?:approved|eligible|permitted|authori[sz]ed|accepted|supported|select(?:ed)?|specific)\s+(?:list\s+of\s+)?countries\b|\bone of the (?:listed|approved|eligible) countries\b|\bcountries\s+(?:we\s+(?:are\s+)?(?:considering|hire\s+in|support)|include|consist\s+of)\b|\b(?:candidates?|applicants?)\s+(?:must|need to|are required to)\s+(?:be\s+)?(?:physically\s+)?(?:based|reside|located|living)\b|\b(?:US|USA|U\.S\.|United States|UK|United Kingdom|Canada|Australia)\s+(?:applicants?|candidates?)\s+only\b|\b(?:US|USA|U\.S\.|United States|UK|United Kingdom|Canada|Australia)[ -]only\b/i.test(text);
  const workAuthorizationFence = /\b(?:must|need to|are required to|only)\b[^.\n]{0,100}\b(?:eligible to work|work authorization|work authori[sz]ation|authori[sz]ation to work|authorized to work|authorised to work|right to work)\b[^.\n]{0,90}\b(?:in|within|for)\b|\b(?:eligible to work|work authorization|authori[sz]ation to work|authorized to work|authorised to work|right to work)\b[^.\n]{0,90}\b(?:in|within|for)\b/i.test(text);
  const acceptsVN = /\bviet\s?nam\b/i.test(geo);
  const worldwide = /^(?:anywhere|worldwide|global|work from anywhere|anywhere in the world)(?:\s*\(remote\))?$/i.test(geo);
  if (excluded) return { status: acceptsVN || worldwide ? 'unknown' : 'no', reason: 'Mô tả có điều kiện địa điểm cần được xác nhận trực tiếp với nhà tuyển dụng.' };
  if ((acceptsVN || worldwide) && ((restriction && !/viet\s?nam|anywhere|worldwide|globally|asia|apac/i.test(restriction[1])) || labeledRestriction || residencyFence || workAuthorizationFence)) {
    const detail = restriction ? ` Mô tả có điều kiện: ${restriction[0]}.` : '';
    return { status: 'unknown', reason: `Nguồn ghi “${location}”, nhưng có yêu cầu địa điểm/quyền làm việc bổ sung.${detail} Hãy xác nhận với nhà tuyển dụng.` };
  }
  if (acceptsVN || worldwide) return { status: 'yes', reason: `Trường địa điểm của nguồn ghi “${location}”. Hãy kiểm tra thêm quyền làm việc và giờ làm trên tin gốc.` };
  if (!geo || /^(remote|any|not specified|n\/a)$/i.test(geo) || /\b(apac|asia|asean|asia.pacific)\b/i.test(geo)) return { status: 'unknown', reason: `Nguồn ghi “${location || 'không nêu địa điểm'}”, chưa xác nhận rõ ứng viên tại Việt Nam.` };
  return { status: 'no', reason: `Nguồn giới hạn địa điểm tại “${location}”, không nêu Việt Nam hoặc phạm vi toàn cầu.` };
}

const skillPatterns = {
  JavaScript: /\bjavascript\b/i, TypeScript: /\btypescript\b/i, React: /\breact(?:\.js)?\b/i, Vue: /\bvue(?:\.js)?\b/i,
  Angular: /\bangular\b/i, Python: /\bpython\b/i, Java: /\bjava\b/i, 'C#': /\bc#/i, 'C++': /\bc\+\+/i,
  '.NET': /(?:^|\W)\.net\b/i, Go: /\b(golang|go programming|go developer)\b/i, Rust: /\brust\b/i,
  Ruby: /\b(ruby|rails)\b/i, PHP: /\bphp\b/i, Unity: /\bunity\b/i, SQL: /\b(sql|postgresql|mysql)\b/i,
  AWS: /\baws\b/i, Docker: /\bdocker\b/i, Kubernetes: /\bkubernetes\b/i, Figma: /\bfigma\b/i,
  SEO: /\bseo\b/i, Excel: /\bexcel\b/i, Salesforce: /\bsalesforce\b/i, 'Node.js': /\bnode\.?js\b/i,
};
const categoryPatterns = {
  engineering: /software|engineering|devops|developer|infrastructure|qa|testing|cybersecurity/i,
  design: /design|creative|illustrat/i, data: /data science|analytics|data engineer|machine learning|ai engineer/i,
  marketing: /marketing|sales|business development|seo/i, support: /customer|technical support|success/i,
  writing: /content|editorial|copywrit|writer/i, game: /\b(game|gaming|unity)\b/i,
};

export function extractTimezone(description) {
  const text = stripHtml(description);
  const range = /(?:UTC|GMT)\s*([+-]\d{1,2}(?::[0-5]\d)?)\s*(?:to|through|[-–])\s*(?:(?:UTC|GMT)\s*)?([+-]\d{1,2}(?::[0-5]\d)?)/i.exec(text);
  if (range) {
    const offsets = range.slice(1).map((value) => {
      const [hours, minutes = '0'] = value.slice(1).split(':');
      return (value.startsWith('-') ? -1 : 1) * (Number(hours) + Number(minutes) / 60);
    });
    if (Math.min(...offsets) <= 7 && Math.max(...offsets) >= 7) return 'utc7';
  }
  if (/\b(?:UTC|GMT)\s*\+\s*0?7(?::00)?(?![\d:])|Asia\/(?:Ho_Chi_Minh|Bangkok)|Indochina Time/i.test(text)) return 'utc7';
  if (/\b(?:UTC|GMT)\s*[+-]\s*\d|\b(?:EST|EDT|PST|PDT|CET|CEST)\b|\btime\s?zones?\b/i.test(text)) return 'specified';
  return 'unknown';
}

function isoDate(value) {
  if (!value) return null;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? new Date(parsed).toISOString() : null;
}

export function normalizeJobicy(raw, checkedAt = new Date().toISOString()) {
  const url = safeWebUrl(raw.url);
  const title = stripHtml(raw.jobTitle).slice(0, 200);
  const company = stripHtml(raw.companyName).slice(0, 150);
  if (!/^\d+$/.test(String(raw.id)) || !url || !['jobicy.com', 'www.jobicy.com'].includes(new URL(url).hostname) || !title || !company) return null;
  const description = stripHtml(raw.jobDescription);
  const location = stripHtml(raw.jobGeo).slice(0, 250);
  const taxonomy = `${(raw.jobIndustry || []).join(' ')} ${title}`;
  const categories = Object.entries(categoryPatterns).filter(([, pattern]) => pattern.test(taxonomy)).map(([key]) => key);
  const skills = Object.entries(skillPatterns).filter(([, pattern]) => pattern.test(`${title} ${description}`)).map(([name]) => name);
  const levels = (raw.jobLevelSlugs || []).join(' ') || raw.jobLevel || title;
  const level = /director|lead|head|manager/i.test(levels) ? 'lead' : /senior/i.test(levels) ? 'senior' : /junior|entry/i.test(levels) ? 'junior' : /midweight|middle|mid\b/i.test(levels) ? 'mid' : 'unknown';
  const rawTypes = (raw.jobTypeSlugs?.length ? raw.jobTypeSlugs : raw.jobType || []).map((type) => String(type).toLowerCase().replace(/[ _]/g, '-'));
  const employment = rawTypes.filter((type) => ['full-time', 'part-time', 'contract', 'freelance', 'internship'].includes(type));
  const min = Number(raw.salaryMin) > 0 ? Number(raw.salaryMin) : null;
  const max = Number(raw.salaryMax) > 0 ? Number(raw.salaryMax) : null;
  const currency = /^[A-Z]{3}$/.test(raw.salaryCurrency) ? raw.salaryCurrency : '';
  const periods = { yearly: 'năm', annually: 'năm', monthly: 'tháng', weekly: 'tuần', daily: 'ngày', hourly: 'giờ' };
  const period = periods[String(raw.salaryPeriod).toLowerCase()] || stripHtml(raw.salaryPeriod).slice(0, 30);
  const salaryText = (min || max) ? `${min ? min.toLocaleString('en-US') : ''}${min && max && min !== max ? ' – ' : ''}${max && max !== min ? max.toLocaleString('en-US') : ''}${currency ? ` ${currency}` : ''}${period ? ` / ${period}` : ''}` : '';
  return {
    id: `jobicy-${raw.id}`, sourceId: String(raw.id), source: 'Jobicy', sourceUrl: 'https://jobicy.com', url, title, company,
    location: location || 'Chưa nêu địa điểm', description: description.slice(0, 7000), summary: (stripHtml(raw.jobExcerpt) || description).slice(0, 360),
    categories, skills, level, employment: employment.length ? employment : ['unknown'],
    vietnam: assessVietnam(location, description), timezone: extractTimezone(description),
    publishedAt: isoDate(raw.pubDate), expiresAt: isoDate(raw.expiryDate), checkedAt, status: 'active',
    kind: /\((?:future roles|future opportunities|talent pool)\)/i.test(title) || /\bnot\s+(?:an?\s+)?(?:active|current|immediate)\s+(?:job\s+)?(?:opening|vacancy|position)\b|\bthis\s+(?:job\s+(?:post|ad|posting)|posting|role|position)\s+is\s+(?:only\s+)?for\s+future\s+(?:opportunities|roles|openings)\b/i.test(description) ? 'talent-pool' : 'opening',
    salary: { min, max, currency, period, text: salaryText },
  };
}

export function deduplicateJobs(jobs) {
  const byId = new Map();
  for (const job of jobs) if (job) byId.set(job.id, job);
  const seen = new Set();
  return [...byId.values()].sort((a, b) => Date.parse(b.publishedAt || 0) - Date.parse(a.publishedAt || 0)).filter((job) => {
    const url = new URL(job.url); url.search = ''; url.hash = '';
    const key = createHash('sha256').update(`${job.company.toLowerCase().trim()}:${job.title.toLowerCase().trim()}:${job.location.toLowerCase().trim()}`).digest('hex');
    if (seen.has(key) || seen.has(url.href)) return false;
    seen.add(key); seen.add(url.href); return true;
  });
}
