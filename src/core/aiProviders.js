export const aiProviders = [
  {
    id: 'gemini', name: 'Gemini', keyLabel: 'GEMINI_API_KEY', recipient: 'Google',
    // 第一項是未設定模型時的預設值。
    models: [
      { id: 'gemini-3.5-flash-lite', name: 'Gemini 3.5 Flash-Lite' },
      { id: 'gemini-4-hydrogen', name: 'Gemini 4 Hydrogen' },
      { id: 'gemini-3.8-flash', name: 'Gemini 3.8 Flash' },
      { id: 'gemini-3.6-flash', name: 'Gemini 3.6 Flash' },
      { id: 'gemini-3.1-flash-lite', name: 'Gemini 3.1 Flash-Lite' },
      { id: 'gemini-3-flash-preview', name: 'Gemini 3 Flash Preview' },
      { id: 'gemma-4-31b-it', name: 'Gemma 4 31B' },
      { id: 'gemma-4-26b-a4b-it', name: 'Gemma 4 26B A4B' },
    ],
  },
];

export function readingMarkdown(readings = {}) {
  return Object.entries(readings).map(([id, entry]) => {
    const name = aiProviders.find(provider => provider.id === id)?.name || id;
    return `## ${name} 卦解\n\n${entry.text}\n\n`;
  }).join('');
}
