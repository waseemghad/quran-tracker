import { useState } from 'react';
import { SetupScreen } from './screens/SetupScreen';
import { TodayScreen } from './screens/TodayScreen';
import { useStoredData } from './useStoredData';
import { useToday } from './useToday';

type Screen = 'today' | 'setup';

export function App() {
  const today = useToday();
  const data = useStoredData();
  const [screen, setScreen] = useState<Screen>('today');

  if (!data) return <main className="screen" aria-busy="true" />;

  if (screen === 'setup') {
    return <SetupScreen today={today} data={data} onClose={() => setScreen('today')} />;
  }
  return <TodayScreen today={today} data={data} onOpenSetup={() => setScreen('setup')} />;
}
