import { memo, useEffect, useRef, useState, type ChangeEvent } from 'react';
import { SCHEMA_VERSION } from '../config';
import { db, getMeta, replaceAllDays, setMeta } from '../db';
import { useLive } from '../hooks';
import { buildBackup, buildClaudeExport, parseBackup, type BackupFile } from '../lib/export';
import { downloadFile, shareFile } from '../lib/share';
import { addDays, formatDateTime, localISO } from '../lib/time';
import { Chips, Sheet } from './ui';

const PERIODS = [
  { key: '7', label: '7 дней' },
  { key: '30', label: '30 дней' },
] as const;
type PeriodKey = (typeof PERIODS)[number]['key'];

export const DataScreen = memo(function DataScreen({ today }: { today: string }) {
  const metaQ = useLive(
    async () => ({ last: await getMeta<string>('lastBackupAt'), count: await db.days.count() }),
    [],
  );
  const [period, setPeriod] = useState<PeriodKey>('7');
  const [msg, setMsg] = useState<string | null>(null);
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const [pending, setPending] = useState<{ file: BackupFile; name: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    navigator.storage?.persisted?.().then(setPersisted, () => setPersisted(null));
  }, []);

  async function exportForClaude(mode: 'share' | 'download') {
    const from = addDays(today, -(Number(period) - 1));
    const days = await db.days.where('date').between(addDays(from, -7), today, true, true).toArray();
    const json = JSON.stringify(buildClaudeExport(days, from, today, new Date()), null, 2);
    const name = `tracker_${from}_${today}.json`;
    if (mode === 'download') {
      downloadFile(name, json);
      setMsg(`Файл ${name} сохранён в «Загрузки».`);
      return;
    }
    const r = await shareFile(name, json);
    if (r === 'shared') setMsg('Файл отправлен.');
    else if (r === 'cancelled') setMsg('Отправка отменена.');
    else setMsg(`Поделиться не получилось — файл ${name} сохранён в «Загрузки».`);
  }

  async function backup(mode: 'share' | 'download') {
    const days = await db.days.toArray();
    const json = JSON.stringify(buildBackup(days, new Date()));
    const name = `tracker-backup_${today}.json`;
    let r: 'shared' | 'downloaded' | 'cancelled' = 'downloaded';
    if (mode === 'download') downloadFile(name, json);
    else r = await shareFile(name, json);
    if (r === 'cancelled') {
      setMsg('Резервная копия не сохранена.');
      return;
    }
    await setMeta('lastBackupAt', localISO(new Date()));
    setMsg(r === 'shared' ? 'Резервная копия отправлена.' : `Резервная копия ${name} сохранена в «Загрузки».`);
  }

  async function onPick(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    try {
      setPending({ file: parseBackup(await f.text()), name: f.name });
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Не удалось прочитать файл.');
    }
  }

  async function confirmRestore() {
    if (!pending) return;
    const n = pending.file.days.length;
    await replaceAllDays(pending.file.days);
    setPending(null);
    setMsg(`Данные восстановлены: ${n} дн.`);
  }

  async function requestPersist() {
    try {
      setPersisted(await navigator.storage.persist());
    } catch {
      setPersisted(null);
    }
  }

  const last = metaQ.value?.last;

  return (
    <div className="screen">
      <header className="screen-head">
        <h1>Данные</h1>
      </header>
      {msg && (
        <div className="msg" role="status">
          {msg}
        </div>
      )}

      <section className="card">
        <h3>Выгрузка для Claude</h3>
        <p className="muted small">
          Данные за период, описание полей и шкал. Отправьте файл в проект Claude для разбора.
        </p>
        <div className="data-actions">
          <Chips single options={PERIODS} value={[period]} onChange={(v) => v[0] && setPeriod(v[0])} />
          <div className="btn-row">
            <button type="button" className="btn primary" onClick={() => void exportForClaude('share')}>
              Поделиться
            </button>
            <button type="button" className="btn" onClick={() => void exportForClaude('download')}>
              Скачать
            </button>
          </div>
        </div>
      </section>

      <section className="card">
        <h3>Резервная копия</h3>
        <p className="muted small">
          Все данные одним файлом. Сохраните его в Google Диск или «Загрузки» — из него можно всё восстановить.
        </p>
        <p className="small">
          Последняя копия: <b>{last ? formatDateTime(last) : 'ещё не было'}</b>
        </p>
        <div className="btn-row">
          <button type="button" className="btn primary" onClick={() => void backup('share')}>
            Поделиться
          </button>
          <button type="button" className="btn" onClick={() => void backup('download')}>
            Скачать
          </button>
        </div>
      </section>

      <section className="card">
        <h3>Восстановление</h3>
        <p className="muted small">Заменит все данные в приложении данными из файла резервной копии.</p>
        <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={(e) => void onPick(e)} />
        <button type="button" className="btn" onClick={() => fileRef.current?.click()}>
          Выбрать файл
        </button>
      </section>

      <section className="card">
        <h3>Хранилище</h3>
        <p className="small">
          Дней в трекере: <b>{metaQ.value?.count ?? 0}</b>
        </p>
        <p className="small">
          Постоянное хранилище:{' '}
          <b>{persisted === true ? 'включено' : persisted === false ? 'не подтверждено' : 'неизвестно'}</b>
        </p>
        {persisted !== true && (
          <>
            <p className="muted small">
              Без него браузер может удалить данные при нехватке места. Обычно Chrome включает его сам, когда
              приложение установлено на главный экран.
            </p>
            <button type="button" className="btn" onClick={() => void requestPersist()}>
              Запросить
            </button>
          </>
        )}
        <p className="muted small" style={{ marginTop: 10 }}>
          ⚠ Очистка данных сайтов в Chrome удалит и данные трекера.
        </p>
      </section>

      <p className="about">
        Версия {__APP_VERSION__} · сборка {__BUILD_DATE__} · схема данных {SCHEMA_VERSION}
      </p>

      <Sheet
        open={pending !== null}
        title="Восстановить данные?"
        onClose={() => setPending(null)}
        footer={
          <>
            <button type="button" className="btn ghost" onClick={() => setPending(null)}>
              Отмена
            </button>
            <button type="button" className="btn primary" onClick={() => void confirmRestore()}>
              Заменить данные
            </button>
          </>
        }
      >
        {pending && (
          <>
            <p>
              Файл <b>{pending.name}</b>
              {pending.file.exportedAt ? ` от ${formatDateTime(pending.file.exportedAt)}` : ''}: дней —{' '}
              {pending.file.days.length}.
            </p>
            <p className="muted">Все текущие данные в приложении будут заменены. Отменить это нельзя.</p>
          </>
        )}
      </Sheet>
    </div>
  );
});
