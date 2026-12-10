// Saves text as a file through the browser's usual download, which works in every browser.
// Use it as: downloadFile('calendar-notes-2026-12-10.json', text)
export const downloadFile = (name: string, text: string): void => {
  const url = URL.createObjectURL(
    new Blob([text], { type: 'application/json' }),
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
};
