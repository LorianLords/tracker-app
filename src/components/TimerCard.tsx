import type { TimerInfo } from '../lib/day';
import { formatDuration } from '../lib/time';

export function TimerCard({ info }: { info: TimerInfo }) {
  if (info.kind === 'done') {
    return (
      <div className="timer done">
        <div className="timer-title">Приёмы пищи на сегодня закончились</div>
      </div>
    );
  }
  if (info.kind === 'open') {
    return (
      <div className="timer open">
        <div className="timer-title">Окно {info.meal.genitive} открыто</div>
        <div className="timer-big">осталось {formatDuration(info.leftMin)}</div>
        <div className="timer-sub">
          {info.meal.start}–{info.meal.end}
        </div>
      </div>
    );
  }
  if (info.kind === 'late') {
    return (
      <div className="timer late">
        <div className="timer-title">
          {info.meal.title}: опоздание {formatDuration(info.lateMin)}
        </div>
        <div className="timer-big">до красной зоны {formatDuration(info.leftMin)}</div>
        <div className="timer-sub">
          окно было {info.meal.start}–{info.meal.end}
        </div>
      </div>
    );
  }
  return (
    <div className="timer next">
      <div className="timer-title">До {info.meal.genitive}</div>
      <div className="timer-big">{formatDuration(info.inMin)}</div>
      <div className="timer-sub">
        окно {info.meal.start}–{info.meal.end}
      </div>
    </div>
  );
}
