import { describe, expect, it } from 'vitest';
import { pagesOfJuz } from '../quran/quran';
import { buildAllPortions, buildLoopPortions, defaultPortionOrder, pagesTakenByOtherPortions, portionBeingMemorised, suggestPortionName } from './portions';
import { customPortion, range } from './testHelpers';

const pagesOfJuzRange = (first: number, last: number) => range(first, last).flatMap((juz) => pagesOfJuz(juz));

describe('long-term portions', () => {
  // Juz 1 to 12, 11 pages of juz 23, and juz 27 to 30.
  const longTerm = [...pagesOfJuzRange(1, 12), ...pagesOfJuz(23).slice(0, 11), ...pagesOfJuzRange(27, 30)];

  it('makes one portion per juz with long-term pages: 17 in the example', () => {
    const loop = buildLoopPortions(longTerm, [], defaultPortionOrder());
    expect(loop).toHaveLength(17);
    expect(loop.map((portion) => portion.name)).toEqual([
      ...range(1, 12).map((juz) => `Juz ${juz}`),
      'Juz 23',
      'Juz 27', 'Juz 28', 'Juz 29', 'Juz 30',
    ]);
    const juz23 = loop.find((portion) => portion.id === 'juz-23')!;
    expect(juz23.pages).toHaveLength(11);
  });

  it('lets a Yasin + As-Saffat portion take pages 440 to 452 from juz 22 and 23', () => {
    const allLongTerm = pagesOfJuzRange(1, 30);
    const yasinSaffat = customPortion('Yasin and As-Saffat', { surahs: [36, 37] });
    const portions = buildAllPortions(allLongTerm, [yasinSaffat], defaultPortionOrder());

    const custom = portions.find((portion) => portion.id === yasinSaffat.id)!;
    expect(custom.pages).toEqual(range(440, 452));

    for (const juzId of ['juz-22', 'juz-23']) {
      const juzPortion = portions.find((portion) => portion.id === juzId)!;
      expect(juzPortion.pages.filter((page) => page >= 440 && page <= 452)).toEqual([]);
    }
    // New custom portions sit where their pages are in the Quran: after juz 22, before juz 23.
    const order = portions.map((portion) => portion.id);
    expect(order.indexOf(yasinSaffat.id)).toBe(order.indexOf('juz-22') + 1);
  });

  it('gives the pages back to the juz portions when the custom portion is deleted', () => {
    const allLongTerm = pagesOfJuzRange(1, 30);
    const portions = buildAllPortions(allLongTerm, [], defaultPortionOrder());
    expect(portions.find((portion) => portion.id === 'juz-22')!.pages).toEqual(pagesOfJuz(22));
    expect(portions.find((portion) => portion.id === 'juz-23')!.pages).toEqual(pagesOfJuz(23));
  });

  it('keeps pages not yet in long-term as waiting, and adds them once they qualify', () => {
    const yasin = customPortion('Yasin', { surahs: [36] });
    const before = buildAllPortions([440, 441], [yasin], defaultPortionOrder());
    const yasinBefore = before.find((portion) => portion.id === yasin.id)!;
    expect(yasinBefore.pages).toEqual([440, 441]);
    expect(yasinBefore.waitingPages).toEqual([442, 443, 444, 445]);

    const after = buildAllPortions(range(440, 445), [yasin], defaultPortionOrder());
    expect(after.find((portion) => portion.id === yasin.id)!.pages).toEqual(range(440, 445));
  });

  it('leaves out portions with nothing to revise yet', () => {
    const loop = buildLoopPortions(pagesOfJuz(30), [customPortion('Yasin', { surahs: [36] })], defaultPortionOrder());
    expect(loop.map((portion) => portion.id)).toEqual(['juz-30']);
  });

  it('reports pages another custom portion already holds', () => {
    const yasin = customPortion('Yasin', { surahs: [36] });
    const taken = pagesTakenByOtherPortions({ juzs: [], surahs: [], pages: [445, 446] }, [yasin], null);
    expect(taken).toEqual([{ page: 445, portionId: yasin.id, portionName: 'Yasin' }]);
  });

  it('suggests a name from the selection', () => {
    expect(suggestPortionName({ juzs: [], surahs: [36, 37], pages: [] })).toBe('Yaseen and As-Saaffaat');
    expect(suggestPortionName({ juzs: [29, 30], surahs: [], pages: [1, 2] })).toBe('Juz 29, 30 + Pages 1–2');
  });

  it('finds the portion holding the next page to memorise', () => {
    const yasin = customPortion('Yasin', { surahs: [36] });
    const portions = buildAllPortions([...pagesOfJuz(13).slice(0, 4), 440], [yasin], defaultPortionOrder());
    expect(portionBeingMemorised(portions, 246)?.id).toBe('juz-13');
    expect(portionBeingMemorised(portions, 441)?.id).toBe(yasin.id);
    expect(portionBeingMemorised(portions, null)).toBeNull();
  });
});
