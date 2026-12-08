import { useState } from 'react';
import { SNACK_REASONS, type SnackReason } from '../config';
import { nowHHMM } from '../lib/time';
import type { Snack } from '../types';
import { Chips, Sheet } from './ui';

interface Props {
  snack: Snack | null;
  defaultTime?: string;
  onClose: () => void;
  onSave: (s: Snack) => void;
  onDelete: (id: string) => void;
}

function newId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function SnackSheet({ snack, defaultTime, onClose, onSave, onDelete }: Props) {
  const [time, setTime] = useState(snack?.time ?? defaultTime ?? '');
  const [food, setFood] = useState(snack?.food ?? '');
  const [amount, setAmount] = useState(snack?.amount ?? '');
  const [reason, setReason] = useState<SnackReason[]>(snack?.reason ? [snack.reason] : []);
  const [error, setError] = useState('');

  const save = () => {
    if (!time) {
      setError('Укажите время.');
      return;
    }
    if (!food.trim()) {
      setError('Напишите, что съели.');
      return;
    }
    onSave({
      id: snack?.id ?? newId(),
      time,
      food: food.trim(),
      amount: amount.trim() || undefined,
      reason: reason[0],
    });
  };

  const footer = (
    <>
      {snack && (
        <button
          type="button"
          className="btn ghost"
          onClick={() => {
            if (window.confirm('Удалить этот перекус?')) onDelete(snack.id);
          }}
        >
          Удалить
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
    <Sheet open title="Перекус вне плана" onClose={onClose} footer={footer}>
      <div className="field">
        <span>Время</span>
        <div className="row-inline">
          <input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
          <button type="button" className="btn small" onClick={() => setTime(nowHHMM(new Date()))}>
            Сейчас
          </button>
        </div>
      </div>
      <label className="field">
        <span>Что</span>
        <input type="text" value={food} placeholder="печенье" onChange={(e) => setFood(e.target.value)} />
      </label>
      <label className="field">
        <span>Сколько, примерно</span>
        <input type="text" value={amount} placeholder="3 шт" onChange={(e) => setAmount(e.target.value)} />
      </label>
      <div className="field">
        <span>Причина</span>
        <Chips single options={SNACK_REASONS} value={reason} onChange={setReason} />
      </div>
      {error && <div className="error">{error}</div>}
    </Sheet>
  );
}
