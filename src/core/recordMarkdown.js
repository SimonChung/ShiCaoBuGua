import { formatDateTime, formatLinePosition, formatLineSymbol } from '../utils/format.js';
import { getLineName, changeLine } from './yarrow.js';
import { readingGuide } from './hexagram.js';

import { readingMarkdown } from './aiProviders.js';

/**
 * 產生卜卦結果的 Markdown 文本
 */
export function toMarkdown(record) {
  const { question, startedAt, finishedAt, lines = [], changes = [], primary, changed } = record;
  const guide = primary ? readingGuide(lines, primary, changed) : null;

  const linesDesc = ['初爻', '二爻', '三爻', '四爻', '五爻', '上爻'];

  let md = `# 蓍草卜卦紀錄 — ${formatDateTime(startedAt)}\n\n`;
  md += `- **所問之事**：${question || '（未具體填寫）'}\n`;
  md += `- **卜卦時間**：${formatDateTime(startedAt)} ～ ${formatDateTime(finishedAt)}\n\n`;

  // 卦象表格（由上往下展示：上爻到初爻）
  md += `## 卦象\n\n`;
  md += `| 爻位 | 數值與名稱 | 本卦 | 變卦 |\n`;
  md += `|:---:|:---|:---:|:---:|\n`;

  for (let i = 5; i >= 0; i--) {
    const val = lines[i];
    const chVal = changeLine(val);
    const valName = `${val} ${getLineName(val)}`;
    const primSym = formatLineSymbol(val);
    const chSym = changed ? formatLineSymbol(chVal) : primSym;
    md += `| ${linesDesc[i]} | ${valName} | \`${primSym}\` | \`${chSym}\` |\n`;
  }
  md += `\n`;

  // 本卦
  if (primary) {
    md += `## 本卦：第 ${primary.number} 卦 ${primary.fullName}\n\n`;
    md += `> **卦辭**：${primary.judgment}\n\n`;

    // 變爻爻辭
    const movingLines = [];
    lines.forEach((v, idx) => {
      if (v === 6 || v === 9) {
        movingLines.push({ pos: idx + 1, val: v, lineData: primary.lines[idx] });
      }
    });

    if (movingLines.length > 0) {
      md += `### 變爻爻辭\n\n`;
      movingLines.forEach(({ pos, val, lineData }) => {
        const mark = val === 9 ? '○ 老陽' : '✕ 老陰';
        md += `- **${lineData.label}** (${mark})：${lineData.text}\n`;
      });
      md += `\n`;
    }
  }

  // 變卦
  if (changed) {
    md += `## 變卦：第 ${changed.number} 卦 ${changed.fullName}\n\n`;
    md += `> **卦辭**：${changed.judgment}\n\n`;
  } else {
    md += `## 變卦\n\n無變爻，六爻皆不變，故無變卦（以此本卦卦辭全體為主）。\n\n`;
  }

  // 解卦參考
  if (guide) {
    md += `## 解卦參考（朱熹《易學啟蒙》）\n\n`;
    md += `> **${guide.ruleName}**：${guide.summary}\n\n`;
  }

  // 十八變明細
  if (changes && changes.length > 0) {
    md += `## 十八變明細紀錄\n\n`;
    md += `| 爻 | 變 | 蓍數 | 左堆 | 右堆 | 左餘 | 右餘 | 歸奇 | 剩餘 |\n`;
    md += `|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|\n`;
    changes.forEach(c => {
      md += `| ${linesDesc[c.line - 1]} | 第${c.change}變 | ${c.total} | ${c.left} | ${c.right} | ${c.leftRemainder} | ${c.rightRemainder} | ${c.gathered} | ${c.after} |\n`;
    });
    md += `\n`;
  }

  return md + readingMarkdown(record.readings);
}
