// Rules that may change later live here, and only here.

/** How many calendar days a newly memorised page is revised daily. Settings can override it. */
export const DEFAULT_SHORT_TERM_DAYS = 14;

/** Which way the suggested next page moves through the Quran by default. */
export const DEFAULT_MEMORISING_DIRECTION = 'forwards' as const;

/** Light or dark colours: follow the device by default. */
export const DEFAULT_THEME = 'system' as const;
