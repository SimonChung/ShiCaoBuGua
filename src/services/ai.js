import { saveLocalReading } from './records.js';

export async function aiRequest(providerId, endpoint, { method = 'GET', body, signal } = {}) {
  let response;
  let data;
  try {
    response = await fetch('./api/' + encodeURIComponent(providerId) + '/' + endpoint, {
      method, signal, cache: 'no-store',
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    data = await response.json();
  } catch {
    throw new Error('無法連線到本機解卦服務。');
  }
  if (!response.ok) {
    const error = new Error(data.error || '模型請求失敗。');
    error.status = response.status;
    throw error;
  }
  return data;
}

const pending = new Map();
export const readingsChanged = 'shicao:readings-changed';

// 成卦頁與歷史抽屜可能同時顯示同一卦。請求跟隨紀錄，離開畫面仍能完成存檔。
export function generateSavedReading(record, source, provider) {
  const key = [source, record.id, provider.id].join('/');
  if (pending.has(key)) return pending.get(key);
  const previousRevision = record.readings?.[provider.id]?.revision ?? null;
  const notify = () => window.dispatchEvent(new CustomEvent(readingsChanged, { detail: { id: record.id, source } }));
  const run = async () => {
    if (source === 'local') {
      const { reading, model } = await aiRequest(provider.id, 'reading', {
        method: 'POST', body: { question: record.question, lines: record.lines },
      });
      await saveLocalReading(record.id, provider.id, previousRevision, {
        text: reading, model, savedAt: new Date().toISOString(), revision: crypto.randomUUID(),
      });
    } else {
      await aiRequest(provider.id, 'reading', { method: 'POST', body: { recordId: record.id, startedAt: record.startedAt, previousRevision } });
    }
  };
  const promise = run().finally(() => { pending.delete(key); notify(); });
  pending.set(key, promise);
  return promise;
}
