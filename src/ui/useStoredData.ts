import { liveQuery } from 'dexie';
import { useEffect, useState } from 'react';
import { loadAll, type StoredData } from '../db/loadAll';

/**
 * All stored data, re-read automatically whenever anything in the database
 * changes. So after any action, every screen updates by itself.
 */
export function useStoredData(): StoredData | undefined {
  const [data, setData] = useState<StoredData>();

  useEffect(() => {
    const subscription = liveQuery(loadAll).subscribe({
      next: setData,
      error: (error) => console.error('Could not read the database', error),
    });
    return () => subscription.unsubscribe();
  }, []);

  return data;
}
