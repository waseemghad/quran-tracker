// Rules that may change later live here, and only here.

/** How many calendar days a newly memorised page is revised daily. Settings can override it. */
export const DEFAULT_SHORT_TERM_DAYS = 14;

/** Which way the suggested next page moves through the Quran by default. */
export const DEFAULT_MEMORISING_DIRECTION = 'forwards' as const;

/** The most characters that can be typed as a custom portion's name. Longer names saved before this stay as they are. */
export const LONGEST_PORTION_NAME = 100;

/** Light or dark colours: follow the device by default. */
export const DEFAULT_THEME = 'system' as const;

/**
 * What this app's files are called. The test app has its own name, so if both
 * save to the same folder, test data can never be merged into the real data.
 */
export const SAVE_NAME = import.meta.env.VITE_IS_TEST_APP === 'yes' ? 'quran-tracker-test' : 'quran-tracker';
