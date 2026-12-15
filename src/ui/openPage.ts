import { createContext, useContext } from 'react';

/**
 * Lets any page number anywhere on screen open the page's details, without
 * passing a callback down through every component in between.
 */
export const OpenPageContext = createContext<(page: number) => void>(() => {});

export function useOpenPage() {
  return useContext(OpenPageContext);
}
