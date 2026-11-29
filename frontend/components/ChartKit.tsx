'use client';

// Estilo común para las gráficas (recharts) del panel.

export const chartAxis = {
  tick: { fontFamily: 'var(--font-display)', fontSize: 11, fill: 'var(--muted)' },
  tickLine: false,
  axisLine: false,
  interval: 'preserveStartEnd' as const,
};

type Item = { dataKey?: string | number; name?: string; value?: number | string | null; color?: string; stroke?: string; fill?: string };

export function ChartTooltip({ active, payload, label, unit = '', names = {}, labelFormat }: {
  active?: boolean;
  payload?: Item[];
  label?: string | number;
  unit?: string;
  names?: Record<string, string>;
  labelFormat?: (l: string | number) => string;
}) {
  if (!active || !payload?.length) return null;
  const rows = payload.filter((p) => p.value != null);
  return (
    <div className="chart-tip">
      <div className="chart-tip-label">{labelFormat && label != null ? labelFormat(label) : label}</div>
      {rows.map((p) => {
        const key = String(p.dataKey ?? p.name);
        const color = p.stroke && p.stroke !== 'none' ? p.stroke : p.fill?.startsWith('url') ? p.color : p.fill || p.color;
        return (
          <div key={key} className="chart-tip-row">
            <i style={{ background: color }} />
            <span>{names[key] ?? p.name ?? key}</span>
            <b>{typeof p.value === 'number' ? Math.round(p.value * 10) / 10 : p.value}{unit}</b>
          </div>
        );
      })}
    </div>
  );
}
