import { useEffect, useRef, useState, type ReactNode } from 'react';
import { registerSW } from 'virtual:pwa-register';
import { Charts } from './components/Charts';
import { DataScreen } from './components/DataScreen';
import { DayView } from './components/DayView';
import { History } from './components/History';
import { ChartsIcon, DataIcon, HistoryIcon, TodayIcon } from './components/icons';
import { useBackButton, useNow } from './hooks';
import { logicalDate } from './lib/time';

type Tab = 'today' | 'history' | 'charts' | 'data';

const TABS: { key: Tab; label: string; Icon: () => ReactNode }[] = [
  { key: 'today', label: 'Сегодня', Icon: TodayIcon },
  { key: 'history', label: 'История', Icon: HistoryIcon },
  { key: 'charts', label: 'Графики', Icon: ChartsIcon },
  { key: 'data', label: 'Данные', Icon: DataIcon },
];

export default function App() {
  const now = useNow(30_000);
  const today = logicalDate(now);
  const [tab, setTab] = useState<Tab>('today');
  const [openDate, setOpenDate] = useState<string | null>(null);
  const [needRefresh, setNeedRefresh] = useState(false);
  const updateRef = useRef<((reload?: boolean) => Promise<void>) | null>(null);

  useEffect(() => {
    updateRef.current = registerSW({ onNeedRefresh: () => setNeedRefresh(true) });
    // Просим браузер не удалять данные при нехватке места.
    navigator.storage?.persist?.().catch(() => undefined);
  }, []);

  useBackButton(openDate !== null, () => setOpenDate(null));

  const go = (t: Tab) => {
    setOpenDate(null);
    setTab(t);
    window.scrollTo(0, 0);
  };
  const openDay = (date: string) => {
    if (date === today) {
      go('today');
      return;
    }
    setOpenDate(date);
    window.scrollTo(0, 0);
  };

  let content: ReactNode;
  if (openDate) {
    content = <DayView key={openDate} date={openDate} now={now} isToday={false} onBack={() => setOpenDate(null)} />;
  } else if (tab === 'today') {
    content = <DayView key={today} date={today} now={now} isToday onOpenDay={openDay} onGoData={() => go('data')} />;
  } else if (tab === 'history') {
    content = <History today={today} onOpenDay={openDay} />;
  } else if (tab === 'charts') {
    content = <Charts today={today} />;
  } else {
    content = <DataScreen today={today} />;
  }

  return (
    <>
      <div className="app">
        {needRefresh && (
          <div className="update-bar" role="status">
            <span>Доступна новая версия приложения</span>
            <button type="button" className="btn small" onClick={() => void updateRef.current?.(true)}>
              Обновить
            </button>
          </div>
        )}
        {content}
      </div>
      <nav className="tabbar" aria-label="Разделы">
        <div className="tabbar-inner">
          {TABS.map(({ key, label, Icon }) => (
            <button
              key={key}
              type="button"
              className={`tab${tab === key ? ' active' : ''}`}
              aria-current={tab === key ? 'page' : undefined}
              onClick={() => go(key)}
            >
              <Icon />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </nav>
    </>
  );
}
