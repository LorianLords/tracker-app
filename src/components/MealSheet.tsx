import { useState } from 'react';
import { MEAL_BY_SLOT, SCALES, type MealSlot } from '../config';
import { classifyDeviation, windowDeviation } from '../lib/day';
import { nowHHMM } from '../lib/time';
import type { Meal } from '../types';
import { Scale, Sheet, StatusDot, devLabel } from './ui';

interface Props {
  slot: MealSlot;
  meal?: Meal;
  plan?: string;
  onClose: () => void;
  onSave: (meal: Meal | null) => void;
}

export function MealSheet({ slot, meal, plan, onClose, onSave }: Props) {
  const def = MEAL_BY_SLOT[slot];
  const [time, setTime] = useState(meal?.time ?? '');
  const [food, setFood] = useState(meal?.food ?? '');
  const [vegetables, setVegetables] = useState(meal?.vegetables ?? '');
  const [kcal, setKcal] = useState(meal?.kcal != null ? String(meal.kcal) : '');
  const [hunger, setHunger] = useState(meal?.hunger);
  const [drowsiness, setDrowsiness] = useState(meal?.drowsiness);
  const [error, setError] = useState('');

  const dev = time ? windowDeviation(time, def) : null;

  const save = () => {
    if (!time) {
      setError('Укажите время приёма.');
      return;
    }
    let kcalNum: number | undefined;
    if (kcal.trim()) {
      kcalNum = Math.round(Number(kcal.trim().replace(',', '.')));
      if (!Number.isFinite(kcalNum) || kcalNum < 0) {
        setError('Калории — это число, например 450.');
        return;
      }
    }
    const result: Meal = { time };
    if (food.trim()) result.food = food.trim();
    if (vegetables.trim()) result.vegetables = vegetables.trim();
    if (kcalNum !== undefined) result.kcal = kcalNum;
    if (hunger != null) result.hunger = hunger;
    if (slot !== 'breakfast' && drowsiness != null) result.drowsiness = drowsiness;
    onSave(result);
  };

  const footer = (
    <>
      {meal && (
        <button
          type="button"
          className="btn ghost"
          onClick={() => {
            if (window.confirm('Очистить запись об этом приёме?')) onSave(null);
          }}
        >
          Очистить
        </button>
      )}
      <button type="button" className="btn ghost" onClick={onClose}>
        Отмена
      </button>
      <button type="button" className="btn primary" onClick={save}>
        Сохранить
      </button>
    </>
  );

  return (
    <Sheet open title={`${def.title} · ${def.start}–${def.end}`} onClose={onClose} footer={footer}>
      <div className="field">
        <span>Время</span>
        <div className="row-inline">
          <input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
          <button type="button" className="btn small" onClick={() => setTime(nowHHMM(new Date()))}>
            Сейчас
          </button>
          {dev !== null && (
            <span className="status-tag">
              <StatusDot status={classifyDeviation(dev)} />
              {devLabel(dev)}
            </span>
          )}
        </div>
      </div>

      {plan && (
        <div className="plan-hint">
          <div>
            <span className="muted">План: </span>
            {plan}
          </div>
          <button type="button" className="btn small" onClick={() => setFood(plan)}>
            Как в плане
          </button>
        </div>
      )}

      <label className="field">
        <span>Что ел</span>
        <textarea
          rows={3}
          value={food}
          placeholder="гречка 150 г, курица 120 г, 2 яйца"
          onChange={(e) => setFood(e.target.value)}
        />
      </label>

      <label className="field">
        <span>
          Овощи <small>какие и сколько; граммы — для салата, капусты</small>
        </span>
        <input
          type="text"
          value={vegetables}
          placeholder="2 помидора, 1 огурец"
          onChange={(e) => setVegetables(e.target.value)}
        />
      </label>

      <label className="field">
        <span>
          Калории <small>необязательно</small>
        </span>
        <input type="text" inputMode="numeric" value={kcal} placeholder="—" onChange={(e) => setKcal(e.target.value)} />
      </label>

      <Scale def={SCALES.hunger} value={hunger} onChange={setHunger} />
      {slot !== 'breakfast' && <Scale def={SCALES.drowsiness} value={drowsiness} onChange={setDrowsiness} />}

      {error && <div className="error">{error}</div>}
    </Sheet>
  );
}
