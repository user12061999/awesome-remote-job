import { categories, normalize } from './domain.mjs';
import { employmentLabels, levelLabels, eligibilityLabels, timezoneLabels, stages, jobFilterDefaults, filterJobs, isJobActive, searchSignature, unseenJobs, markSearchSeen, safeWebUrl, validateWorkspace } from './jobs-domain.mjs';

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];
const key = 'remote-atlas:workspace:v1';
const dateFormat = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' });
const shortDate = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' });
const formatDate = (value) => Number.isFinite(Date.parse(value)) ? dateFormat.format(new Date(value)) : 'Chưa có thông tin';
const localDay = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const id = () => crypto.randomUUID();

export function createJobWorkspace({ icon, escape, notify, refresh, navigate, getState, updateState }) {
  let snapshot = { jobs: [], syncedAt: null };
  let workspace = { version: 1, applications: [], searches: [] };
  let loadError = false;
  let pendingImport = null;
  let newOnly = null;
  try {
    const raw = localStorage.getItem(key);
    if (raw) workspace = validateWorkspace(JSON.parse(raw));
  } catch { notify('Chưa đọc được dữ liệu cá nhân đã lưu. Hãy kiểm tra bản sao lưu trước khi chỉnh sửa.', 'info'); }

  function persist(next) {
    // Personal application notes must not appear saved if the browser rejected them.
    try { localStorage.setItem(key, JSON.stringify(next)); }
    catch { notify('Trình duyệt không lưu được dữ liệu. Hãy cho phép lưu trữ hoặc xuất bản sao lưu trước.', 'info'); return false; }
    workspace = next;
    return true;
  }

  function dialogHeader(title, dialogId, headingId) {
    return `<div class="dialog-header"><h2 id="${headingId}">${escape(title)}</h2><button class="icon-button" data-close-dialog="${dialogId}" aria-label="Đóng">${icon('x')}</button></div>`;
  }

  function liveApplication(job) { return workspace.applications.find((app) => app.jobId === job.id || app.url === job.url); }

  function jobCard(job, index) {
    const app = liveApplication(job);
    return `<article class="source-card job-card" style="animation-delay:${Math.min(index, 6) * 20}ms" aria-labelledby="title-${job.id}">
      <div class="card-top"><span class="source-avatar mint" aria-hidden="true">${escape(job.company.slice(0, 2).toUpperCase())}</span><span class="job-date" title="Ngày đăng theo nguồn">${job.publishedAt ? escape(shortDate.format(new Date(job.publishedAt))) : 'Chưa nêu ngày'}</span></div>
      <p class="job-company">${escape(job.company)}</p>
      <h3 class="card-title" id="title-${job.id}"><button data-job-detail="${job.id}">${escape(job.title)}</button></h3>
      <span class="job-location">${icon('globe')}${escape(job.location)}</span>
      <span class="eligibility-badge eligibility-${job.vietnam.status}" title="${escape(job.vietnam.reason)}">${escape(eligibilityLabels[job.vietnam.status])}</span>
      <p class="job-salary">${escape(job.salary.text || 'Chưa công bố lương')}</p>
      <p class="card-description">${escape(job.summary)}</p>
      <div class="card-tags"><span class="card-tag">${escape(levelLabels[job.level])}</span>${job.employment.map((type) => `<span class="card-tag">${escape(employmentLabels[type])}</span>`).join('')}${job.skills.slice(0, 3).map((skill) => `<span class="card-tag">${escape(skill)}</span>`).join('')}</div>
      <div class="job-actions"><button class="track-button ${app ? 'is-tracked' : ''}" data-job-track="${job.id}">${icon(app ? 'check' : 'bookmark')}${app ? escape(stages.find((stage) => stage.id === app.stage).label) : 'Theo dõi'}</button><button class="job-detail-button" data-job-detail="${job.id}">Xem chi tiết ${icon('arrow-right')}</button></div>
      <div class="job-source">Nguồn: <a href="${escape(job.url)}" target="_blank" rel="noopener noreferrer">Jobicy ${icon('arrow-up-right')}</a><span>Kiểm tra: ${escape(formatDate(job.checkedAt))} UTC+7</span></div>
    </article>`;
  }

  function matches(state) {
    const filtered = filterJobs(snapshot.jobs, state);
    return newOnly ? filtered.filter((job) => newOnly.ids.has(job.id)) : filtered;
  }

  function renderOpenings(state, visibleCount) {
    const jobs = matches(state);
    $('#cards-grid').innerHTML = jobs.slice(0, visibleCount).map(jobCard).join('');
    const lastSync = snapshot.syncedAt ? `${formatDate(snapshot.syncedAt)} UTC+7` : 'chưa đồng bộ';
    const stale = snapshot.syncedAt && Date.now() - Date.parse(snapshot.syncedAt) > 24 * 3600000;
    $('#sync-banner').innerHTML = `${icon(stale || snapshot.error || loadError ? 'info' : 'check')}<div><strong>Tin từ <a href="https://jobicy.com" target="_blank" rel="noopener noreferrer">Jobicy</a></strong><span>Đồng bộ: ${escape(lastSync)} · Lịch cập nhật mỗi 6 giờ${snapshot.limited ? ' · Một phần kết quả từ nguồn' : ''}</span>${loadError ? '<span>Chưa tải được dữ liệu. Hãy tải lại trang.</span>' : snapshot.error ? `<span>${escape(snapshot.error)}</span>` : stale ? '<span>Bản dữ liệu đã cũ; hãy xác nhận tin trên trang nguồn. Tin không được kiểm tra trong 48 giờ sẽ ẩn khỏi kết quả.</span>' : ''}</div>${newOnly ? `<button class="quiet-button" data-exit-new>Đang xem tin mới · Xem tất cả ${icon('x')}</button>` : ''}`;
    $('#sync-banner').classList.toggle('stale', Boolean(stale || snapshot.error || loadError));
    if (!jobs.length) {
      $('#empty-state').innerHTML = `${icon('search')}<h3>${loadError ? 'Chưa tải được tin tuyển dụng.' : newOnly ? 'Bạn đã xem hết các tin mới phù hợp.' : 'Chưa có việc khớp bộ lọc.'}</h3><p>${loadError ? 'Thử tải lại trang để lấy bản đồng bộ gần nhất.' : 'Thử bỏ bớt điều kiện hoặc lưu tìm kiếm để kiểm tra các cơ hội mới trong lần ghé sau.'}</p><button ${loadError ? 'data-retry-jobs' : 'data-empty-reset'}>${loadError ? 'Tải lại dữ liệu' : 'Xóa tìm kiếm & bộ lọc'} ${icon('arrow-right')}</button>`;
    }
    return jobs;
  }

  function fillFilters(state) {
    const skills = [...new Set(snapshot.jobs.filter((job) => isJobActive(job)).flatMap((job) => job.skills))].sort();
    if (state.skill && !skills.includes(state.skill)) skills.push(state.skill);
    $('#skill-filter').innerHTML = '<option value="">Tất cả kỹ năng</option>' + skills.map((skill) => `<option value="${escape(skill)}">${escape(skill)}</option>`).join('');
    for (const name of ['eligibility', 'skill', 'level', 'employment', 'timezone', 'posted']) $(`#${name}-filter`).value = state[name] || '';
    $('#salary-filter').checked = state.salary === 'yes';
    const labels = { eligibility: eligibilityLabels, level: levelLabels, employment: employmentLabels, timezone: timezoneLabels, posted: { 1: '24 giờ qua', 7: '7 ngày qua', 30: '30 ngày qua' }, salary: { yes: 'Có công bố lương' } };
    return Object.keys(jobFilterDefaults).filter((name) => state[name]).map((name) => [name, name === 'skill' ? state.skill : labels[name]?.[state[name]] || state[name]]);
  }

  function openJob(jobId) {
    const job = snapshot.jobs.find((item) => item.id === jobId);
    if (!job) return;
    const active = isJobActive(job);
    $('#job-dialog').innerHTML = `${dialogHeader(job.title, 'job-dialog', 'job-dialog-title')}<p class="detail-company">${escape(job.company)} · ${escape(job.location)}</p>
      <div class="detail-pills"><span class="eligibility-badge eligibility-${job.vietnam.status}">${escape(eligibilityLabels[job.vietnam.status])}</span><span class="card-tag">${escape(levelLabels[job.level])}</span>${job.employment.map((type) => `<span class="card-tag">${escape(employmentLabels[type])}</span>`).join('')}</div>
      <div class="detail-facts"><p><strong>Mức lương</strong>${escape(job.salary.text || 'Nguồn chưa công bố')}</p><p><strong>Múi giờ</strong>${escape(timezoneLabels[job.timezone])}</p><p><strong>Ngày đăng</strong>${escape(formatDate(job.publishedAt))} UTC+7</p><p><strong>Hạn theo nguồn</strong>${job.expiresAt ? `${escape(formatDate(job.expiresAt))} UTC+7` : 'Chưa nêu'}</p></div>
      <p class="eligibility-explanation">${icon('info')}${escape(job.vietnam.reason)}</p>
      ${!active ? '<p class="form-warning">Tin không còn được xác nhận đang tuyển. Kiểm tra lại trên Jobicy trước khi ứng tuyển.</p>' : ''}
      <div class="detail-skills">${job.skills.map((skill) => `<span class="card-tag">${escape(skill)}</span>`).join('')}</div>
      <h3>Mô tả từ nguồn</h3><div class="job-full-description">${escape(job.description)}</div>
      <div class="detail-footer"><a class="search-button" href="${escape(job.url)}" target="_blank" rel="noopener noreferrer">Xem / ứng tuyển trên Jobicy ${icon('arrow-up-right')}</a><button class="outline-button" data-job-track="${job.id}">${liveApplication(job) ? 'Sửa hồ sơ theo dõi' : 'Theo dõi công việc'}</button></div><p class="personal-note">Nguồn: Jobicy · Kiểm tra gần nhất ${escape(formatDate(job.checkedAt))} UTC+7. Remote Atlas không gửi đơn ứng tuyển thay bạn.</p>`;
    $('#job-dialog').showModal();
  }

  function trackJob(jobId) {
    const job = snapshot.jobs.find((item) => item.id === jobId);
    if (!job) return;
    const existing = liveApplication(job);
    if (existing) { openApplication(existing.id); return; }
    const time = new Date().toISOString();
    const record = { id: id(), jobId: job.id, title: job.title, company: job.company, url: job.url, stage: 'interested', notes: '', appliedAt: '', resumeUrl: '', createdAt: time, updatedAt: time };
    if (persist({ ...workspace, applications: [...workspace.applications, record] })) {
      notify('Đã thêm công việc vào mục Quan tâm.'); refresh();
      if ($('#job-dialog').open) $('#job-dialog').close();
      openApplication(record.id);
    }
  }

  function openApplication(appId = '') {
    const app = workspace.applications.find((item) => item.id === appId) || { id: '', title: '', company: '', url: '', stage: 'interested', notes: '', appliedAt: '', resumeUrl: '' };
    $('#application-dialog').innerHTML = `${dialogHeader(app.id ? 'Cập nhật hồ sơ ứng tuyển' : 'Thêm công việc theo dõi', 'application-dialog', 'application-dialog-title')}
      <form id="application-form"><input type="hidden" name="id" value="${escape(app.id)}" /><div class="form-grid"><label>Vị trí<input name="title" required maxlength="200" value="${escape(app.title)}" /></label><label>Công ty<input name="company" required maxlength="150" value="${escape(app.company)}" /></label><label class="full-width">Đường dẫn tin tuyển dụng<input name="url" type="url" required value="${escape(app.url)}" placeholder="https://…" /></label><label>Trạng thái<select name="stage">${stages.map((stage) => `<option value="${stage.id}" ${stage.id === app.stage ? 'selected' : ''}>${stage.label}</option>`).join('')}</select></label><label>Ngày ứng tuyển<input name="appliedAt" type="date" value="${escape(app.appliedAt)}" max="${localDay()}" /></label><label class="full-width">Liên kết CV đã dùng (tùy chọn)<input name="resumeUrl" type="url" value="${escape(app.resumeUrl)}" placeholder="https://…" /></label><label class="full-width">Ghi chú<textarea name="notes" rows="5" maxlength="10000" placeholder="Người liên hệ, bước tiếp theo, lịch phỏng vấn…">${escape(app.notes)}</textarea></label></div><p class="form-error" id="application-error" role="alert" hidden></p><p class="personal-note">Lưu trên trình duyệt này. Dùng Xuất bản sao lưu để giữ dữ liệu hoặc chuyển máy.</p><div class="form-actions">${app.id ? '<button type="button" class="danger-button" id="delete-application">Xóa hồ sơ</button>' : ''}<button type="submit" class="search-button">Lưu thay đổi ${icon('check')}</button></div></form>`;
    $('#application-form').addEventListener('submit', (event) => {
      event.preventDefault();
      const values = Object.fromEntries(new FormData(event.target));
      const error = !safeWebUrl(values.url) ? 'Đường dẫn tin cần bắt đầu bằng http:// hoặc https://.' : values.resumeUrl && !safeWebUrl(values.resumeUrl) ? 'Liên kết CV cần bắt đầu bằng http:// hoặc https://.' : !values.title.trim() || !values.company.trim() ? 'Nhập tên vị trí và công ty.' : '';
      if (error) { $('#application-error').textContent = error; $('#application-error').hidden = false; return; }
      const time = new Date().toISOString();
      const next = { ...app, ...values, title: values.title.trim(), company: values.company.trim(), url: safeWebUrl(values.url), resumeUrl: safeWebUrl(values.resumeUrl), id: app.id || id(), jobId: app.jobId || '', createdAt: app.createdAt || time, updatedAt: time, appliedAt: values.appliedAt || (['applied', 'interview', 'offer'].includes(values.stage) ? localDay() : '') };
      const applications = app.id ? workspace.applications.map((item) => item.id === app.id ? next : item) : [...workspace.applications, next];
      if (persist({ ...workspace, applications })) { $('#application-dialog').close(); notify('Đã lưu hồ sơ ứng tuyển.'); refresh(); }
    });
    $('#delete-application')?.addEventListener('click', () => {
      const button = $('#delete-application');
      if (button.dataset.confirm !== 'yes') { button.dataset.confirm = 'yes'; button.textContent = 'Bấm lần nữa để xóa hồ sơ'; return; }
      if (persist({ ...workspace, applications: workspace.applications.filter((item) => item.id !== app.id) })) { $('#application-dialog').close(); notify('Đã xóa hồ sơ.'); refresh(); }
    });
    $('#application-dialog').showModal();
  }

  function backupTools() {
    return `<div class="backup-tools"><p>${icon('info')}Dữ liệu cá nhân chỉ ở trình duyệt này. Xuất bản sao lưu trước khi đổi máy hoặc xóa dữ liệu trình duyệt.</p><button class="outline-button" data-export-workspace>Xuất bản sao lưu</button><button class="quiet-button" data-import-workspace>Nhập bản sao lưu</button></div>`;
  }

  function renderTracker() {
    $('#personal-section').innerHTML = `<div class="personal-heading"><div><span class="eyebrow">TỪ CƠ HỘI ĐẾN KHỞI ĐẦU MỚI</span><h2 id="personal-title">Hành trình ứng tuyển của bạn</h2><p>${workspace.applications.length} công việc đang được bạn theo dõi. Chọn trạng thái để cập nhật từng bước.</p></div><button class="search-button" data-new-application>Thêm công việc ${icon('edit')}</button></div>${backupTools()}
      <div class="application-board">${stages.map((stage) => {
        const apps = workspace.applications.filter((app) => app.stage === stage.id).sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
        return `<section class="application-column" aria-labelledby="stage-${stage.id}"><h3 id="stage-${stage.id}">${stage.label}<span>${apps.length}</span></h3>${apps.length ? apps.map((app) => {
          const job = snapshot.jobs.find((item) => item.id === app.jobId);
          const availability = app.jobId && (!job || !isJobActive(job)) ? '<p class="availability-note">Chưa xác nhận còn tuyển</p>' : '';
          return `<article class="application-card"><span class="application-company">${escape(app.company)}</span><h4><button data-edit-application="${escape(app.id)}">${escape(app.title)}</button></h4>${availability}${app.appliedAt ? `<p>Ứng tuyển: ${escape(app.appliedAt)}</p>` : ''}${app.notes ? `<p class="application-notes">${escape(app.notes)}</p>` : ''}<label class="sr-only" for="stage-select-${escape(app.id)}">Trạng thái ${escape(app.title)}</label><select id="stage-select-${escape(app.id)}" data-app-stage="${escape(app.id)}">${stages.map((item) => `<option value="${item.id}" ${item.id === stage.id ? 'selected' : ''}>${item.label}</option>`).join('')}</select><div class="application-links"><button data-edit-application="${escape(app.id)}">Ghi chú & CV ${icon('edit')}</button><a href="${escape(app.url)}" target="_blank" rel="noopener noreferrer" aria-label="${escape(`Mở tin ${app.title}`)}">Tin gốc ${icon('arrow-up-right')}</a></div></article>`;
        }).join('') : '<div class="column-empty">Một bước mới đang chờ.</div>'}</section>`;
      }).join('')}</div>`;
  }

  function describeFilters(filters) {
    return [filters.query && `“${filters.query}”`, categories.find((category) => category.id === filters.category)?.label,
      eligibilityLabels[filters.eligibility], levelLabels[filters.level], employmentLabels[filters.employment], filters.skill,
      timezoneLabels[filters.timezone], filters.posted && `${filters.posted} ngày qua`, filters.salary && 'Có công bố lương'].filter(Boolean).join(' · ') || 'Tất cả việc đang tuyển';
  }

  function renderAlerts() {
    $('#personal-section').innerHTML = `<div class="personal-heading"><div><span class="eyebrow">CƠ HỘI HỢP VỚI BẠN</span><h2 id="personal-title">Tìm kiếm đã lưu</h2><p>Tin mới là công việc phù hợp mà bạn chưa xem trong tìm kiếm này.</p></div><button class="search-button" data-find-jobs>Khám phá việc làm ${icon('arrow-right')}</button></div><div class="alert-explanation">${icon('info')}Đếm tin mới khi mở trang hoặc sau khi dữ liệu được cập nhật. Danh sách đồng bộ mỗi 6 giờ; không cần đăng nhập và không gửi email.</div>${backupTools()}
      ${workspace.searches.length ? `<div class="saved-search-grid">${workspace.searches.map((search) => {
        const count = unseenJobs(snapshot.jobs, search).length;
        const total = filterJobs(snapshot.jobs, search.filters).length;
        return `<article class="saved-search-card"><div class="saved-search-top">${icon('search')}<span class="new-count">${count} tin mới</span></div><h3>${escape(search.name)}</h3><p>${escape(describeFilters(search.filters))}</p><span class="personal-note">${total} tin phù hợp · Xem gần nhất: ${escape(formatDate(search.lastSeenAt))} UTC+7</span><div class="saved-search-actions"><button class="outline-button" data-open-search="${escape(search.id)}">Xem ${count ? 'tin mới' : 'kết quả'} ${icon('arrow-right')}</button><button class="quiet-button" data-seen-search="${escape(search.id)}">Đánh dấu đã xem</button><button class="icon-button" data-delete-search="${escape(search.id)}" aria-label="${escape(`Xóa tìm kiếm ${search.name}`)}">${icon('x')}</button></div></article>`;
      }).join('')}</div>` : `<div class="empty-state">${icon('bookmark')}<h3>Để cơ hội phù hợp tìm đến bạn.</h3><p>Chọn kỹ năng và điều kiện trong Việc đang tuyển, rồi bấm “Lưu tìm kiếm”. Lần sau, tin mới phù hợp sẽ được đếm tại đây.</p><button data-find-jobs>Bắt đầu tìm việc ${icon('arrow-right')}</button></div>`}`;
  }

  function saveSearch() {
    const state = getState();
    const filters = Object.fromEntries(['query', 'category', 'sort', ...Object.keys(jobFilterDefaults)].map((name) => [name, state[name] || '']));
    const duplicate = workspace.searches.find((search) => searchSignature(search.filters) === searchSignature(filters));
    if (duplicate) { notify('Bộ lọc này đã có trong Tìm kiếm đã lưu.', 'info'); navigate('alerts'); return; }
    if (workspace.searches.length >= 100) { notify('Bạn đã lưu 100 tìm kiếm. Xóa bớt trước khi thêm mới.', 'info'); return; }
    $('#search-dialog').innerHTML = `${dialogHeader('Lưu tìm kiếm của bạn', 'search-dialog', 'search-dialog-title')}<p class="personal-note">${escape(describeFilters(filters))}</p><form id="saved-search-form"><label>Tên tìm kiếm<input name="name" required maxlength="100" value="${escape((filters.query || filters.skill || 'Cơ hội remote') + (filters.eligibility === 'yes' ? ' · từ Việt Nam' : ''))}" /></label><p class="personal-note">Tin đang có sẽ được đánh dấu đã xem. Những tin mới khớp bộ lọc sẽ xuất hiện trong Tìm kiếm đã lưu khi bạn quay lại.</p><button class="search-button" type="submit">Lưu tìm kiếm ${icon('bookmark')}</button></form>`;
    $('#saved-search-form').addEventListener('submit', (event) => {
      event.preventDefault();
      const name = new FormData(event.target).get('name').trim();
      if (!name) return;
      const search = markSearchSeen({ id: id(), name, filters, seenIds: [] }, snapshot.jobs);
      if (persist({ ...workspace, searches: [...workspace.searches, search] })) { $('#search-dialog').close(); notify('Đã lưu tìm kiếm. Tin mới sẽ được đếm khi bạn quay lại.'); refresh(); }
    });
    $('#search-dialog').showModal();
  }

  function exportWorkspace() {
    const url = URL.createObjectURL(new Blob([JSON.stringify({ ...workspace, exportedAt: new Date().toISOString() }, null, 2)], { type: 'application/json' }));
    const anchor = document.createElement('a'); anchor.href = url; anchor.download = `remote-atlas-${localDay()}.json`; anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    notify('Đã xuất bản sao lưu hồ sơ và tìm kiếm.');
  }

  $('#workspace-import').addEventListener('change', async (event) => {
    const file = event.target.files[0]; event.target.value = '';
    if (!file) return;
    try {
      if (file.size > 5 * 1024 * 1024) throw new Error('Tệp sao lưu cần nhỏ hơn 5 MB.');
      pendingImport = validateWorkspace(JSON.parse(await file.text()));
      $('#import-dialog').innerHTML = `${dialogHeader('Nhập bản sao lưu', 'import-dialog', 'import-dialog-title')}<p>Tệp có ${pendingImport.applications.length} hồ sơ và ${pendingImport.searches.length} tìm kiếm. Dữ liệu có mã trùng sẽ được giữ theo bản đang có trên trình duyệt.</p><button class="search-button" data-confirm-import>Gộp vào dữ liệu hiện tại ${icon('check')}</button>`;
      $('#import-dialog').showModal();
    } catch (error) { notify(error.message || 'Không đọc được tệp sao lưu.', 'info'); }
  });

  document.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.dataset.closeDialog) $(`#${button.dataset.closeDialog}`).close();
    if (button.dataset.jobDetail) openJob(button.dataset.jobDetail);
    if (button.dataset.jobTrack) trackJob(button.dataset.jobTrack);
    if (button.dataset.editApplication) openApplication(button.dataset.editApplication);
    if (button.hasAttribute('data-new-application')) openApplication();
    if (button.hasAttribute('data-export-workspace')) exportWorkspace();
    if (button.hasAttribute('data-import-workspace')) $('#workspace-import').click();
    if (button.hasAttribute('data-confirm-import') && pendingImport) {
      const appIds = new Set(workspace.applications.map((app) => app.id));
      const searchIds = new Set(workspace.searches.map((search) => search.id));
      const next = { version: 1, applications: [...workspace.applications, ...pendingImport.applications.filter((app) => !appIds.has(app.id))], searches: [...workspace.searches, ...pendingImport.searches.filter((search) => !searchIds.has(search.id))] };
      try {
        const validated = validateWorkspace(next);
        if (persist(validated)) { pendingImport = null; $('#import-dialog').close(); notify('Đã gộp dữ liệu từ bản sao lưu.'); refresh(); }
      } catch (error) { notify(error.message, 'info'); }
    }
    if (button.hasAttribute('data-find-jobs')) navigate('openings');
    if (button.hasAttribute('data-exit-new')) { newOnly = null; refresh(); }
    if (button.dataset.openSearch) {
      const search = workspace.searches.find((item) => item.id === button.dataset.openSearch);
      if (!search) return;
      const unseen = unseenJobs(snapshot.jobs, search);
      newOnly = unseen.length ? { id: search.id, ids: new Set(unseen.map((job) => job.id)) } : null;
      if (!persist({ ...workspace, searches: workspace.searches.map((item) => item.id === search.id ? markSearchSeen(item, snapshot.jobs) : item) })) return;
      updateState({ scope: 'openings', query: '', category: '', region: '', type: '', ...jobFilterDefaults, ...search.filters }, true);
    }
    if (button.dataset.seenSearch) {
      if (persist({ ...workspace, searches: workspace.searches.map((search) => search.id === button.dataset.seenSearch ? markSearchSeen(search, snapshot.jobs) : search) })) { notify('Đã đánh dấu các tin hiện tại là đã xem.'); refresh(); }
    }
    if (button.dataset.deleteSearch) {
      if (button.dataset.confirm !== 'yes') { button.dataset.confirm = 'yes'; button.innerHTML = icon('check'); button.setAttribute('aria-label', 'Xác nhận xóa tìm kiếm'); notify('Bấm dấu xác nhận để xóa tìm kiếm.', 'info'); }
      else if (persist({ ...workspace, searches: workspace.searches.filter((search) => search.id !== button.dataset.deleteSearch) })) { notify('Đã xóa tìm kiếm.'); refresh(); }
    }
    if (button.hasAttribute('data-retry-jobs')) location.reload();
  });
  document.addEventListener('change', (event) => {
    const appId = event.target.dataset.appStage;
    if (!appId) return;
    const stage = event.target.value;
    if (!stages.some((item) => item.id === stage)) return;
    const applications = workspace.applications.map((app) => app.id === appId ? { ...app, stage, appliedAt: app.appliedAt || (['applied', 'interview', 'offer'].includes(stage) ? localDay() : ''), updatedAt: new Date().toISOString() } : app);
    if (persist({ ...workspace, applications })) { refresh(); notify(`Đã chuyển sang ${stages.find((item) => item.id === stage).label}.`); }
    else refresh();
  });
  for (const name of ['eligibility', 'skill', 'level', 'employment', 'timezone', 'posted']) $(`#${name}-filter`).addEventListener('change', (event) => { newOnly = null; updateState({ [name]: event.target.value }); });
  $('#salary-filter').addEventListener('change', (event) => { newOnly = null; updateState({ salary: event.target.checked ? 'yes' : '' }); });
  $('#save-search').addEventListener('click', saveSearch);
  window.addEventListener('storage', (event) => {
    if (event.key !== key && event.key !== null) return;
    try { workspace = event.newValue ? validateWorkspace(JSON.parse(event.newValue)) : { version: 1, applications: [], searches: [] }; refresh(); }
    catch { notify('Bản dữ liệu từ tab khác chưa hợp lệ. Dữ liệu hiện tại được giữ lại.', 'info'); }
  });

  return {
    async load() {
      try {
        const response = await fetch(new URL('./jobs.json', import.meta.url), { cache: 'no-cache' });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await response.json();
        if (!Array.isArray(data.jobs) || data.version !== 1) throw new Error('Invalid jobs snapshot');
        snapshot = { ...data, jobs: data.jobs.filter((job) => safeWebUrl(job.url) && job.title && job.company && Array.isArray(job.skills) && Array.isArray(job.categories) && Array.isArray(job.employment) && ['yes', 'no', 'unknown'].includes(job.vietnam?.status)).map((job) => ({ ...job, searchText: normalize(`${job.title} ${job.company} ${job.location} ${job.description} ${job.skills.join(' ')}`) })) };
        loadError = false;
      } catch (error) { console.error('Unable to load vacancies:', error); loadError = true; }
    },
    renderOpenings, fillFilters,
    renderPersonal(scope) { if (scope === 'tracker') renderTracker(); else renderAlerts(); },
    updateCounts() {
      $('#openings-count').textContent = snapshot.jobs.filter((job) => isJobActive(job)).length;
      $('#tracker-count').textContent = workspace.applications.length;
      const unseen = workspace.searches.reduce((total, search) => total + unseenJobs(snapshot.jobs, search).length, 0);
      $('#alerts-count').textContent = unseen ? `${unseen} mới` : workspace.searches.length;
    },
    clearNewOnly() { newOnly = null; },
    countByCategory(state) { return matches({ ...state, category: '' }).length; },
  };
}
