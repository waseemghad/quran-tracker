import type { ComponentType } from 'react';
import { HistoryIcon, PortionsIcon, ProgressIcon, SettingsIcon, TodayIcon } from './Icons';

export type MainScreen = 'today' | 'progress' | 'history' | 'portions' | 'settings';

const TABS: { screen: MainScreen; label: string; Icon: ComponentType }[] = [
  { screen: 'today', label: 'Today', Icon: TodayIcon },
  { screen: 'progress', label: 'Progress', Icon: ProgressIcon },
  { screen: 'history', label: 'History', Icon: HistoryIcon },
  { screen: 'portions', label: 'Portions', Icon: PortionsIcon },
  { screen: 'settings', label: 'Settings', Icon: SettingsIcon },
];

export function BottomNav({ current, onChange }: { current: MainScreen; onChange: (screen: MainScreen) => void }) {
  return (
    <nav className="bottom-nav" aria-label="Screens">
      {TABS.map((tab) => (
        <button
          key={tab.screen}
          className={tab.screen === current ? 'nav-tab current' : 'nav-tab'}
          aria-current={tab.screen === current ? 'page' : undefined}
          onClick={() => onChange(tab.screen)}
        >
          <tab.Icon />
          {tab.label}
        </button>
      ))}
    </nav>
  );
}
