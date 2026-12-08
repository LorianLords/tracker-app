import { memo, useState, type CSSProperties } from 'react';
import { RAMP, RAMP_TEXT, rampIndex } from '../charts/theme';
import { db } from '../db';
import { useLive } from '../hooks';
import { groupItems } from '../lib/day';
import { formatDateLong, formatMonth, pad } from '../lib/time';

const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

export const History = memo(function History({ today, onOpenDay }: { today: string; onOpenDay: (date: string) => void }) {
  const [month, setMonth] = useState(today.slice(0, 7));
  const q = useLive(() => db.days.where('date').startsWith(month).toArray(), [month]);

  const [y, m] = month.split('-').map(Number);
  const offset = (new Date(y, m - 1, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(y, m, 0).getDate();
  const byDate = new Map((q.value ?? []).map((d) => [d.date, d]));
  const shift = (n: number) => {
    const d = new Date(y, m - 1 + n, 1);
    setMonth(`${d.getFullYear()}-${pad(d.getMonth() + 1)}`);
  };
  const isCurrent = month >= today.slice(0, 7);

  const cells = [];
  for (let i = 0; i < offset; i++) cells.push(<div key={`e${i}`} className="cal-cell empty" />);
  for (let n = 1; n <= daysInMonth; n++) {
    const date = `${month}-${pad(n)}`;
    const day = byDate.get(date);
    const future = date > today;
    let cls = 'cal-cell';
    let style: CSSProperties | undefined;
    let label = formatDateLong(date);
    if (day) {
      const items = groupItems(day, 'all');
      const done = items.filter(Boolean).length;
      const idx = rampIndex(done / items.length);
      style = { background: RAMP[idx], color: RAMP_TEXT[idx] };
      label += `: выполнено ${done} из ${items.length}`;
      if (!day.closed) {
        cls += ' open';
        label += ', день не закрыт';
      }
    }
    if (date === today) cls += ' today';
    if (future) cls += ' future';
    cells.push(
      <button key={date} type="button" className={cls} style={style} disabled={future} aria-label={label} onClick={() => onOpenDay(date)}>
        {n}
      </button>,
    );
  }

  return (
    <div className="screen">
      <header className="screen-head">
        <h1>История</h1>
      </header>
      <section className="card">
        <div className="cal-nav">
          <button type="button" className="icon-btn" onClick={() => shift(-1)} aria-label="Предыдущий месяц">
            ‹
          </button>
          <div className="cal-title">{formatMonth(month)}</div>
          <button type="button" className="icon-btn" onClick={() => shift(1)} disabled={isCurrent} aria-label="Следующий месяц">
            ›
          </button>
        </div>
        <div className="cal-grid">
          {WEEKDAYS.map((w) => (
            <div key={w} className="cal-wd">
              {w}
            </div>
          ))}
          {cells}
        </div>
        <div className="legend">
          <span>Выполнено: меньше</span>
          {RAMP.map((c) => (
            <span key={c} className="swatch" style={{ background: c }} />
          ))}
          <span>больше</span>
          <span className="swatch open" />
          <span>не закрыт</span>
        </div>
      </section>
      <p className="muted small">Нажмите на день, чтобы посмотреть или исправить его.</p>
    </div>
  );
});
