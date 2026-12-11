export const categories = [
  { id: 'engineering', label: 'Lập trình', icon: 'code', keywords: 'developer development software lập trình công nghệ kỹ thuật' },
  { id: 'design', label: 'Thiết kế', icon: 'pen', keywords: 'design designer ui ux thiết kế' },
  { id: 'data', label: 'Data & AI', icon: 'sparkles', keywords: 'data ai ml dữ liệu trí tuệ nhân tạo' },
  { id: 'marketing', label: 'Marketing', icon: 'megaphone', keywords: 'marketing sales tiếp thị kinh doanh' },
  { id: 'support', label: 'CSKH', icon: 'headphones', keywords: 'customer support service chăm sóc khách hàng hỗ trợ cskh' },
  { id: 'writing', label: 'Nội dung', icon: 'edit', keywords: 'writing writer content viết nội dung' },
  { id: 'game', label: 'Game', icon: 'game', keywords: 'game gaming unity trò chơi' },
];

export const regions = [
  { id: 'worldwide', label: 'Làm từ bất kỳ đâu' },
  { id: 'asia', label: 'Châu Á' },
  { id: 'europe', label: 'Châu Âu' },
  { id: 'north-america', label: 'Bắc Mỹ' },
  { id: 'latam', label: 'Mỹ Latinh' },
];

export const typeLabels = {
  board: 'Trang tuyển dụng',
  aggregator: 'Nguồn tổng hợp',
  company: 'Công ty remote',
  resource: 'Tài nguyên',
};

export function normalize(text) {
  return String(text).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
}

export function readState(search = '') {
  const params = new URLSearchParams(search);
  const valid = (key, values, fallback) => values.includes(params.get(key)) ? params.get(key) : fallback;
  return {
    scope: valid('scope', ['openings', 'jobs', 'companies', 'resources', 'saved', 'tracker', 'alerts'], 'openings'),
    query: (params.get('q') || '').slice(0, 200),
    category: valid('category', categories.map((item) => item.id), ''),
    region: valid('region', regions.map((item) => item.id), ''),
    type: valid('type', Object.keys(typeLabels), ''),
    sort: valid('sort', ['recommended', 'az', 'za'], 'recommended'),
  };
}

export function stateToSearch(state) {
  const params = new URLSearchParams();
  if (state.scope !== 'openings') params.set('scope', state.scope);
  if (state.query) params.set('q', state.query);
  for (const key of ['category', 'region', 'type']) if (state[key]) params.set(key, state[key]);
  if (state.sort !== 'recommended') params.set('sort', state.sort);
  return params.toString();
}

export function inScope(entry, scope, saved = new Set()) {
  if (scope === 'saved') return saved.has(entry.id);
  if (scope === 'companies') return entry.type === 'company';
  if (scope === 'resources') return entry.type === 'resource';
  return entry.type === 'board' || entry.type === 'aggregator';
}

export function filterEntries(entries, state, saved = new Set()) {
  const words = normalize(state.query).trim().split(/\s+/).filter(Boolean);
  return entries.filter((entry) => {
    if (!inScope(entry, state.scope, saved)) return false;
    if (state.category && !entry.categories.includes(state.category)) return false;
    if (state.region && !entry.regions.includes(state.region)) return false;
    if (state.type && entry.type !== state.type) return false;
    const extra = entry.categories.map((id) => categories.find((item) => item.id === id)?.keywords || '').join(' ');
    const regionText = entry.regions.map((id) => regions.find((item) => item.id === id)?.label || '').join(' ');
    const haystack = normalize(`${entry.name} ${entry.domain} ${entry.description} ${entry.originalDescription} ${entry.section} ${entry.subsection} ${extra} ${regionText}`);
    return words.every((word) => haystack.includes(word));
  }).sort((a, b) => {
    if (state.sort === 'az') return a.name.localeCompare(b.name, 'vi');
    if (state.sort === 'za') return b.name.localeCompare(a.name, 'vi');
    if (words.length) {
      const aName = normalize(a.name).includes(normalize(state.query).trim()) ? 0 : 1;
      const bName = normalize(b.name).includes(normalize(state.query).trim()) ? 0 : 1;
      if (aName !== bName) return aName - bName;
    }
    return a.featured - b.featured || a.name.localeCompare(b.name, 'vi');
  });
}
