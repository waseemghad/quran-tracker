import { useEffect, useState } from 'react';
import { BottomNav, type MainScreen } from './components/BottomNav';
import { PageSheet } from './components/PageSheet';
import { OpenPageContext } from './openPage';
import { HistoryScreen } from './screens/HistoryScreen';
import { PortionsScreen } from './screens/PortionsScreen';
import { ProgressScreen } from './screens/ProgressScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { SetupScreen } from './screens/SetupScreen';
import { TodayScreen } from './screens/TodayScreen';
import { useCloudSync } from './useCloudSync';
import { useSaveProgress } from './useSaveProgress';
import { useStoredData } from './useStoredData';
import { applyTheme } from './theme';
import { useToday } from './useToday';

export function App() {
  const today = useToday();
  const data = useStoredData();
  const sync = useCloudSync(data);
  const progress = useSaveProgress(today, sync.syncNow);
  const [screen, setScreen] = useState<MainScreen>('today');
  const [settingUp, setSettingUp] = useState(false);
  const [openPage, setOpenPage] = useState<number | null>(null);
  const theme = data?.settings.theme;

  useEffect(() => {
    if (theme) applyTheme(theme);
  }, [theme]);

  if (!data) return <main className="screen" aria-busy="true" />;

  if (settingUp) {
    return <SetupScreen today={today} data={data} onClose={() => setSettingUp(false)} />;
  }

  return (
    <OpenPageContext.Provider value={setOpenPage}>
      {screen === 'today' && (
        <TodayScreen today={today} data={data} progress={progress} sync={sync} onOpenSetup={() => setSettingUp(true)} />
      )}
      {screen === 'progress' && <ProgressScreen today={today} data={data} />}
      {screen === 'history' && <HistoryScreen today={today} data={data} />}
      {screen === 'portions' && <PortionsScreen today={today} data={data} />}
      {screen === 'settings' && (
        <SettingsScreen today={today} data={data} progress={progress} sync={sync} onOpenSetup={() => setSettingUp(true)} />
      )}
      <BottomNav current={screen} onChange={setScreen} />
      {openPage !== null && (
        <PageSheet key={openPage} page={openPage} today={today} data={data} onClose={() => setOpenPage(null)} />
      )}
    </OpenPageContext.Provider>
  );
}
