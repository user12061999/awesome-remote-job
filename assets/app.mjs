import { categories, regions, typeLabels, readState, stateToSearch, inScope, filterEntries } from './domain.mjs';
import { readJobFilters, jobFilterDefaults } from './jobs-domain.mjs';
import { createJobWorkspace } from './jobs-ui.mjs';

const paths = {
  compass: '<circle cx="12" cy="12" r="9"/><path d="m16 8-2.5 5.5L8 16l2.5-5.5Z"/>',
  building: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 7h1m4 0h1M9 11h1m4 0h1M9 15h1m4 0h1M10 21v-3h4v3"/>',
  book: '<path d="M12 5C9 3 5 3 3 4v15c3-1 6-1 9 1 3-2 6-2 9-1V4c-2-1-6-1-9 1Zm0 0v15"/>',
  bookmark: '<path d="M6 4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17l-6-4-6 4Z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
  'arrow-right': '<path d="M4 12h16m-6-6 6 6-6 6"/>',
  'arrow-up-right': '<path d="M6 18 18 6M6 6h12v12"/>',
  'arrow-down': '<path d="M12 4v16m-6-6 6 6 6-6"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.2 9a2.8 2.8 0 1 1 4.6 2.2c-1.1.7-1.8 1.1-1.8 2.8m0 3h.01"/>',
  github: '<path d="M9 19c-4 1.2-4-2-5-2m10 4v-3.1c.1-1-.3-1.7-.7-2.1 3-.4 6-1.5 6-6.7 0-1.5-.5-2.7-1.4-3.7.2-.4.6-1.8-.1-3.4 0 0-1.2-.4-3.8 1.4a13 13 0 0 0-7 0C4.4 1.6 3.2 2 3.2 2c-.7 1.6-.3 3-.1 3.4C2.2 6.4 1.7 7.6 1.7 9.1c0 5.2 3 6.3 6 6.7-.4.4-.8 1.2-.7 2.1V21" transform="translate(2 0) scale(.9 1)"/>',
  globe: '<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18M5 7.5c4 2 10 2 14 0M5 16.5c4-2 10-2 14 0"/>',
  coffee: '<path d="M4 8h13v7a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5Zm13 1h2a3 3 0 1 1 0 6h-2M8 3v2m5-2v2M2 22h18"/>',
  search: '<circle cx="10.8" cy="10.8" r="7"/><path d="m16 16 4.5 4.5"/>',
  sliders: '<path d="M4 6h4m4 0h8M4 12h10m4 0h2M4 18h2m4 0h10M8 4v4m6 2v4M6 16v4"/>',
  'chevron-down': '<path d="m6 9 6 6 6-6"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10h.01"/>',
  x: '<path d="m6 6 12 12M6 18 18 6"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  list: '<path d="M8 5h13M8 12h13M8 19h13M3 5h.01M3 12h.01M3 19h.01"/>',
  sprout: '<path d="M12 21v-8M12 16C5 16 3 12 3 7c6 0 9 3 9 9Zm0-3c0-6 3-9 9-10 0 6-3 10-9 10Z"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  code: '<path d="m8 6-6 6 6 6m8-12 6 6-6 6m-3-15-2 18"/>',
  pen: '<path d="m15 3 6 6-10 10-8 2 2-8Zm-10 10 6 6M12 6l6 6"/>',
  sparkles: '<path d="m12 3 2.3 6.7L21 12l-6.7 2.3L12 21l-2.3-6.7L3 12l6.7-2.3ZM20 2v4m-2-2h4M3 19v3m-1.5-1.5h3"/>',
  megaphone: '<path d="m4 9 14-5v16L4 15Zm14 0h2v6h-2M5 15l2 6h4l-2-5M4 9H2v6h2"/>',
  headphones: '<path d="M4 14v-3a8 8 0 0 1 16 0v6a4 4 0 0 1-4 4h-3"/><rect x="2" y="11" width="5" height="8" rx="2"/><rect x="17" y="11" width="5" height="8" rx="2"/>',
  edit: '<path d="M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7M16 3l5 5-10 10-5 1 1-5Z"/>',
  game: '<path d="M7 7h10a4 4 0 0 1 4 3l1 7a3 3 0 0 1-5 2l-2-2H9l-2 2a3 3 0 0 1-5-2l1-7a4 4 0 0 1 4-3ZM8 10v5m-2.5-2.5h5M16 11h.01M19 14h.01"/>',
  briefcase: '<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v3M3 12c6 3 12 3 18 0m-9 1v3"/>',
  link: '<path d="m10 14 4-4m-6 6-1 1a4 4 0 0 1-6-6l5-5a4 4 0 0 1 6 0m0 12a4 4 0 0 0 6 0l5-5a4 4 0 0 0-6-6l-1 1" transform="translate(1 0) scale(.9 1)"/>',
};

const icon = (name) => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${paths[name] || paths.link}</svg>`;
const escape = (value) => String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];
const storageKey = 'remote-atlas:saved:v1';
const pageSize = 12;
let entries = [];
let state = { ...readState(location.search), ...readJobFilters(location.search) };
let visibleCount = pageSize;
let saved = new Set();
let view = 'grid';
let toastTimer;
let announcementTimer;
let storageAvailable = true;

$$('[data-icon]').forEach((element) => { element.innerHTML = icon(element.dataset.icon); });

try {
  const stored = JSON.parse(localStorage.getItem(storageKey) || '[]');
  saved = new Set(Array.isArray(stored) ? stored.filter((id) => typeof id === 'string') : []);
  view = localStorage.getItem('remote-atlas:view') === 'list' ? 'list' : 'grid';
} catch {
  storageAvailable = false;
}

const scopeContent = {
  openings: { label: 'Việc đang tuyển', heading: 'Cơ hội đang chờ bạn' },
  jobs: { label: 'Nguồn việc làm', heading: 'Khám phá nguồn việc làm' },
  companies: { label: 'Công ty remote', heading: 'Khám phá công ty remote' },
  resources: { label: 'Góc tài nguyên', heading: 'Hành trang làm việc từ xa' },
  saved: { label: 'Đã lưu', heading: 'Những nguồn bạn đã lưu' },
  tracker: { label: 'Theo dõi ứng tuyển', heading: 'Hành trình ứng tuyển' },
  alerts: { label: 'Tìm kiếm đã lưu', heading: 'Tin mới dành cho bạn' },
};

const jobWorkspace = createJobWorkspace({ icon, escape, notify: showToast, refresh: render, navigate: changeScope, getState: () => state, updateState });

function showToast(message, glyph = 'check') {
  clearTimeout(toastTimer);
  $('#toast').innerHTML = `${icon(glyph)}<span>${escape(message)}</span>`;
  $('#toast').hidden = false;
  toastTimer = setTimeout(() => { $('#toast').hidden = true; }, 3500);
}

function updateUrl(push = false) {
  const params = new URLSearchParams(stateToSearch(state));
  if (state.scope === 'openings') {
    for (const name of Object.keys(jobFilterDefaults)) if (state[name]) params.set(name, state[name]);
  }
  const query = params.toString();
  const next = `${location.pathname}${query ? `?${query}` : ''}${location.hash}`;
  if (`${location.pathname}${location.search}${location.hash}` !== next) {
    history[push ? 'pushState' : 'replaceState'](null, '', next);
  }
}

function updateState(changes, push = false) {
  state = { ...state, ...changes };
  visibleCount = pageSize;
  updateUrl(push);
  render();
}

function closeMenu() {
  $('#sidebar').classList.remove('open');
  $('#mobile-backdrop').hidden = true;
  $('#menu-toggle').setAttribute('aria-expanded', 'false');
  $('#menu-toggle').setAttribute('aria-label', 'Mở menu điều hướng');
  document.body.style.overflow = '';
  syncSidebarAccess();
}

function syncSidebarAccess() {
  const offscreen = matchMedia('(max-width: 640px)').matches && !$('#sidebar').classList.contains('open');
  $('#sidebar').inert = offscreen;
  if (offscreen) $('#sidebar').setAttribute('aria-hidden', 'true');
  else $('#sidebar').removeAttribute('aria-hidden');
}

function changeScope(scope) {
  jobWorkspace.clearNewOnly();
  updateState({ scope, query: '', category: '', region: '', type: '', ...jobFilterDefaults }, true);
  closeMenu();
}

function renderNavigation() {
  jobWorkspace.updateCounts();
  for (const scope of ['jobs', 'companies', 'resources']) {
    const count = entries.filter((entry) => inScope(entry, scope)).length;
    $$(`[data-count="${scope}"]`).forEach((element) => { element.textContent = count; });
  }
  $('#saved-count').textContent = entries.filter((entry) => saved.has(entry.id)).length;
  $$('.main-nav [data-scope]').forEach((button) => {
    const active = button.dataset.scope === state.scope;
    button.classList.toggle('active', active);
    if (active) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  });
  $('#breadcrumb').textContent = scopeContent[state.scope].label;
  $('#results-heading').textContent = scopeContent[state.scope].heading;
  document.title = `${scopeContent[state.scope].label} — Remote Atlas`;
}

function renderFilters() {
  const openings = state.scope === 'openings';
  const personal = ['tracker', 'alerts'].includes(state.scope);
  $('.discovery').hidden = personal;
  $('#catalog-section').hidden = personal;
  $('#personal-section').hidden = !personal;
  $('#sync-banner').hidden = !openings;
  $('#job-filters').hidden = !openings;
  $('#save-search').hidden = !openings;
  $('#source-type-wrap').hidden = openings;
  $('#source-region-wrap').hidden = openings;
  $('#search-input').placeholder = openings ? 'Vị trí, công ty hoặc kỹ năng bạn đang tìm…' : 'Tên nguồn, kỹ năng, hoặc điều bạn đang tìm…';
  document.querySelector('label[for="search-input"]').textContent = openings ? 'Tìm vị trí, công ty hoặc kỹ năng' : 'Tìm tên nguồn, kỹ năng hoặc từ khóa';
  $('#sort-order option[value="recommended"]').textContent = openings ? 'Mới đăng gần đây' : 'Gợi ý cho bạn';
  if ($('#search-input').value !== state.query) $('#search-input').value = state.query;
  const availableTypes = [...new Set(entries.filter((entry) => inScope(entry, state.scope, saved)).map((entry) => entry.type))];
  // Keep a selected type available even when removing the last saved item of that type.
  if (state.type && !availableTypes.includes(state.type)) availableTypes.push(state.type);
  $('#type-filter').innerHTML = '<option value="">Tất cả loại nguồn</option>' + availableTypes.map((type) => `<option value="${type}">${typeLabels[type]}</option>`).join('');
  $('#type-filter').value = state.type;
  $('#region-filter').value = state.region;
  $('#sort-order').value = state.sort;

  const count = openings ? jobWorkspace.countByCategory(state) : filterEntries(entries, { ...state, category: '' }, saved).length;
  $('#category-tabs').innerHTML = `<button class="category-tab ${!state.category ? 'active' : ''}" data-category="" aria-pressed="${!state.category}">Tất cả ${openings ? 'việc' : 'nguồn'} <span class="tab-count">${count}</span></button>` + categories.map((category) => (
    `<button class="category-tab ${state.category === category.id ? 'active' : ''}" data-category="${category.id}" aria-pressed="${state.category === category.id}">${icon(category.icon)}${category.label}</button>`
  )).join('');

  const active = [];
  if (openings) active.push(...jobWorkspace.fillFilters(state));
  if (state.query) active.push(['query', `Tìm: ${state.query}`]);
  if (state.category) active.push(['category', categories.find((item) => item.id === state.category).label]);
  if (state.region) active.push(['region', regions.find((item) => item.id === state.region).label]);
  if (state.type) active.push(['type', typeLabels[state.type]]);
  $('#reset-filters').hidden = !active.length;
  $('.filter-hint').hidden = openings || Boolean(active.length);
  $('#active-filters').hidden = !active.length;
  $('#active-filters').innerHTML = active.map(([key, label]) => `<button class="filter-chip" data-remove-filter="${key}" aria-label="${escape(`Bỏ bộ lọc ${label}`)}"><span>${escape(label)}</span>${icon('x')}</button>`).join('');
}

function cardMarkup(entry, index) {
  const isSaved = saved.has(entry.id);
  const categoryTags = entry.categories.slice(0, 2).map((id) => categories.find((item) => item.id === id)?.label).filter(Boolean);
  const regionTag = regions.find((item) => item.id === entry.regions[0]);
  const fallback = entry.type === 'resource' ? entry.section : 'Khám phá nguồn';
  const tags = categoryTags.length ? categoryTags : [fallback];
  const typeIcon = { board: 'briefcase', aggregator: 'link', company: 'building', resource: 'book' }[entry.type];
  return `<article class="source-card" style="animation-delay:${Math.min(index, 6) * 25}ms" aria-labelledby="title-${entry.id}">
    <div class="card-top">
      <span class="source-avatar ${escape(entry.color)}" aria-hidden="true">${escape(entry.initials)}</span>
      <div class="card-top-right"><span class="source-type">${icon(typeIcon)}${escape(typeLabels[entry.type])}</span>
        <button class="save-button ${isSaved ? 'saved' : ''}" data-save="${entry.id}" aria-pressed="${isSaved}" aria-label="${escape(`${isSaved ? 'Bỏ lưu' : 'Lưu'} ${entry.name}`)}" title="${isSaved ? 'Bỏ lưu nguồn' : 'Lưu nguồn này'}">${icon('bookmark')}</button>
      </div>
    </div>
    <h3 class="card-title" id="title-${entry.id}"><a href="${escape(entry.url)}" target="_blank" rel="noopener noreferrer" title="${escape(`Mở ${entry.name} trong tab mới`)}">${escape(entry.name)}${icon('arrow-up-right')}</a></h3>
    <span class="card-domain">${escape(entry.domain)}</span>
    <p class="card-description" title="${escape(entry.description)}">${escape(entry.description)}</p>
    <div class="card-tags">${tags.map((tag) => `<span class="card-tag">${escape(tag)}</span>`).join('')}${regionTag ? `<span class="card-tag region-tag">${escape(regionTag.label)}</span>` : ''}</div>
    <div class="card-footer"><span class="card-footer-note">${icon('globe')}Nguồn cộng đồng</span><a class="card-open" href="${escape(entry.url)}" target="_blank" rel="noopener noreferrer" aria-label="${escape(`Khám phá ngay: ${entry.name} trong tab mới`)}">Khám phá ngay ${icon('arrow-up-right')}</a></div>
  </article>`;
}

function renderView() {
  $('#cards-grid').classList.toggle('list-view', view === 'list');
  $$('[data-view]').forEach((button) => {
    button.classList.toggle('active', button.dataset.view === view);
    button.setAttribute('aria-pressed', String(button.dataset.view === view));
  });
}

function render() {
  renderNavigation();
  renderFilters();
  renderView();
  if (['tracker', 'alerts'].includes(state.scope)) { jobWorkspace.renderPersonal(state.scope); return; }
  const openings = state.scope === 'openings';
  const unit = openings ? 'việc' : 'nguồn';
  const matches = openings ? jobWorkspace.renderOpenings(state, visibleCount) : filterEntries(entries, state, saved);
  $('#result-count').textContent = `${matches.length} ${unit}`;
  if (!openings) $('#cards-grid').innerHTML = matches.slice(0, visibleCount).map(cardMarkup).join('');
  $('#cards-grid').hidden = matches.length === 0;
  $('#empty-state').hidden = matches.length > 0;
  $('#load-more-wrap').hidden = matches.length <= pageSize;
  $('#load-more').hidden = visibleCount >= matches.length;
  $('#pagination-count').textContent = `Bạn đang xem ${Math.min(visibleCount, matches.length)} / ${matches.length} ${unit}`;
  $('#load-more').innerHTML = `Khám phá thêm ${Math.min(pageSize, Math.max(0, matches.length - visibleCount))} ${unit} ${icon('arrow-down')}`;
  $('#catalog-section').setAttribute('aria-busy', 'false');
  if (!matches.length && !openings) {
    const noSaved = state.scope === 'saved' && !entries.some((entry) => saved.has(entry.id));
    $('#empty-state').innerHTML = noSaved
      ? `${icon('bookmark')}<h3>Để dành những cơ hội hay.</h3><p>Bấm dấu trang trên bất kỳ nguồn nào để lưu vào bộ sưu tập của bạn. Chúng sẽ ở đây khi bạn quay lại.</p><button data-empty-explore>Khám phá nguồn việc làm ${icon('arrow-right')}</button>`
      : `${icon('search')}<h3>Thử một hướng tìm kiếm khác?</h3><p>Chưa có nguồn phù hợp với các bộ lọc hiện tại. Thử từ khóa ngắn hơn hoặc bỏ bớt bộ lọc để khám phá thêm.</p><button data-empty-reset>Xóa tìm kiếm & bộ lọc ${icon('arrow-right')}</button>`;
  }
  clearTimeout(announcementTimer);
  announcementTimer = setTimeout(() => {
    $('#results-announcement').textContent = `${matches.length} ${unit} phù hợp. Đang hiển thị ${Math.min(visibleCount, matches.length)} ${unit}.`;
  }, 250);
}

function toggleSaved(id) {
  const entry = entries.find((item) => item.id === id);
  if (!entry) return;
  const next = new Set(saved);
  const removing = next.has(id);
  if (removing) next.delete(id);
  else next.add(id);
  try {
    localStorage.setItem(storageKey, JSON.stringify([...next]));
    storageAvailable = true;
  } catch {
    storageAvailable = false;
  }
  saved = next;
  render();
  const button = $(`[data-save="${id}"]`);
  if (button) button.focus({ preventScroll: true });
  else { $('#results-heading').tabIndex = -1; $('#results-heading').focus({ preventScroll: true }); }
  showToast(storageAvailable ? `${removing ? 'Đã bỏ lưu' : 'Đã lưu'} ${entry.name}` : `${removing ? 'Đã bỏ lưu' : 'Đã lưu'} trong phiên này. Trình duyệt đang chặn lưu trữ lâu dài.`, storageAvailable ? 'check' : 'info');
}

$('#region-filter').innerHTML += regions.map((region) => `<option value="${region.id}">${region.label}</option>`).join('');
$('#search-input').value = state.query;
$('#search-input').addEventListener('input', (event) => { jobWorkspace.clearNewOnly(); updateState({ query: event.target.value }); });
$('#search-form').addEventListener('submit', (event) => {
  event.preventDefault();
  updateState({ query: $('#search-input').value.trim() });
  $('#catalog-section').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'start' });
});
$('#type-filter').addEventListener('change', (event) => updateState({ type: event.target.value }));
$('#region-filter').addEventListener('change', (event) => updateState({ region: event.target.value }));
$('#sort-order').addEventListener('change', (event) => updateState({ sort: event.target.value }));
$('#reset-filters').addEventListener('click', () => { jobWorkspace.clearNewOnly(); updateState({ query: '', category: '', region: '', type: '', ...jobFilterDefaults }); $('#search-input').focus(); });
$('#load-more').addEventListener('click', () => {
  const previousCount = visibleCount;
  visibleCount += pageSize;
  render();
  const firstNew = $$('.source-card')[previousCount]?.querySelector('.card-title a, .card-title button');
  firstNew?.focus({ preventScroll: true });
});

document.addEventListener('click', (event) => {
  const scopeButton = event.target.closest('[data-scope]');
  if (scopeButton) changeScope(scopeButton.dataset.scope);
  const categoryButton = event.target.closest('[data-category]');
  if (categoryButton) {
    jobWorkspace.clearNewOnly();
    const category = categoryButton.dataset.category;
    updateState({ category });
    $(`[data-category="${category}"]`)?.focus({ preventScroll: true });
  }
  const saveButton = event.target.closest('[data-save]');
  if (saveButton) toggleSaved(saveButton.dataset.save);
  const chip = event.target.closest('[data-remove-filter]');
  if (chip) { jobWorkspace.clearNewOnly(); updateState({ [chip.dataset.removeFilter]: '' }); $('#search-input').focus({ preventScroll: true }); }
  const viewButton = event.target.closest('[data-view]');
  if (viewButton) {
    view = viewButton.dataset.view;
    try { localStorage.setItem('remote-atlas:view', view); } catch { /* The view still works for this session. */ }
    renderView();
  }
  if (event.target.closest('[data-empty-explore]')) changeScope('jobs');
  if (event.target.closest('[data-empty-reset]')) { jobWorkspace.clearNewOnly(); updateState({ query: '', category: '', region: '', type: '', ...jobFilterDefaults }); $('#search-input').focus(); }
  if (event.target.closest('[data-guide]')) { closeMenu(); $('#guide-dialog').showModal(); }
});

$('#menu-toggle').addEventListener('click', () => {
  if ($('#sidebar').classList.contains('open')) closeMenu();
  else {
    $('#sidebar').classList.add('open');
    $('#mobile-backdrop').hidden = false;
    $('#menu-toggle').setAttribute('aria-expanded', 'true');
    $('#menu-toggle').setAttribute('aria-label', 'Đóng menu điều hướng');
    document.body.style.overflow = 'hidden';
    syncSidebarAccess();
    $('.main-nav [aria-current="page"]')?.focus();
  }
});
$('#mobile-backdrop').addEventListener('click', closeMenu);
$('#close-guide').addEventListener('click', () => $('#guide-dialog').close());
$('#start-exploring').addEventListener('click', () => { $('#guide-dialog').close(); $('#search-input').focus(); });
$('#guide-dialog').addEventListener('click', (event) => {
  if (event.target !== $('#guide-dialog')) return;
  const bounds = event.target.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) event.target.close();
});
document.addEventListener('keydown', (event) => {
  const editing = event.target.matches('input, textarea, select, [contenteditable="true"]');
  if (event.key === '/' && !editing && !event.ctrlKey && !event.metaKey && !document.querySelector('dialog[open]') && !$('.discovery').hidden) {
    event.preventDefault();
    $('#search-input').focus();
  }
  if (event.key === 'Escape' && $('#sidebar').classList.contains('open')) { closeMenu(); $('#menu-toggle').focus(); }
  if (event.key === 'Tab' && $('#sidebar').classList.contains('open') && matchMedia('(max-width: 640px)').matches) {
    const focusable = $$('#sidebar a, #sidebar button');
    if (event.shiftKey && document.activeElement === focusable[0]) { event.preventDefault(); focusable.at(-1).focus(); }
    else if (!event.shiftKey && document.activeElement === focusable.at(-1)) { event.preventDefault(); focusable[0].focus(); }
  }
});
matchMedia('(min-width: 641px)').addEventListener('change', (event) => {
  if (event.matches) closeMenu();
  else syncSidebarAccess();
});
syncSidebarAccess();
window.addEventListener('popstate', () => { state = { ...readState(location.search), ...readJobFilters(location.search) }; jobWorkspace.clearNewOnly(); visibleCount = pageSize; render(); });
window.addEventListener('storage', (event) => {
  if (event.key !== storageKey && event.key !== null) return;
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey) || '[]');
    saved = new Set(Array.isArray(stored) ? stored.filter((id) => typeof id === 'string') : []);
    render();
  } catch { /* Leave current saved items available if another tab wrote invalid data. */ }
});

const jobsReady = jobWorkspace.load();
try {
  const response = await fetch(new URL('./catalog.json', import.meta.url));
  if (!response.ok) throw new Error(`Catalog returned ${response.status}`);
  const catalog = await response.json();
  if (!Array.isArray(catalog.entries) || !catalog.entries.length) throw new Error('Catalog is empty');
  entries = catalog.entries;
  await jobsReady;
  render();
} catch (error) {
  console.error('Unable to load the resource directory:', error);
  $('#catalog-section').setAttribute('aria-busy', 'false');
  $('#cards-grid').hidden = true;
  $('#result-count').textContent = 'Chưa tải được';
  $('#empty-state').hidden = false;
  $('#empty-state').innerHTML = `${icon('globe')}<h3>Chưa mở được bản đồ cơ hội.</h3><p>Dữ liệu chưa tải được. Hãy tải lại trang hoặc khởi động giao diện bằng lệnh npm run dev trong thư mục dự án.</p><button id="retry-load">Thử tải lại ${icon('arrow-right')}</button>`;
  $('#retry-load').addEventListener('click', () => location.reload());
}

// Refresh the static snapshot on a return visit; the server-side sync owns API calls.
let lastRefresh = Date.now();
document.addEventListener('visibilitychange', async () => {
  if (!document.hidden && Date.now() - lastRefresh > 5 * 60000) {
    lastRefresh = Date.now(); await jobWorkspace.load(); render();
  }
});
