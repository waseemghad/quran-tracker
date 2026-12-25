import { Fragment } from 'react';
import type { StoredData } from '../../db/loadAll';
import type { LocalDate } from '../../logic/dates';
import { partHeading } from '../../logic/format';
import { pageDetailsOn } from '../../logic/pageDetails';
import { partsOverlap, subtractParts, wholePage } from '../../logic/parts';
import { getPage } from '../../quran/quran';
import { MemorisationEditor } from './MemorisationEditor';
import { PageDates } from './PageDates';
import { Sheet } from './Sheet';
import { ShortTermEditor } from './ShortTermEditor';
import { SurahNames } from './SurahNames';

interface Props {
  page: number;
  today: LocalDate;
  data: StoredData;
  onClose: () => void;
}

/**
 * A page's dates (the same in Progress and History) and the ways to correct
 * them. A page learned in parts shows each part with its own dates.
 */
export function PageSheet({ page, today, data, onClose }: Props) {
  const { shortTermDays } = data.settings;
  const details = pageDetailsOn(page, today, data.facts, shortTermDays);
  const info = getPage(page);
  const notLearned = subtractParts([wholePage(page)], data.facts.memorisations.map((record) => record.part));

  return (
    <Sheet title={`Page ${page}`} onClose={onClose}>
      <div className="title-and-tiles">
        <span className="muted">Juz {info.juz}</span>
        <SurahNames numbers={info.surahs} />
      </div>
      {details.sections.map((section) => (
        <Fragment key={`${section.part.start}-${section.part.end}`}>
          {details.sections.length > 1 && <h3 className="part-heading">{partHeading(section.part)}</h3>}
          <PageDates section={section} />
          <MemorisationEditor section={section} notLearned={notLearned} today={today} />
          {section.memorised && (
            <ShortTermEditor
              section={section}
              changes={details.manualShortTermChanges.filter((change) => partsOverlap(change.part, section.part))}
              today={today}
              shortTermDays={shortTermDays}
            />
          )}
        </Fragment>
      ))}
    </Sheet>
  );
}
