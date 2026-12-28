import { describe, expect, it } from 'vitest';
import { pagesOfJuz } from '../quran/quran';
import { buildAllPortions, buildLoopPortions, defaultPortionOrder, isInPageOrder, pagesNotMemorised, partsTakenByOtherPortions, portionBeingMemorised, suggestPortionName, wholeJuzIn } from './portions';
import { overlapOf, pagesOf, wholePage, wholePages } from './parts';
import { customPortion, firstHalf, firstThird, part, range, secondHalf } from './testHelpers';

const pagesOfJuzRange = (first: number, last: number) => wholePages(range(first, last).flatMap((juz) => pagesOfJuz(juz)));

describe('long-term portions', () => {
  // Juz 1 to 12, 11 pages of juz 23, and juz 27 to 30.
  const longTerm = [...pagesOfJuzRange(1, 12), ...wholePages(pagesOfJuz(23).slice(0, 11)), ...pagesOfJuzRange(27, 30)];

  it('makes one portion per juz with long-term pages: 17 in the example', () => {
    const loop = buildLoopPortions(longTerm, [], defaultPortionOrder());
    expect(loop).toHaveLength(17);
    expect(loop.map((portion) => portion.name)).toEqual([
      ...range(1, 12).map((juz) => `Juz ${juz}`),
      'Juz 23',
      'Juz 27', 'Juz 28', 'Juz 29', 'Juz 30',
    ]);
    const juz23 = loop.find((portion) => portion.id === 'juz-23')!;
    expect(juz23.parts).toHaveLength(11);
  });

  it('lets a Yasin + As-Saffat portion take pages 440 to 452 from juz 22 and 23', () => {
    const allLongTerm = pagesOfJuzRange(1, 30);
    const yasinSaffat = customPortion('Yasin and As-Saffat', { surahs: [36, 37] });
    const portions = buildAllPortions(allLongTerm, [yasinSaffat], defaultPortionOrder());

    const custom = portions.find((portion) => portion.id === yasinSaffat.id)!;
    expect(custom.parts).toEqual(wholePages(range(440, 452)));

    for (const juzId of ['juz-22', 'juz-23']) {
      const juzPortion = portions.find((portion) => portion.id === juzId)!;
      expect(pagesOf(juzPortion.parts).filter((page) => page >= 440 && page <= 452)).toEqual([]);
    }
    // New custom portions sit where their pages are in the Quran: after juz 22, before juz 23.
    const order = portions.map((portion) => portion.id);
    expect(order.indexOf(yasinSaffat.id)).toBe(order.indexOf('juz-22') + 1);
  });

  it('gives the pages back to the juz portions when the custom portion is deleted', () => {
    const allLongTerm = pagesOfJuzRange(1, 30);
    const portions = buildAllPortions(allLongTerm, [], defaultPortionOrder());
    expect(portions.find((portion) => portion.id === 'juz-22')!.parts).toEqual(wholePages(pagesOfJuz(22)));
    expect(portions.find((portion) => portion.id === 'juz-23')!.parts).toEqual(wholePages(pagesOfJuz(23)));
  });

  it('keeps pages not yet in long-term as waiting, and adds them once they qualify', () => {
    const yasin = customPortion('Yasin', { surahs: [36] });
    const before = buildAllPortions(wholePages([440, 441]), [yasin], defaultPortionOrder());
    const yasinBefore = before.find((portion) => portion.id === yasin.id)!;
    expect(yasinBefore.parts).toEqual(wholePages([440, 441]));
    expect(yasinBefore.waitingParts).toEqual(wholePages([442, 443, 444, 445]));

    const after = buildAllPortions(wholePages(range(440, 445)), [yasin], defaultPortionOrder());
    expect(after.find((portion) => portion.id === yasin.id)!.parts).toEqual(wholePages(range(440, 445)));
  });

  it('leaves out portions with nothing to revise yet', () => {
    const loop = buildLoopPortions(wholePages(pagesOfJuz(30)), [customPortion('Yasin', { surahs: [36] })], defaultPortionOrder());
    expect(loop.map((portion) => portion.id)).toEqual(['juz-30']);
  });

  it('reports pages another custom portion already holds', () => {
    const yasin = customPortion('Yasin', { surahs: [36] });
    const taken = partsTakenByOtherPortions({ juzs: [], surahs: [], parts: wholePages([445, 446]) }, [yasin], null);
    expect(taken).toEqual([{ parts: [wholePage(445)], portionId: yasin.id }]);
  });

  it('suggests a name from the selection', () => {
    expect(suggestPortionName({ juzs: [], surahs: [36, 37], parts: [] })).toBe('Yaseen and As-Saaffaat');
    expect(suggestPortionName({ juzs: [29, 30], surahs: [], parts: wholePages([1, 2]) })).toBe('Juz 29, 30 + Pages 1–2');
  });

  it('finds the portion holding the next page to memorise', () => {
    const yasin = customPortion('Yasin', { surahs: [36] });
    const portions = buildAllPortions(wholePages([...pagesOfJuz(13).slice(0, 4), 440]), [yasin], defaultPortionOrder());
    expect(portionBeingMemorised(portions, wholePage(246))?.id).toBe('juz-13');
    expect(portionBeingMemorised(portions, wholePage(441))?.id).toBe(yasin.id);
    expect(portionBeingMemorised(portions, null)).toBeNull();
  });
});

describe('portions with part pages', () => {
  const everything = pagesOfJuzRange(1, 30);
  const portionsOf = (custom: ReturnType<typeof customPortion>, longTerm = everything) => {
    const all = buildAllPortions(longTerm, [custom], defaultPortionOrder());
    return (id: string) => all.find((portion) => portion.id === id)!;
  };

  it('page 440 to the first half of 446 leaves the second half of 446 in juz 23', () => {
    const custom = customPortion('Part of juz 22 and 23', { parts: [...wholePages(range(440, 445)), firstHalf(446)] });
    const find = portionsOf(custom);
    expect(find(custom.id).parts).toEqual([...wholePages(range(440, 445)), firstHalf(446)]);
    expect(find('juz-23').parts[0]).toEqual(secondHalf(446));
    expect(find('juz-23').parts[1]).toEqual(wholePage(447));
    expect(pagesOf(find('juz-22').parts)).not.toContain(440);
  });

  it('the first ¾ of page 241 leaves the last ¼ in juz 12', () => {
    const custom = customPortion('Most of 241', { parts: [part(241, 0, 9)] });
    const find = portionsOf(custom);
    expect(find(custom.id).parts).toEqual([part(241, 0, 9)]);
    expect(find('juz-12').parts).toContainEqual(part(241, 9, 12));
    expect(overlapOf(find('juz-12').parts, find(custom.id).parts)).toEqual([]);
  });

  it('revises the third that is ready now, and lets the rest of the half join later', () => {
    const custom = customPortion('Top of 241', { parts: [firstHalf(241)] });
    const now = portionsOf(custom, [firstThird(241)])(custom.id);
    expect(now.parts).toEqual([firstThird(241)]);
    expect(now.waitingParts).toEqual([part(241, 4, 6)]);

    const later = portionsOf(custom, [wholePage(241)])(custom.id);
    expect(later.parts).toEqual([firstHalf(241)]);
    expect(later.waitingParts).toEqual([]);
  });

  it('gives a part claimed by two custom portions only to the earlier one', () => {
    const top = customPortion('Top', { parts: [firstHalf(241)] });
    const whole = customPortion('Whole', { parts: [wholePage(241)] });
    const portions = buildAllPortions(everything, [whole, top], [top.id, whole.id, ...defaultPortionOrder()]);
    expect(portions.find((portion) => portion.id === top.id)!.parts).toEqual([firstHalf(241)]);
    expect(portions.find((portion) => portion.id === whole.id)!.parts).toEqual([secondHalf(241)]);
  });

  it('finds the portion holding the rest of a page', () => {
    const custom = customPortion('Bottom of 250', { parts: [secondHalf(250)] });
    const portions = buildAllPortions(everything, [custom], defaultPortionOrder());
    expect(portionBeingMemorised(portions, secondHalf(250))?.id).toBe(custom.id);
    expect(portionBeingMemorised(portions, firstHalf(250))?.id).toBe('juz-13');
  });
});

describe('a juz split into several portions', () => {
  const everything = pagesOfJuzRange(1, 30);
  const titles = (custom: ReturnType<typeof customPortion>[], longTerm = everything) =>
    buildLoopPortions(longTerm, custom, defaultPortionOrder()).map((portion) => portion.name);

  it('numbers both by where they begin: Ar-Rahmaan is the second portion of juz 27', () => {
    const rahman = customPortion('Ar-Rahmaan', { surahs: [55] });
    const loop = buildLoopPortions(everything, [rahman], defaultPortionOrder());
    const first = loop.find((portion) => portion.id === 'juz-27')!;
    const second = loop.find((portion) => portion.id === rahman.id)!;
    expect([first.name, second.name]).toEqual(['Juz 27 (first portion)', 'Juz 27 (second portion)']);
    expect(first.parts[0].page).toBe(522);
    expect(loop.indexOf(second)).toBe(loop.indexOf(first) + 1);
  });

  it('makes the rest of the juz second when the custom portion holds its beginning', () => {
    const firstQuarter = customPortion('Juz 29 (first quarter)', { parts: wholePages(range(562, 566)) });
    const loop = buildLoopPortions(everything, [firstQuarter], defaultPortionOrder());
    expect(loop.find((portion) => portion.id === firstQuarter.id)!.name).toBe('Juz 29 (first portion)');
    expect(loop.find((portion) => portion.id === 'juz-29')!.name).toBe('Juz 29 (second portion)');
  });

  it('keeps a name that was typed, and says which portion it is', () => {
    expect(titles([customPortion('For Fridays', { surahs: [55] })])).toContain('For Fridays (Juz 27, second portion)');
  });

  it('counts on when there are more than two', () => {
    const custom = [
      customPortion('Juz 29 (second quarter)', { parts: wholePages(range(567, 571)) }),
      customPortion('Juz 29 (last quarter)', { parts: wholePages(range(577, 581)) }),
    ];
    expect(titles(custom).slice(28, 31)).toEqual([
      'Juz 29 (first portion)', 'Juz 29 (second portion)', 'Juz 29 (third portion)',
    ]);
  });

  it('leaves names alone when the juz is not split', () => {
    // All of a juz, more than one juz, and a juz of which nothing else is known.
    expect(titles([customPortion('Juz 29', { juzs: [29] })]).filter((name) => name.includes('29'))).toEqual(['Juz 29']);
    expect(titles([customPortion('Yaseen and As-Saaffaat', { surahs: [36, 37] })]).slice(21, 24)).toEqual([
      'Juz 22', 'Yaseen and As-Saaffaat', 'Juz 23',
    ]);
    expect(titles([customPortion('Ar-Rahmaan', { surahs: [55] })], wholePages(range(531, 534)))).toEqual(['Ar-Rahmaan']);
  });
});

describe('portions in page order', () => {
  const everything = pagesOfJuzRange(1, 30);

  it('are always sorted by their first page, however many there are', () => {
    // Juz 5 is emptied by a portion of its own, which must not pull others to its place.
    const custom = [
      customPortion('Juz 29 (second quarter)', { parts: wholePages(range(567, 571)) }),
      customPortion('Juz 5', { juzs: [5] }),
      customPortion('Yaseen', { surahs: [36] }),
      customPortion('Juz 29 (first quarter)', { parts: wholePages(range(562, 566)) }),
    ];
    const loop = buildLoopPortions(everything, custom, defaultPortionOrder());
    const firstPages = loop.map((portion) => portion.parts[0].page);
    expect(firstPages).toEqual([...firstPages].sort((a, b) => a - b));
    expect(isInPageOrder(loop)).toBe(true);
  });

  it('go by the pages being revised, not ones still to be memorised', () => {
    const custom = customPortion('Start of what I know', { parts: wholePages(range(452, 455)) });
    const loop = buildLoopPortions(wholePages(range(452, 461)), [custom], defaultPortionOrder());
    expect(loop.map((portion) => portion.parts[0].page)).toEqual([452, 456]);
    expect(loop.map((portion) => portion.name)).toEqual(['Start of what I know (Juz 23, first portion)', 'Juz 23 (second portion)']);
  });

  it('notices an order that was changed by hand', () => {
    const order = ['juz-2', 'juz-1', ...defaultPortionOrder().slice(2)];
    expect(isInPageOrder(buildLoopPortions(everything, [], order))).toBe(false);
  });
});

describe('pages not memorised yet', () => {
  it('finds the pages of which nothing is memorised', () => {
    expect(pagesNotMemorised(wholePages(range(1, 4)), [wholePage(1), firstThird(3)])).toEqual([2, 4]);
  });
});

describe('a portion that is exactly one juz', () => {
  it('is recognised, however its pages were chosen', () => {
    expect(wholeJuzIn(wholePages(pagesOfJuz(16)))).toBe(16);
    expect(wholeJuzIn(wholePages(range(582, 604)))).toBe(30);
  });

  it('is not part of a juz, more than one, or nothing', () => {
    expect(wholeJuzIn(wholePages(pagesOfJuz(16).slice(1)))).toBeNull();
    expect(wholeJuzIn([...wholePages(pagesOfJuz(16).slice(1)), firstHalf(pagesOfJuz(16)[0])])).toBeNull();
    expect(wholeJuzIn(pagesOfJuzRange(16, 17))).toBeNull();
    expect(wholeJuzIn([])).toBeNull();
  });
});
