import { createHash } from 'node:crypto';
import { sourceMeta } from '../assets/catalog-meta.mjs';

export const sections = {
  'Job boards': ['board', 'Trang tuyển dụng'],
  'Job boards aggregators': ['aggregator', 'Nguồn tổng hợp'],
  'Companies with "remote DNA"': ['company', 'Công ty remote'],
  'Articles & Posts': ['resource', 'Bài viết'],
  Videos: ['resource', 'Video'],
  Books: ['resource', 'Sách'],
  Interviewing: ['resource', 'Phỏng vấn'],
  Newsletters: ['resource', 'Bản tin'],
  Podcasts: ['resource', 'Podcast'],
  Communities: ['resource', 'Cộng đồng'],
  Conferences: ['resource', 'Hội nghị'],
  Events: ['resource', 'Sự kiện'],
  Housing: ['resource', 'Không gian sống'],
  'Relocation Incentives': ['resource', 'Chuyển nơi sống'],
  Tools: ['resource', 'Công cụ'],
  'Law & Finance': ['resource', 'Pháp lý & tài chính'],
  Others: ['resource', 'Tài nguyên khác'],
};

const categoryRules = {
  engineering: /\b(developer|developers|dev|engineering|engineers?|software|programming|python|ruby|rails|javascript|typescript|golang|clojure|drupal|laravel|devops|frontend|backend|embedded|kubernetes|react|node\.js|php|\.net|c#)\b/i,
  design: /\b(design|designers?|ui\/ux|ux|prototyping|dribbble|artists?)\b/i,
  data: /\b(data|analytics|ai|ml|machine learning|deep learning|artificial intelligence)\b/i,
  marketing: /\b(marketing|sales|growth|advertising|social media|seo)\b/i,
  support: /\b(customer service|customer support|help desk|non-technical|supporter)\b/i,
  writing: /\b(writing|writers?|copywriting|editorial|content creators?)\b/i,
  game: /\b(games?|gaming)\b/i,
};

const regionRules = {
  worldwide: /\b(work from anywhere|anywhere in the world|location independent|hiring worldwide|remotely worldwide|globally distributed|all around the world|across the world)\b/i,
  europe: /\b(europe|european|germany|german|poland|polish|portuguese|spanish contracts|switzerland|austria|uk-based|based in uk)\b/i,
  'north-america': /\b(north america|canada|canadian|us only|us remote|in us|us based)\b/i,
  latam: /\b(latam|latin america|chilean|chile|colombia)\b/i,
  asia: /\b(asia|india|indian|china|chinese)\b/i,
};

export function plainText(value) {
  return value
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[*_`]/g, '')
    .replace(/<[^>]*>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function parseCatalog(markdown) {
  let section = '';
  let toolSection = '';
  const entries = [];
  const seen = new Set();

  for (const line of markdown.split(/\r?\n/)) {
    const heading = line.match(/^## (.+?)\s*$/);
    if (heading) {
      section = heading[1];
      toolSection = '';
      continue;
    }
    const subheading = line.match(/^#### (.+?)\s*$/);
    if (subheading) toolSection = subheading[1];
    if (!sections[section]) continue;

    const match = line.match(/^\s*(?:\d+\.|[-*])\s+\[([^\]]+)\]\((\S+?)\)(.*)$/);
    if (!match) continue;
    const name = plainText(match[1]);
    // Repair the missing colon present in the source's devtooljobs entry.
    const candidate = match[2].replace(/^https\/\//, 'https://');
    let url;
    try {
      url = new URL(candidate);
      if (!['https:', 'http:'].includes(url.protocol)) continue;
    } catch {
      continue;
    }

    const [type, sectionLabel] = sections[section];
    const canonical = `${type}:${url.href.replace(/\/$/, '')}`;
    if (seen.has(canonical)) continue;
    seen.add(canonical);
    const originalDescription = plainText(match[3].replace(/^\s*[-–—]\s*/, ''));
    const meta = sourceMeta[name] ?? {};
    const searchable = `${name} ${originalDescription}`;
    const categories = meta.categories ?? Object.entries(categoryRules)
      .filter(([, rule]) => rule.test(searchable)).map(([key]) => key);
    const regions = meta.regions ?? Object.entries(regionRules)
      .filter(([, rule]) => rule.test(searchable)).map(([key]) => key);
    const description = meta.description || originalDescription.replace(/^\.$/, '') || (
      type === 'company' ? `Khám phá ${name} trong danh sách các công ty có văn hóa làm việc từ xa.`
        : type === 'resource' ? `${sectionLabel} dành cho hành trình làm việc từ xa của bạn.`
          : `Khám phá cơ hội làm việc từ xa trên ${name}.`
    );

    entries.push({
      id: createHash('sha256').update(canonical).digest('hex').slice(0, 14),
      name,
      url: url.href,
      domain: url.hostname.replace(/^www\./, ''),
      description,
      originalDescription,
      type,
      section: sectionLabel,
      subsection: section === 'Tools' ? toolSection : '',
      categories,
      regions,
      featured: meta.featured ?? 100,
      initials: meta.initials ?? name.replace(/[^\p{L}\p{N} ]/gu, '').split(/\s+/)
        .filter(Boolean).map((word) => word[0]).slice(0, 2).join('').toUpperCase(),
      color: meta.color ?? ['mint', 'lavender', 'blue', 'peach', 'pink'][entries.length % 5],
    });
  }

  return entries;
}
