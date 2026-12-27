/** Closing the share sheet or the folder window counts as changing my mind, not as something going wrong. */
export function isCancelled(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}

/**
 * Hands a file over: with the share sheet where the browser can share files
 * (on an iPhone it has Save to Files), otherwise as a download.
 */
export async function giveFile(name: string, text: string): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const file = new File([text], name, { type: 'application/json' });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      // Only the file: with a title as well, an iPhone would save the title as a second file.
      await navigator.share({ files: [file] });
      return 'shared';
    } catch (error) {
      if (isCancelled(error)) return 'cancelled';
      // Sharing did not work after all, so download it instead.
    }
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = name;
  link.click();
  URL.revokeObjectURL(link.href);
  return 'downloaded';
}
