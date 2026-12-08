import { toMarkdown } from '../core/recordMarkdown.js';
export { toMarkdown };

const STORAGE_KEY = 'shicao.records';

/**
 * 儲存紀錄（優先呼叫 API，失敗時降級至 localStorage）
 */
export async function saveRecord(record) {
  const md = toMarkdown(record);
  const payload = { ...record, markdown: md };

  try {
    const res = await fetch('./api/records', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      const data = await res.json();
      return { ok: true, id: data.id, source: 'fs' };
    }
  } catch (err) {
    console.warn('API save failed, falling back to localStorage:', err);
  }

  // Fallback to localStorage
  try {
    return await withLocalWrite(() => {
      const records = getLocalRecords();
      const base = record.id || generateId();
      let id = base;
      let suffix = 1;
      while (records.some(item => item.id === id)) id = base + '-' + suffix++;
      records.unshift({ ...payload, id });
      localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
      return { ok: true, id, source: 'local' };
    });
  } catch (err) {
    console.error('LocalStorage save failed:', err);
    return { ok: false, error: err.message };
  }
}

/**
 * 列出歷史紀錄
 */
export async function listRecords() {
  const local = getLocalRecords().map(record => ({ ...record, source: 'local' }));
  try {
    const res = await fetch('./api/records', { cache: 'no-store' });
    if (res.ok) {
      const remote = (await res.json()).map(record => ({ ...record, source: 'fs' }));
      const records = [...remote, ...local].sort((a, b) => (b.startedAt || '').localeCompare(a.startedAt || ''));
      return { records, source: local.length ? (remote.length ? 'mixed' : 'local') : 'fs' };
    }
  } catch {
    // 服務離線時仍可調閱瀏覽器內的紀錄。
  }
  return { records: local, source: 'local' };
}

export async function getRecord(id, source) {
  if (source !== 'local') {
    try {
      const res = await fetch('./api/records/' + encodeURIComponent(id), { cache: 'no-store' });
      if (res.ok) return await res.json();
      if (source === 'fs' && res.status !== 404) throw new Error('無法讀取卜卦紀錄。');
    } catch (error) {
      if (source === 'fs') throw error;
      // 未指定來源的舊呼叫端可沿用本機備援。
    }
    if (source === 'fs') return null;
  }
  return getLocalRecords().find(record => record.id === id) || null;
}

function withLocalWrite(operation) {
  return navigator.locks ? navigator.locks.request(STORAGE_KEY, operation) : operation();
}

export function saveLocalReading(id, provider, previousRevision, entry) {
  return withLocalWrite(() => {
    const records = getLocalRecords();
    const record = records.find(item => item.id === id);
    if (!record) throw new Error('找不到要儲存解卦的本機紀錄。');
    if ((record.readings?.[provider]?.revision ?? null) !== previousRevision) {
      throw new Error('這筆卦解已更新，請查看最新內容。');
    }
    record.readings = { ...record.readings, [provider]: entry };
    record.markdown = toMarkdown(record);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
    return record;
  });
}

/**
 * 更新紀錄（例如修改所問之事）
 */
export async function updateRecord(id, updates) {
  const existing = await getRecord(id);
  if (!existing) return { ok: false, error: 'Record not found' };

  const merged = { ...existing, ...updates };
  merged.markdown = toMarkdown(merged);

  try {
    const res = await fetch(`./api/records/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(merged),
    });
    if (res.ok) {
      return { ok: true, source: 'fs' };
    }
  } catch (err) {
    console.warn('API update failed, fallback to local:', err);
  }

  return withLocalWrite(() => {
    const local = getLocalRecords();
    const current = local.find(record => record.id === id);
    if (!current) return { ok: false, error: 'Not found in localStorage' };
    const readings = current.readings;
    Object.assign(current, updates, { id, readings });
    current.markdown = toMarkdown(current);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(local));
    return { ok: true, source: 'local' };
  });
}

/**
 * 刪除紀錄
 */
export async function deleteRecord(id, source) {
  if (source !== 'local') {
    try {
    const res = await fetch('./api/records/' + encodeURIComponent(id), { method: 'DELETE' });
      if (res.ok) return { ok: true, source: 'fs' };
    } catch (err) {
      console.warn('API delete failed:', err);
    }
  }

  if (source === 'fs') return { ok: false, error: '無法刪除這筆檔案紀錄。' };
  return withLocalWrite(() => {
    const next = getLocalRecords().filter(record => record.id !== id);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    return { ok: true, source: 'local' };
  });
}

/**
 * 下載檔案至瀏覽器本機
 */
export function downloadFile(content, filename, mimeType = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function getLocalRecords() {
  try {
    const s = localStorage.getItem(STORAGE_KEY);
    return s ? JSON.parse(s) : [];
  } catch {
    return [];
  }
}

function generateId() {
  const now = new Date();
  const pad = n => String(n).padStart(2, '0');
  const d = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}`;
  const t = `${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  return `${d}-${t}`;
}
