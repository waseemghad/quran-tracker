// Turning numbers into the short phrases shown on screen.

/** [1, 2, 3, 7, 9, 10] → "1–3, 7, 9–10" */
export function formatPageRanges(pages: number[]): string {
  const sorted = [...new Set(pages)].sort((a, b) => a - b);
  const parts: string[] = [];
  let start = sorted[0];
  for (let index = 0; index < sorted.length; index++) {
    const page = sorted[index];
    const next = sorted[index + 1];
    if (next !== page + 1) {
      parts.push(start === page ? `${page}` : `${start}–${page}`);
      start = next;
    }
  }
  return parts.join(', ');
}

/** "Page 12" or "Pages 1–3, 7" */
export function describePages(pages: number[]): string {
  if (pages.length === 0) return 'No pages';
  return `${pages.length === 1 ? 'Page' : 'Pages'} ${formatPageRanges(pages)}`;
}
