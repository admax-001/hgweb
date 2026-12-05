const loginPanel = document.querySelector('#login-panel');
const dashboard = document.querySelector('#dashboard');
const loginError = document.querySelector('#login-error');
const contentForm = document.querySelector('#content-form');
const contentError = document.querySelector('#content-error');
const itemList = document.querySelector('#item-list');
const tabDefinitions = {
  announcements: {
    title: '公告',
    fields: [
      ['title', '公告标题', 'text', true],
      ['body', '公告内容', 'textarea', true],
      ['href', '跳转链接（可选）', 'url', false],
      ['sort_order', '排序（数字越小越靠前）', 'number', false],
      ['is_enabled', '公开显示', 'checkbox', false]
    ],
    summary: (item) => item.body
  },
  tags: {
    title: '自定义标签',
    fields: [
      ['name', '标签文字', 'text', true],
      ['category', '分组名称', 'text', false],
      ['query', '搜索关键词（留空则使用标签文字）', 'text', false],
      ['is_enabled', '公开显示', 'checkbox', false]
    ],
    summary: (item) => item.category || item.query
  },
  links: {
    title: '站点链接',
    fields: [
      ['title', '链接名称', 'text', true],
      ['url', 'URL（仅限 http/https）', 'url', true],
      ['description', '说明', 'textarea', false],
      ['sort_order', '排序（数字越小越靠前）', 'number', false],
      ['is_enabled', '公开显示', 'checkbox', false]
    ],
    summary: (item) => item.url
  },
  videos: {
    title: '本地视频目录',
    fields: [
      ['title', '视频名称', 'text', true],
      ['url', '视频或播放清单 URL（仅限 http/https）', 'url', true],
      ['cover', '封面 URL（可选）', 'url', false],
      ['description', '说明', 'textarea', false],
      ['tags', '标签（逗号分隔）', 'text', false],
      ['is_enabled', '公开显示', 'checkbox', false]
    ],
    summary: (item) => item.url
  }
};
let currentKind = 'announcements';
let currentItems = [];
let editingId = '';

async function api(path, options = {}) {
  const response = await fetch(path, {
    credentials: 'same-origin',
    headers: options.body ? { 'content-type': 'application/json' } : {},
    ...options
  });
  let payload = {};
  try { payload = await response.json(); }
  catch (error) {
    if (response.ok) throw new Error('Server returned an invalid response');
  }
  if (!response.ok) throw new Error(payload.error || `Request failed (${response.status})`);
  return payload;
}

function showPanel(authenticated) {
  loginPanel.hidden = authenticated;
  dashboard.hidden = !authenticated;
  document.querySelector('#logout').hidden = !authenticated;
}

function setActiveTab(tab) {
  document.querySelectorAll('.tabs [data-tab]').forEach((button) => {
    button.classList.toggle('active', button.dataset.tab === tab);
  });
  document.querySelectorAll('.tab-panel').forEach((panel) => { panel.hidden = panel.id !== `tab-${tab}`; });
  if (tab !== 'overview') selectKind(tab);
}

function makeField([name, labelText, type, required], value) {
  const label = document.createElement('label');
  label.append(document.createTextNode(labelText));
  const input = type === 'textarea' ? document.createElement('textarea') : document.createElement('input');
  input.name = name;
  input.required = required;
  if (type !== 'textarea') input.type = type === 'checkbox' ? 'checkbox' : type;
  if (type === 'checkbox') {
    input.checked = value === undefined ? true : Boolean(value);
    label.className = 'check-label';
    label.prepend(input);
  } else {
    if (Array.isArray(value)) input.value = value.join(', ');
    else if (value !== undefined && value !== null) input.value = String(value);
    label.append(input);
  }
  return label;
}

function renderEditor(item = null) {
  editingId = item ? item.id : '';
  contentError.textContent = '';
  const definition = tabDefinitions[currentKind];
  document.querySelector('#editor-title').textContent = `${editingId ? '编辑' : '新增'}${definition.title}`;
  contentForm.replaceChildren();
  definition.fields.forEach((field) => contentForm.append(makeField(field, item && item[field[0]])));
  const save = document.createElement('button');
  save.type = 'submit';
  save.className = 'button primary';
  save.textContent = editingId ? '保存修改' : '添加';
  contentForm.append(save);
}

function renderItems() {
  itemList.replaceChildren();
  if (!currentItems.length) {
    const empty = document.createElement('p');
    empty.className = 'empty';
    empty.textContent = '暂无内容';
    itemList.append(empty);
    return;
  }
  const definition = tabDefinitions[currentKind];
  currentItems.forEach((item) => {
    const row = document.createElement('article');
    row.className = 'item-row';
    const copy = document.createElement('div');
    copy.className = 'item-copy';
    const title = document.createElement('strong');
    title.textContent = item.title || item.name || '未命名';
    const summary = document.createElement('span');
    summary.textContent = (definition.summary(item) || '') + (item.is_enabled ? '' : ' · 已停用');
    copy.append(title, summary);

    const actions = document.createElement('div');
    actions.className = 'item-actions';
    const edit = document.createElement('button');
    edit.type = 'button';
    edit.className = 'button secondary';
    edit.textContent = '编辑';
    edit.addEventListener('click', () => renderEditor(item));
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'button danger';
    remove.textContent = '删除';
    remove.addEventListener('click', async () => {
      if (!confirm(`确定删除“${title.textContent}”吗？`)) return;
      try {
        await api(`/api/admin/${currentKind}/${encodeURIComponent(item.id)}`, { method: 'DELETE' });
        await loadItems();
        if (editingId === item.id) renderEditor();
      } catch (error) { contentError.textContent = error.message; }
    });
    actions.append(edit, remove);
    row.append(copy, actions);
    itemList.append(row);
  });
}

async function loadItems() {
  const result = await api(`/api/admin/${currentKind}`);
  currentItems = result.items || [];
  renderItems();
}

async function selectKind(kind) {
  if (!tabDefinitions[kind]) return;
  currentKind = kind;
  document.querySelector('#list-title').textContent = `${tabDefinitions[kind].title}列表`;
  renderEditor();
  try { await loadItems(); }
  catch (error) {
    contentError.textContent = error.message;
    itemList.replaceChildren();
  }
}

function renderStatus(status) {
  const container = document.querySelector('#status-result');
  container.replaceChildren();
  [['Worker API', status.worker?.status || 'unknown'], ['源站 API', status.upstream?.ok ? `正常 · HTTP ${status.upstream.status}` : `异常 · ${status.upstream?.error || status.upstream?.status || 'unknown'}`], ['响应时间', `${status.upstream?.latency_ms ?? '-'} ms`]].forEach(([titleText, valueText]) => {
    const card = document.createElement('article');
    card.className = 'status-card';
    const title = document.createElement('strong');
    title.textContent = titleText;
    const value = document.createElement('span');
    value.textContent = valueText;
    card.append(title, value);
    container.append(card);
  });
}

async function refreshOverview() {
  const [status, stats] = await Promise.all([
    api('/api/admin/status'),
    api('/api/admin/stats')
  ]);
  renderStatus(status);
  const rows = document.querySelector('#stats-rows');
  rows.replaceChildren();
  if (!stats.items.length) {
    const row = document.createElement('tr');
    const cell = document.createElement('td');
    cell.colSpan = 3;
    cell.textContent = '暂无统计数据；只统计此 Worker 收到的请求。';
    row.append(cell);
    rows.append(row);
    return;
  }
  stats.items.forEach((item) => {
    const row = document.createElement('tr');
    [item.day, item.route, item.request_count].forEach((value) => {
      const cell = document.createElement('td');
      cell.textContent = String(value);
      row.append(cell);
    });
    rows.append(row);
  });
}

document.querySelectorAll('.tabs [data-tab]').forEach((button) => {
  button.addEventListener('click', () => setActiveTab(button.dataset.tab));
});

document.querySelector('#login-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  loginError.textContent = '';
  const form = new FormData(event.currentTarget);
  try {
    await api('/api/admin/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username: form.get('username'), password: form.get('password') })
    });
    showPanel(true);
    try { await refreshOverview(); }
    catch (error) { document.querySelector('#status-result').textContent = error.message; }
  } catch (error) {
    loginError.textContent = error.message;
  }
});

document.querySelector('#logout').addEventListener('click', async () => {
  try { await api('/api/admin/auth/logout', { method: 'POST' }); }
  finally { showPanel(false); }
});

document.querySelector('#refresh-status').addEventListener('click', async () => {
  const button = document.querySelector('#refresh-status');
  button.disabled = true;
  try { await refreshOverview(); }
  catch (error) { document.querySelector('#status-result').textContent = error.message; }
  finally { button.disabled = false; }
});

document.querySelector('#new-item').addEventListener('click', () => renderEditor());

contentForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  contentError.textContent = '';
  const form = new FormData(contentForm);
  const item = {};
  tabDefinitions[currentKind].fields.forEach(([name, , type]) => {
    item[name] = type === 'checkbox' ? form.has(name) : form.get(name);
  });
  if (currentKind === 'videos') item.tags = String(item.tags || '').split(/[,，]/).map((tag) => tag.trim()).filter(Boolean);
  const save = contentForm.querySelector('button[type="submit"]');
  save.disabled = true;
  try {
    if (editingId) {
      await api(`/api/admin/${currentKind}/${encodeURIComponent(editingId)}`, { method: 'PUT', body: JSON.stringify(item) });
    } else {
      await api(`/api/admin/${currentKind}`, { method: 'POST', body: JSON.stringify(item) });
    }
    await loadItems();
    renderEditor();
  } catch (error) { contentError.textContent = error.message; }
  finally { save.disabled = false; }
});

try {
  await api('/api/admin/auth/me');
  showPanel(true);
  await refreshOverview();
} catch {
  showPanel(false);
}
