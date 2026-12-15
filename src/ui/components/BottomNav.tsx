export type MainScreen = 'today' | 'progress' | 'history' | 'portions' | 'settings';

const TABS: { screen: MainScreen; label: string }[] = [
  { screen: 'today', label: 'Today' },
  { screen: 'progress', label: 'Progress' },
  { screen: 'history', label: 'History' },
  { screen: 'portions', label: 'Portions' },
  { screen: 'settings', label: 'Settings' },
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
          {tab.label}
        </button>
      ))}
    </nav>
  );
}
