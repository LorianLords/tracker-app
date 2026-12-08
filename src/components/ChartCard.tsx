import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Chart, type ChartConfiguration } from 'chart.js';

export interface Tile {
  label: string;
  value: string;
  note?: string;
}

export interface TableData {
  head: string[];
  rows: (string | number)[][];
}

function ChartCanvas({ config, height, label }: { config: ChartConfiguration; height: number; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const chart = new Chart(el, config);
    return () => chart.destroy();
  }, [config]);
  return (
    <div className="chart-box" style={{ position: 'relative', height }}>
      <canvas ref={ref} role="img" aria-label={label} />
    </div>
  );
}

export function Tiles({ tiles }: { tiles: Tile[] }) {
  if (tiles.length === 0) return null;
  return (
    <div className="tiles">
      {tiles.map((t) => (
        <div className="tile" key={t.label}>
          <div className="tile-label">{t.label}</div>
          <div className="tile-value">{t.value}</div>
          {t.note && <div className="tile-note">{t.note}</div>}
        </div>
      ))}
    </div>
  );
}

export function ChartCard({
  title,
  subtitle,
  tiles,
  config,
  table,
  height = 220,
  emptyText,
  children,
}: {
  title: string;
  subtitle?: string;
  tiles?: Tile[];
  config?: ChartConfiguration;
  table?: TableData;
  height?: number;
  emptyText?: string;
  children?: ReactNode;
}) {
  const [showTable, setShowTable] = useState(false);
  const canTable = !!config && !!table && table.rows.length > 0;
  return (
    <section className="card chart-card">
      <div className="card-head">
        <div>
          <h3>{title}</h3>
          {subtitle && <p className="muted small">{subtitle}</p>}
        </div>
        {canTable && (
          <button type="button" className="link-btn" onClick={() => setShowTable((s) => !s)}>
            {showTable ? 'График' : 'Таблица'}
          </button>
        )}
      </div>
      {tiles && <Tiles tiles={tiles} />}
      {emptyText && <p className="empty">{emptyText}</p>}
      {config &&
        (showTable && table ? (
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  {table.head.map((h) => (
                    <th key={h}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {table.rows.map((r, i) => (
                  <tr key={i}>
                    {r.map((c, j) => (
                      <td key={j}>{c}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <ChartCanvas config={config} height={height} label={title} />
        ))}
      {children}
    </section>
  );
}
