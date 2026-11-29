import { useEffect, useState } from 'react';
import { getRecord } from '../services/records.js';
import { readingsChanged } from '../services/ai.js';

export function useSavedRecord(id, source) {
  const [snapshot, setSnapshot] = useState(null);
  useEffect(() => {
    if (!id) return;
    let version = 0;
    async function load() {
      const request = ++version;
      try {
        const record = await getRecord(id, source);
        if (request === version) setSnapshot({ id, source, record });
      } catch {
        // 暫時離線時，保留畫面上最近一次成功讀取的紀錄。
      }
    }
    const changed = event => { if (event.detail.id === id && event.detail.source === source) load(); };
    load();
    window.addEventListener(readingsChanged, changed);
    window.addEventListener('focus', load);
    return () => {
      version++;
      window.removeEventListener(readingsChanged, changed);
      window.removeEventListener('focus', load);
    };
  }, [id, source]);
  return snapshot?.id === id && snapshot?.source === source ? snapshot?.record : null;
}
