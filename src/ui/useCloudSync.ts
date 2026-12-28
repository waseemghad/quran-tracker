import { useEffect, useMemo, useRef, useState } from 'react';
import { backupText, safetyBackupFileName, type BackupFile } from '../db/backup';
import { SyncError, syncWithCloud, type SyncProblem } from '../db/cloud';
import { forgetOnDevice, recallFromDevice, rememberOnDevice } from '../db/device';
import type { StoredData } from '../db/loadAll';
import { localDateOf } from '../logic/dates';
import { giveFile } from './giveFile';
import { oneAtATime } from './oneAtATime';

type SyncState = 'syncing' | 'synced' | SyncProblem;

export const SYNC_WORDS: Record<SyncState, string> = {
  syncing: 'Syncing…',
  synced: 'Synced',
  offline: 'Offline. Your changes are kept in the app and will sync later.',
  server: 'Your changes are kept in the app. The cloud had a problem, so it will try again soon.',
  'wrong-code': 'Not syncing: the sync code was not accepted. Stop syncing in Settings, then connect again.',
  'not-set-up': 'Not syncing: the cloud is not set up at this address yet.',
  'wrong-app': 'Not syncing: the test app and the real app cannot share one cloud database.',
  'storage-full': 'Your cloud storage is full. Everything is still saved on this device.',
  unreadable: 'Not syncing: the cloud holds something this version of the app cannot read. Reopen the app to update it.',
};

/** Long enough to tick a few pages in one go, short enough to finish before the phone is put away. */
const CHANGES_SETTLE_MS = 1000;
const TRY_AGAIN_MS = 60_000;

export interface CloudSync {
  /** True once this device has been given the sync code. */
  connected: boolean;
  /** How it is going, in words. Empty while not connected. */
  message: string;
  connect: (code: string) => Promise<void>;
  disconnect: () => Promise<void>;
  syncNow: () => Promise<void>;
  /** What was here before this device followed a replacement made on the other one. */
  replaced: BackupFile | null;
  saveReplaced: () => Promise<void>;
}

/**
 * Syncs when the app opens, comes back into view or gets its connection back,
 * and shortly after every change. The screens never wait for it.
 */
export function useCloudSync(data: StoredData | undefined): CloudSync {
  const [connected, setConnected] = useState(false);
  const [state, setState] = useState<SyncState>('syncing');
  const [replaced, setReplaced] = useState<BackupFile | null>(null);
  const hasOpened = useRef(false);

  const syncNow = useMemo(
    () =>
      oneAtATime(async () => {
        const code = await recallFromDevice('syncCode');
        if (!code) return;
        try {
          await syncWithCloud(code);
          setState('synced');
          setReplaced(await recallFromDevice('beforeReplacement'));
        } catch (error) {
          if (!(error instanceof SyncError)) console.error('Syncing did not work', error);
          setState(error instanceof SyncError ? error.reason : 'server');
        }
      }),
    [],
  );

  useEffect(() => {
    recallFromDevice('syncCode').then((code) => setConnected(code !== null));
  }, []);

  // `data` is new after every change, and when the app has just opened.
  useEffect(() => {
    if (!connected || !data) return;
    setState((current) => (current === 'synced' ? 'syncing' : current));
    const timer = setTimeout(syncNow, hasOpened.current ? CHANGES_SETTLE_MS : 0);
    hasOpened.current = true;
    return () => clearTimeout(timer);
  }, [connected, data]);

  useEffect(() => {
    if (!connected) return;
    // Also when leaving: a phone may stop the app before the last tick was sent.
    document.addEventListener('visibilitychange', syncNow);
    window.addEventListener('focus', syncNow);
    window.addEventListener('online', syncNow);
    return () => {
      document.removeEventListener('visibilitychange', syncNow);
      window.removeEventListener('focus', syncNow);
      window.removeEventListener('online', syncNow);
    };
  }, [connected]);

  const passesByItself = state === 'offline' || state === 'server';
  useEffect(() => {
    if (!connected || !passesByItself) return;
    const timer = setInterval(syncNow, TRY_AGAIN_MS);
    return () => clearInterval(timer);
  }, [connected, passesByItself]);

  return {
    connected,
    message: connected ? SYNC_WORDS[state] : '',
    syncNow,
    async connect(code) {
      await forgetOnDevice('cloudCopy');
      await rememberOnDevice('syncCode', code);
      setState('syncing');
      setConnected(true);
      await syncNow();
    },
    async disconnect() {
      await forgetOnDevice('syncCode', 'cloudCopy');
      setConnected(false);
    },
    replaced,
    async saveReplaced() {
      const outcome = await giveFile(safetyBackupFileName(localDateOf(new Date(replaced!.exportedAt))), backupText(replaced!));
      if (outcome === 'cancelled') return;
      await forgetOnDevice('beforeReplacement');
      setReplaced(null);
    },
  };
}
