import { useEffect, useState } from 'react';
import { localDateOf, type LocalDate } from '../logic/dates';

const CHECK_EVERY_MS = 30_000;

/**
 * Today's local date, kept up to date. If the app is left open past
 * midnight, or the phone wakes it up on a new day, it moves to the new day.
 */
export function useToday(): LocalDate {
  const [today, setToday] = useState(() => localDateOf(new Date()));

  useEffect(() => {
    const refresh = () => setToday(localDateOf(new Date()));
    const timer = setInterval(refresh, CHECK_EVERY_MS);
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('focus', refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('focus', refresh);
    };
  }, []);

  return today;
}
