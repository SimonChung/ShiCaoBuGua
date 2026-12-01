import React, { useEffect, useRef, useState } from 'react';
import { ExternalLink, Sparkles } from 'lucide-react';
import { buildReadingPrompt } from '../core/readingPrompt.js';
import { generateSavedReading } from '../services/ai.js';
import { aiProviders } from '../core/aiProviders.js';
import { formatDateTime } from '../utils/format.js';

const chatGPT = { name: 'ChatGPT', url: 'https://chatgpt.com/' };

export function ReadingAiButtons({ record, source, onOpenSettings }) {
  const prompt = buildReadingPrompt(record);
  const [result, setResult] = useState(null);
  const [canPrefill, setCanPrefill] = useState(false);
  const group = useRef(null);
  const [busy, setBusy] = useState(null);
  const [failure, setFailure] = useState(null);

  useEffect(() => {
    const element = group.current;
    const check = () => setCanPrefill(!document.dispatchEvent(new Event('shicao:probe', { cancelable: true })));
    const failed = event => {
      if (event.target.dataset.shicaoProvider === chatGPT.name) setResult({ state: 'failed', provider: chatGPT });
    };
    check();
    window.addEventListener('focus', check);
    element.addEventListener('shicao:open-failed', failed);
    return () => {
      window.removeEventListener('focus', check);
      element.removeEventListener('shicao:open-failed', failed);
    };
  }, []);

  async function interpret(provider) {
    setBusy(provider.id);
    setFailure(null);
    try {
      await generateSavedReading(record, source, provider);
    } catch (error) {
      setFailure({ message: error.message, settings: [409, 422].includes(error.status) && provider.id });
    } finally {
      setBusy(null);
    }
  }

  async function copyAndOpen(provider, event) {
    if (canPrefill && event.defaultPrevented) {
      setResult({ state: 'prefill', provider });
      return;
    }
    setResult({ state: 'copying', provider });
    let tab;
    try {
      // 在同一次點擊中開始複製並取得新分頁，剪貼簿成功後才前往 AI 網站。
      const copied = navigator.clipboard.writeText(prompt);
      tab = window.open('about:blank', '_blank');
      if (tab) tab.opener = null;
      await copied;
    } catch {
      tab?.close();
      setResult({ state: 'manual', provider });
      return;
    }

    if (!tab || tab.closed) {
      setResult({ state: 'blocked', provider });
      return;
    }
    tab.location.replace(provider.url);
    setResult({ state: 'opened', provider });
  }

  const manual = ['manual', 'failed', 'manualPrompt'].includes(result?.state);
  const blocked = result?.state === 'blocked';
  return (
    <div ref={group} data-shicao-prompt={canPrefill ? prompt : undefined} role="group" aria-label="AI 解卦" className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="mr-1 text-sm font-serif font-bold text-gold">AI 解卦</span>
        {aiProviders.map(provider => (
          <button key={provider.id} type="button" disabled={!record.id || !prompt || Boolean(busy)} onClick={() => interpret(provider)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-gold/60 bg-gold/10 px-3 py-2 text-xs font-medium text-gold hover:bg-gold/20 disabled:opacity-50 cursor-pointer">
            <Sparkles aria-hidden="true" className="size-3.5" />
            {provider.name} {busy === provider.id ? '解卦中…' : record.readings?.[provider.id] ? '重新解卦' : '解卦'}
          </button>
        ))}
          <button
            type="button"
            disabled={!prompt || result?.state === 'copying'}
            data-shicao-provider={chatGPT.name}
            onClick={event => copyAndOpen(chatGPT, event)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-ink-600 bg-ink-800 px-3 py-2 text-xs text-paper hover:border-gold hover:bg-ink-700 disabled:opacity-50 cursor-pointer"
          >
            {canPrefill ? '預填並開啟' : '複製並開啟'} ChatGPT
            <ExternalLink aria-hidden="true" className="size-3.5 text-gold" />
          </button>
      </div>
      <div aria-live="polite">
        {failure && (
          <p className="text-sm text-paper">
            {failure.message}{' '}
            {failure.settings && <button type="button" onClick={() => { setFailure(null); onOpenSettings(failure.settings); }} className="cursor-pointer text-gold underline">開啟設定</button>}
          </p>
        )}
        {Object.entries(record.readings || {}).map(([id, entry]) => (
          <section key={id} className="rounded-lg border-l-2 border-gold/70 bg-ink-950 p-4">
            <h3 className="font-serif font-bold text-gold">{aiProviders.find(p => p.id === id)?.name || id} 卦解</h3>
            <p className="mb-2 text-xs text-muted">已儲存於 {formatDateTime(entry.savedAt)} · {entry.model}</p>
            <p className="whitespace-pre-wrap break-words text-sm leading-7 text-paper">{entry.text}</p>
          </section>
        ))}
      </div>
      <p role="status" className="text-xs text-muted">
        {!prompt && '這筆紀錄缺少完整六爻，無法產生提示詞。'}
        {result?.state === 'prefill' && `請在 ${result.provider.name} 的新分頁確認草稿後送出。`}
        {result?.state === 'copying' && '正在複製提示詞…'}
        {result?.state === 'opened' && `已複製，請到 ${result.provider.name} 的新分頁貼上並送出。`}
        {blocked && '提示詞已複製。請點下方連結開啟新分頁，再貼上送出。'}
        {result?.state === 'manual' && '瀏覽器未允許自動複製。請複製下方提示詞，再開啟新分頁。'}
        {result?.state === 'failed' && '擴充功能未能開啟分頁。請複製下方提示詞，再開啟新分頁。'}
        {result?.state === 'manualPrompt' && '請複製下方提示詞，到 AI 分頁貼上。'}
      </p>
      {result?.state === 'prefill' && (
        <button type="button" className="text-sm text-gold underline cursor-pointer" onClick={() => setResult({ ...result, state: 'manualPrompt' })}>
          手動複製提示詞
        </button>
      )}
      {manual && (
        <textarea
          aria-label="手動複製解卦提示詞" readOnly value={prompt} rows={5}
          onFocus={event => event.currentTarget.select()}
          className="w-full rounded border border-ink-600 bg-ink-950 p-2 text-sm text-paper"
        />
      )}
      {(manual || blocked) && (
        <a href={result.provider.url} target="_blank" rel="noopener noreferrer" className="text-sm text-gold underline">
          開啟 {result.provider.name}
        </a>
      )}
    </div>
  );
}
