// Neighbouring pages with the same status, gathered into runs so that a list
// of pages can name each status once instead of on every row.

import type { PageDetails, PageSection } from './pageDetails';
import type { Status } from './pageStatus';

/** The sections of a page that belong to one run: usually all of them. */
export interface RunPage {
  details: PageDetails;
  sections: PageSection[];
}

export interface StatusRun {
  kind: Status['kind'];
  pages: RunPage[];
}

/** A page whose halves have different statuses appears in two runs, once for each half. */
export function statusRuns(pages: PageDetails[]): StatusRun[] {
  const runs: StatusRun[] = [];
  for (const details of pages) {
    for (const section of details.sections) {
      let run = runs.at(-1);
      if (run?.kind !== section.status.kind) {
        run = { kind: section.status.kind, pages: [] };
        runs.push(run);
      }
      const lastPage = run.pages.at(-1);
      if (lastPage?.details === details) lastPage.sections.push(section);
      else run.pages.push({ details, sections: [section] });
    }
  }
  return runs;
}
