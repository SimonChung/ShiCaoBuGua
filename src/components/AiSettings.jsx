import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { aiRequest } from '../services/ai.js';
import { aiProviders } from '../core/aiProviders.js';

export function AiSettings({ onClose, initialProvider }) {
  const [providerId, setProviderId] = useState(initialProvider || aiProviders[0].id);
  const provider = aiProviders.find(item => item.id === providerId);
  return <SettingsDialog key={providerId} provider={provider} onSelect={setProviderId} onClose={onClose} />;
}

function SettingsDialog({ provider, onSelect, onClose }) {
  const dialog = useRef(null);
  const [key, setKey] = useState('');
  const [savedKey, setSavedKey] = useState(null);
  const [model, setModel] = useState(provider.models[0].id);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');

  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    const controller = new AbortController();
    aiRequest(provider.id, 'settings/key', { method: 'POST', signal: controller.signal })
      .then(({ apiKey, model }) => {
        if (controller.signal.aborted) return;
        setKey(apiKey);
        setSavedKey(apiKey);
        setModel(model);
      })
      .catch(error => { if (!controller.signal.aborted) setMessage(error.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => { controller.abort(); element.close(); };
  }, [provider.id]);

  const canSave = !busy && !loading && savedKey !== null && (!savedKey || Boolean(key.trim()));

  async function update(method) {
    setBusy(true);
    setMessage('');
    try {
      const body = method === 'PUT' ? { model } : undefined;
      const nextKey = method === 'PUT' ? key.trim() : '';
      if (body && nextKey !== savedKey) body.apiKey = nextKey;
      const result = await aiRequest(provider.id, 'settings', { method, body });
      setModel(result.model);
      setSavedKey(nextKey);
      setKey(nextKey);
      setMessage(method === 'PUT' ? '已儲存設定。' : '已移除 API Key。');
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog ref={dialog} aria-labelledby="ai-settings-title"
      onCancel={event => { event.preventDefault(); if (!busy) onClose(); }}
      onKeyDown={event => { if (event.key === 'Escape') event.stopPropagation(); }}
      className="fixed inset-0 m-auto w-[min(26rem,calc(100%-2rem))] rounded-xl border border-ink-600 bg-ink-900 p-5 text-paper shadow-2xl backdrop:bg-black/65">
      <div className="mb-4 flex items-center justify-between">
        <h2 id="ai-settings-title" className="text-lg font-serif font-bold text-gold">模型金鑰設定</h2>
        <button type="button" aria-label="關閉設定" disabled={busy} onClick={onClose} className="cursor-pointer p-1 text-muted hover:text-paper"><X size={18} /></button>
      </div>
      {aiProviders.length > 1 && (
        <select aria-label="模型供應商" value={provider.id} disabled={busy} onChange={event => onSelect(event.target.value)}>
          {aiProviders.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      )}
      <form onSubmit={event => { event.preventDefault(); if (canSave) update('PUT'); }} className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="provider-key" className="text-sm font-medium">{provider.keyLabel}</label>
          {savedKey !== null && <span className="text-xs text-muted">{savedKey ? '已設定' : '尚未設定'}</span>}
        </div>
        <input id="provider-key" type="text" autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} autoFocus
          value={key} onChange={event => { setKey(event.target.value); setMessage(''); }} readOnly={loading} disabled={busy}
          placeholder={'貼上 ' + provider.name + ' API Key'}
          className="w-full rounded-lg border border-ink-600 bg-ink-950 px-3 py-2 text-sm focus:outline-gold" />
        <div className="space-y-1">
          <label htmlFor="reading-model" className="block text-sm font-medium">解卦模型</label>
          <select id="reading-model" value={model} disabled={busy || loading}
            onChange={event => { setModel(event.target.value); setMessage(''); }}
            className="w-full rounded-lg border border-ink-600 bg-ink-950 px-3 py-2 text-sm focus:outline-gold">
            {provider.models.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </div>
        <p className="text-xs leading-relaxed text-muted">金鑰與模型儲存在本機服務。按「{provider.name} 解卦」或「重新解卦」時，才會將該卦的問題與經文送往 {provider.recipient}。</p>
        <p role="status" className="text-sm text-paper">{message}</p>
        <div className="flex items-center justify-end gap-4">
          {savedKey && <button type="button" disabled={busy} onClick={() => update('DELETE')} className="mr-auto cursor-pointer text-sm text-muted underline">移除金鑰</button>}
          <button type="submit" disabled={!canSave} className="rounded-lg bg-gold px-4 py-2 text-sm font-medium text-ink-950 cursor-pointer disabled:opacity-50">儲存設定</button>
        </div>
      </form>
    </dialog>
  );
}
