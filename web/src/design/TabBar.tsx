import { Icon } from './Icon';

export type Tab = 'home' | 'profile';

/** Home and Profile tabs, kept at the bottom where thumbs reach on phones. */
export function TabBar({
  current,
  onSelect,
}: {
  current: Tab;
  onSelect: (tab: Tab) => void;
}) {
  const tabs = [
    { id: 'home', label: 'Home', icon: 'home' },
    { id: 'profile', label: 'Profile', icon: 'user' },
  ] as const;
  return (
    <nav className="se-tabs" aria-label="EMA study">
      <div className="se-tabs__inner">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            className="se-tab"
            aria-current={current === tab.id ? 'page' : undefined}
            onClick={() => current !== tab.id && onSelect(tab.id)}
          >
            <Icon name={tab.icon} />
            {tab.label}
          </button>
        ))}
      </div>
    </nav>
  );
}
