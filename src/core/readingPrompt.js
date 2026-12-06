import { changedLines, findHexagram, lineLabel, movingPositions, readingGuide, toBinary } from './hexagram.js';
import { getLineName } from './yarrow.js';

export const readingInstruction = '請用繁體中文一次完成這一卦的解讀。依取辭規則白話解釋主要經文，再就所問之事說明卦意。若未填寫問題，僅解釋卦義。以純文字短段落呈現，只輸出解卦正文，不追問、不邀請對談。';

export function buildReadingContext({ question, lines }) {
  if (!Array.isArray(lines) || lines.length !== 6 || !lines.every(v => [6, 7, 8, 9].includes(v))) {
    return '';
  }

  // 用紀錄的六爻還原卦象，舊紀錄也能依相同準則取得完整經文。
  const primary = findHexagram(toBinary(lines));
  const moving = movingPositions(lines);
  const movingLabels = moving.map(position => {
    const value = lines[position - 1];
    return `${lineLabel(position, value)} ${getLineName(value, { includeAlias: false })} (${value})`;
  });
  const changed = moving.length ? findHexagram(toBinary(changedLines(lines))) : null;
  const guide = readingGuide(lines, primary, changed);
  const passages = guide.focus.map(focus => {
    const hex = focus.target === 'changed' ? changed : primary;
    if (focus.type === 'judgment') return focus.label; // 卦辭全文見上方
    const text = focus.type === 'extra' ? hex.extra.text : hex.lines[focus.position - 1].text;
    return `${focus.label}　${text}`;
  });

  return [
    `所問之事：${question?.trim() || '未填寫'}`,
    `六爻（初爻至上爻）：${lines.map(value => `${getLineName(value, { includeAlias: false })}(${value})`).join('、')}`,
    `本卦：第 ${primary.number} 卦 ${primary.fullName}。卦辭：${primary.judgment}`,
    `動爻：${movingLabels.join('、') || '無'}`,
    changed ? `之卦：第 ${changed.number} 卦 ${changed.fullName}。卦辭：${changed.judgment}` : '之卦：無',
    '',
    `取辭規則（朱熹《易學啟蒙》）：${guide.ruleName}。 ${guide.summary}`,
    ...passages,
  ].join('\n');
}

export function buildReadingPrompt(record) {
  const context = buildReadingContext(record);
  return context ? [readingInstruction, context].join('\n\n') : '';
}
