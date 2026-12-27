import { describe, expect, it } from 'vitest';
import { oneAtATime } from './oneAtATime';

describe('one at a time', () => {
  it('never overlaps, and goes once more if asked while busy', async () => {
    let running = 0;
    let runs = 0;
    const run = oneAtATime(async () => {
      expect(++running).toBe(1);
      runs++;
      await new Promise((resolve) => setTimeout(resolve, 1));
      running--;
    });
    await Promise.all([run(), run(), run()]);
    expect(runs).toBe(2);
    await run();
    expect(runs).toBe(3);
  });
});
