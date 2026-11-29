export const aiProviders = [
  { id: 'gemini', name: 'Gemini', keyLabel: 'GEMINI_API_KEY', recipient: 'Google' },
];

export function readingMarkdown(readings = {}) {
  return Object.entries(readings).map(([id, entry]) => {
    const name = aiProviders.find(provider => provider.id === id)?.name || id;
    return `## ${name} 卦解\n\n${entry.text}\n\n`;
  }).join('');
}
