/**
 * Saves text as a JSON file through the browser's usual download.
 *
 * Reason: a link download works in every browser, unlike the newer file-saving dialog.
 * @example downloadFile('calendar-notes-2026-12-10.json', text)
 */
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
