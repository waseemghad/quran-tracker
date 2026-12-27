/**
 * Runs `work` when asked, but never twice at once. If it is asked for again
 * while busy, it goes once more afterwards, so the latest change is always
 * included. `work` must deal with its own errors.
 */
export function oneAtATime(work: () => Promise<void>): () => Promise<void> {
  let current: Promise<void> | null = null;
  let again = false;

  async function untilDone(): Promise<void> {
    do {
      again = false;
      await work();
    } while (again);
    current = null;
  }

  return () => {
    if (current) again = true;
    else current = untilDone();
    return current;
  };
}
