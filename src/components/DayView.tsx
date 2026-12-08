import { useState } from 'react';
import {
  BACKUP_REMINDER_DAYS,
  CHECK_LABELS,
  CREATINE_DEADLINE,
  MEALS,
  NEW_WORDS_TARGET,
  SCALES,
  SNACK_REASONS,
  SPECIAL_DAYS,
  type CheckKey,
  type MealSlot,
} from '../config';
import { db, getMeta, updateDay } from '../db';
import { useLive } from '../hooks';
import {
  checkValue,
  closeDay,
  computeTimer,
  dayProgress,
  emptyDay,
  eveningProgress,
  mealStatus,
  mealsInWindow,
  morningProgress,
  nightProgress,
  planMade,
  toggleCheck,
  unfilledSummary,
  windowDeviation,
} from '../lib/day';
import {
  addDays,
  daysBetween,
  formatDateLong,
  formatDuration,
  formatKg,
  minutesOfDay,
  nowHHMM,
  plural,
  sleepDurationMin,
  toMinutes,
} from '../lib/time';
import type { Day, Snack } from '../types';
import { MealSheet } from './MealSheet';
import { SnackSheet } from './SnackSheet';
import { TimerCard } from './TimerCard';
import { Banner, Block, CheckRow, Chips, NumberInput, Scale, Sheet, StatusDot, TextInput, TimeInput, devLabel } from './ui';

type Period = 'morning' | 'day' | 'evening' | 'night';

/** Какой блок раскрыть по текущему времени. */
function periodOf(min: number): Period {
  if (min >= 4 * 60 && min < 11 * 60) return 'morning';
  if (min >= 11 * 60 && min < 20 * 60 + 30) return 'day';
  if (min >= 20 * 60 + 30 && min < 22 * 60 + 30) return 'evening';
  return 'night';
}

const WOKE_OPTIONS = [
  { key: 'self', label: 'сам' },
  { key: 'alarm', label: 'по будильнику' },
] as const;

const reasonLabel = (key: string) => SNACK_REASONS.find((r) => r.key === key)?.label ?? key;

interface Props {
  date: string;
  now: Date;
  isToday: boolean;
  onOpenDay?: (date: string) => void;
  onBack?: () => void;
  onGoData?: () => void;
}

export function DayView({ date, now, isToday, onOpenDay, onBack, onGoData }: Props) {
  const dayQ = useLive(() => db.days.get(date), [date]);
  const prevQ = useLive(() => db.days.get(addDays(date, -1)), [date]);
  const weekQ = useLive(() => db.days.where('date').between(addDays(date, -6), date, true, true).toArray(), [date]);
  const backupQ = useLive(
    async () => ({
      last: await getMeta<string>('lastBackupAt'),
      first: (await db.days.orderBy('date').first())?.date,
    }),
    [],
  );
  const [mealSlot, setMealSlot] = useState<MealSlot | null>(null);
  const [snack, setSnack] = useState<Snack | 'new' | null>(null);
  const [closing, setClosing] = useState(false);

  if (!dayQ.loaded) return <div className="loading">Загрузка…</div>;

  const day = dayQ.value ?? emptyDay(date);
  const prev = prevQ.value;
  const update = (fn: (d: Day) => void) => void updateDay(date, fn);
  const nowMin = minutesOfDay(now);
  const period = isToday ? periodOf(nowMin) : null;
  const isOpen = (p: Period) => period === null || period === p;

  const check = (key: CheckKey, warn = false) => (
    <CheckRow
      key={key}
      label={CHECK_LABELS[key].label}
      hint={CHECK_LABELS[key].hint}
      value={checkValue(day, key)}
      warn={warn}
      onToggle={() => update((d) => toggleCheck(d, key))}
    />
  );

  const weights = (weekQ.value ?? [])
    .map((d) => d.weightKg)
    .filter((w): w is number => typeof w === 'number');
  const avg7 = weights.length >= 2 ? weights.reduce((a, b) => a + b, 0) / weights.length : null;
  const sleepMin = sleepDurationMin(day.sleep.bedtime, day.sleep.wakeTime);
  const creatineWarn =
    isToday && !day.closed && nowMin >= toMinutes(CREATINE_DEADLINE) && checkValue(day, 'creatine') !== true;
  const timer = isToday ? computeTimer(day, nowMin) : null;

  let backupText: string | null = null;
  if (isToday && backupQ.value) {
    const { last, first } = backupQ.value;
    const ref = last ? last.slice(0, 10) : first;
    if (ref) {
      const n = daysBetween(ref, date);
      if (n >= BACKUP_REMINDER_DAYS) {
        backupText = last
          ? `Резервной копии не было ${n} ${plural(n, ['день', 'дня', 'дней'])}`
          : 'Резервной копии ещё не было';
      }
    }
  }

  const snacks = [...day.snacks].sort((a, b) => a.time.localeCompare(b.time));
  const unfilled = unfilledSummary(day);

  return (
    <div className="day">
      <header className="day-head">
        {onBack && (
          <button type="button" className="back" onClick={onBack}>
            ‹ Назад
          </button>
        )}
        <h1>{formatDateLong(date)}</h1>
        {day.closed && <span className="badge">День закрыт</span>}
      </header>

      {backupText && (
        <Banner tone="warn" action={onGoData ? { label: 'Сделать', onClick: onGoData } : undefined}>
          {backupText}
        </Banner>
      )}
      {isToday && prev && !prev.closed && onOpenDay && (
        <Banner action={{ label: 'Открыть', onClick: () => onOpenDay(prev.date) }}>Вчерашний день не закрыт</Banner>
      )}
      {timer && <TimerCard info={timer} />}

      <Block title="Утро" progress={morningProgress(day)} defaultOpen={isOpen('morning')}>
        <div className="row2">
          <label className="field">
            <span>Лёг спать</span>
            <TimeInput value={day.sleep.bedtime} onChange={(v) => update((d) => void (d.sleep.bedtime = v))} />
          </label>
          <label className="field">
            <span>Встал</span>
            <TimeInput value={day.sleep.wakeTime} onChange={(v) => update((d) => void (d.sleep.wakeTime = v))} />
          </label>
        </div>
        {sleepMin !== null && <div className="note">Сон: {formatDuration(sleepMin)}</div>}
        <Scale
          def={SCALES.sleepQuality}
          value={day.sleep.quality}
          onChange={(v) => update((d) => void (d.sleep.quality = v))}
        />
        <div className="field">
          <span>Проснулся</span>
          <Chips
            single
            options={WOKE_OPTIONS}
            value={day.sleep.wokeUp ? [day.sleep.wokeUp] : []}
            onChange={(v) => update((d) => void (d.sleep.wokeUp = v[0]))}
          />
        </div>
        <label className="field">
          <span>Вес натощак, кг</span>
          <NumberInput
            value={day.weightKg}
            min={30}
            max={250}
            placeholder="например, 100,8"
            onCommit={(v) => update((d) => void (d.weightKg = v))}
          />
        </label>
        {avg7 !== null && <div className="note">Среднее за 7 дней: {formatKg(avg7)} кг</div>}
        {check('morningWash')}
        {check('spraysMorning')}
        {check('creatine', creatineWarn)}
      </Block>

      <Block title="Питание" progressText={`В окне: ${mealsInWindow(day)} из 4`} defaultOpen>
        {MEALS.map((def) => {
          const meal = day.meals[def.slot];
          const status = mealStatus(day, def.slot);
          const plan = prev?.evening.planTomorrow[def.slot];
          const dev = meal?.time ? windowDeviation(meal.time, def) : 0;
          let sub: string;
          if (meal?.time) {
            sub = `${meal.time}${dev ? ` (${devLabel(dev)})` : ''} · ${meal.food || 'что ел — не заполнено'}`;
            if (meal.kcal != null) sub += ` · ${meal.kcal} ккал`;
          } else if (status === 'skipped') sub = 'пропуск';
          else if (plan) sub = `План: ${plan}`;
          else sub = 'не отмечен';
          return (
            <div
              key={def.slot}
              className="meal-row"
              role="button"
              tabIndex={0}
              onClick={() => setMealSlot(def.slot)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') setMealSlot(def.slot);
              }}
            >
              <StatusDot status={status} />
              <div className="meal-main">
                <div className="meal-title">
                  {def.title}{' '}
                  <span className="muted">
                    {def.start}–{def.end}
                  </span>
                </div>
                <div className="meal-sub">{sub}</div>
              </div>
              {!meal?.time && isToday && !day.closed && (
                <button
                  type="button"
                  className="btn small"
                  onClick={(e) => {
                    e.stopPropagation();
                    const t = nowHHMM(new Date());
                    update((d) => void (d.meals[def.slot] = { ...(d.meals[def.slot] ?? {}), time: t }));
                  }}
                >
                  Ем сейчас
                </button>
              )}
            </div>
          );
        })}
        {snacks.length > 0 && <div className="subhead">Перекусы вне плана</div>}
        {snacks.map((s) => (
          <button key={s.id} type="button" className="snack-row" onClick={() => setSnack(s)}>
            <span>{s.time}</span>
            <span>
              {s.food}
              {s.amount ? `, ${s.amount}` : ''}
            </span>
            {s.reason && <span className="reason">{reasonLabel(s.reason)}</span>}
          </button>
        ))}
      </Block>

      <Block title="День" progress={dayProgress(day)} defaultOpen={isOpen('day')}>
        {check('finasteride')}
        {check('gym')}
        {check('walk')}
        {check('ankiReviews')}
        <label className="field">
          <span>
            Новые слова, добавленные в Anki{' '}
            <small>
              цель {NEW_WORDS_TARGET.min}–{NEW_WORDS_TARGET.max}
            </small>
          </span>
          <NumberInput
            integer
            value={day.newWords}
            min={0}
            max={300}
            placeholder="0"
            className={(day.newWords ?? 0) >= NEW_WORDS_TARGET.min ? 'good' : undefined}
            onCommit={(v) => update((d) => void (d.newWords = v))}
          />
        </label>
        {check('phrases')}
      </Block>

      <Block title="Вечер" progress={eveningProgress(day)} defaultOpen={isOpen('evening')}>
        {check('fridgeCheck')}
        <label className="field">
          <span>
            Что выбросил <small>необязательно</small>
          </span>
          <TextInput
            value={day.evening.discarded}
            placeholder="полбанки сметаны"
            onCommit={(v) => update((d) => void (d.evening.discarded = v))}
          />
        </label>
        <div className="subhead">
          План еды на завтра
          {planMade(day) && <span className="ok">✓ план составлен</span>}
        </div>
        {MEALS.map((def) => (
          <label key={def.slot} className="field">
            <span>{def.title}</span>
            <TextInput
              value={day.evening.planTomorrow[def.slot]}
              onCommit={(v) =>
                update((d) => {
                  if (v) d.evening.planTomorrow[def.slot] = v;
                  else delete d.evening.planTomorrow[def.slot];
                })
              }
            />
          </label>
        ))}
      </Block>

      <Block title="Перед сном" progress={nightProgress(day)} defaultOpen={isOpen('night')}>
        {check('spraysEvening')}
        {check('eveningWash')}
        {check('retinal')}
        {check('minoxidil')}
        <Scale def={SCALES.mood} value={day.summary.mood} onChange={(v) => update((d) => void (d.summary.mood = v))} />
        <Scale
          def={SCALES.energy}
          value={day.summary.energy}
          onChange={(v) => update((d) => void (d.summary.energy = v))}
        />
        <Scale
          def={SCALES.stress}
          value={day.summary.stress}
          onChange={(v) => update((d) => void (d.summary.stress = v))}
        />
        <label className="field">
          <span>Главное за день / что помешало</span>
          <TextInput multiline value={day.summary.note} onCommit={(v) => update((d) => void (d.summary.note = v))} />
        </label>
        <div className="field">
          <span>
            Особый день <small>необязательно</small>
          </span>
          <Chips
            options={SPECIAL_DAYS}
            value={day.summary.specialDay}
            onChange={(v) => update((d) => void (d.summary.specialDay = v))}
          />
        </div>
        {day.closed ? (
          <button type="button" className="btn ghost" onClick={() => update((d) => void (d.closed = false))}>
            Открыть день снова
          </button>
        ) : (
          <button type="button" className="btn primary" onClick={() => setClosing(true)}>
            Закрыть день
          </button>
        )}
      </Block>

      <button type="button" className="fab" onClick={() => setSnack('new')}>
        + Перекус
      </button>

      {mealSlot && (
        <MealSheet
          key={mealSlot}
          slot={mealSlot}
          meal={day.meals[mealSlot]}
          plan={prev?.evening.planTomorrow[mealSlot]}
          onClose={() => setMealSlot(null)}
          onSave={(m) => {
            const slot = mealSlot;
            update((d) => {
              if (m) d.meals[slot] = m;
              else delete d.meals[slot];
            });
            setMealSlot(null);
          }}
        />
      )}

      {snack && (
        <SnackSheet
          key={snack === 'new' ? 'new' : snack.id}
          snack={snack === 'new' ? null : snack}
          defaultTime={isToday ? nowHHMM(new Date()) : undefined}
          onClose={() => setSnack(null)}
          onSave={(s) => {
            update((d) => {
              const i = d.snacks.findIndex((x) => x.id === s.id);
              if (i >= 0) d.snacks[i] = s;
              else d.snacks.push(s);
            });
            setSnack(null);
          }}
          onDelete={(id) => {
            update((d) => void (d.snacks = d.snacks.filter((x) => x.id !== id)));
            setSnack(null);
          }}
        />
      )}

      <Sheet
        open={closing}
        title="Закрыть день?"
        onClose={() => setClosing(false)}
        footer={
          <>
            <button type="button" className="btn ghost" onClick={() => setClosing(false)}>
              Отмена
            </button>
            <button
              type="button"
              className="btn primary"
              onClick={() => {
                update(closeDay);
                setClosing(false);
              }}
            >
              Закрыть день
            </button>
          </>
        }
      >
        <p>
          {unfilled.checks > 0
            ? `Неотмеченные пункты (${unfilled.checks}) будут записаны как «нет».`
            : 'Все пункты отмечены.'}
        </p>
        {unfilled.meals > 0 && <p>Приёмы пищи без записи ({unfilled.meals}) будут отмечены как пропуск.</p>}
        {unfilled.fields.length > 0 && <p className="muted">Не заполнено: {unfilled.fields.join(', ')}.</p>}
        <p className="muted small">Потом день можно открыть снова и исправить.</p>
      </Sheet>
    </div>
  );
}
