export function downloadText(filename, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// Turns a questions array into a readable .txt
export function questionsToText(items) {
  return items
    .map((it, i) => {
      let s = `${i + 1}. ${it.q}\n`;
      if (Array.isArray(it.options)) {
        s += it.options.map((o, j) => `   ${'ABCD'[j]}) ${o}`).join('\n') + '\n';
        s += `   Answer: ${it.answer}\n`;
      } else {
        s += `   Answer: ${it.answer}\n`;
      }
      return s;
    })
    .join('\n');
}
