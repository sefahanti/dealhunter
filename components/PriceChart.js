'use client';

import { useEffect, useRef, useState } from 'react';
import { formatDay, formatMoney } from '../lib/format.js';

const HEIGHT = 320;
const TOP = 14;
const BOTTOM = 32;
const whole = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 0 });

// days: ["2026-12-01", ...]   series: [{ store, label, values: [kuruş ya da null, ...] }]
export default function PriceChart({ title, days, series }) {
  const frame = useRef(null);
  const [width, setWidth] = useState(760);
  const [active, setActive] = useState(null);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(260, entry.contentRect.width)));
    observer.observe(frame.current);
    return () => observer.disconnect();
  }, []);

  const narrow = width < 560;
  const left = narrow ? 46 : 58;
  const right = narrow ? 12 : 136; // geniş ekranda mağaza adı çizginin ucuna yazılır
  const plotWidth = width - left - right;
  const plotHeight = HEIGHT - TOP - BOTTOM;
  const last = days.length - 1;

  const { max, ticks } = axis(Math.max(...series.flatMap((s) => s.values.filter((v) => v != null))));
  // Her gün bir aralıktır: fiyat o günün başından sonuna kadar geçerlidir.
  const x = (i) => left + (i / days.length) * plotWidth;
  const y = (value) => TOP + plotHeight * (1 - value / max);

  const dayTicks = [...new Set(range(narrow ? 3 : 5).map((i, _, all) => Math.round((i * last) / (all.length - 1))))];
  const ends = spread(series.filter((s) => s.values[last] != null).map((s) => ({ ...s, y: y(s.values[last]) })));

  const at = (i) =>
    series
      .filter((s) => s.values[i] != null)
      .map((s) => ({ ...s, value: s.values[i] }))
      .sort((a, b) => a.value - b.value);

  const pick = (event) => {
    const box = event.currentTarget.getBoundingClientRect();
    setActive(clamp(Math.floor(((event.clientX - box.left - left) / plotWidth) * days.length), last));
  };

  const onKeyDown = (event) => {
    const from = active ?? last;
    const next = { ArrowLeft: from - 1, ArrowRight: from + 1, Home: 0, End: last }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    setActive(clamp(next, last));
  };

  const shown = active ?? last;
  const dotX = active === null ? x(days.length) : x(active + 0.5);
  return (
    <figure className="chart">
      {series.length > 1 && (
        <ul className="legend">
          {series.map((s) => (
            <li key={s.store} data-store={s.store}>
              {s.label}
            </li>
          ))}
        </ul>
      )}
      <div className="chart-frame" ref={frame}>
        <svg width={width} height={HEIGHT} role="img" aria-label={`${title}: gün gün TL fiyatı`}>
          {ticks.map((value) => (
            <g key={value}>
              <line className="chart-grid" x1={left} x2={left + plotWidth} y1={y(value)} y2={y(value)} />
              <text className="chart-tick" x={left - 10} y={y(value)} dy="0.32em" textAnchor="end">
                {whole.format(value / 100)}
              </text>
            </g>
          ))}
          {dayTicks.map((i) => (
            <text
              key={i}
              className="chart-tick"
              x={i === 0 ? left : i === last ? left + plotWidth : x(i + 0.5)}
              y={HEIGHT - 8}
              textAnchor={i === 0 ? 'start' : i === last ? 'end' : 'middle'}
            >
              {formatDay(days[i])}
            </text>
          ))}
          {active !== null && (
            <line className="chart-cross" x1={dotX} x2={dotX} y1={TOP} y2={TOP + plotHeight} />
          )}
          {series.map((s) => (
            <path key={s.store} className="chart-line" data-store={s.store} d={steps(s.values, x, y)} />
          ))}
          {at(shown).map((s) => (
            <circle key={s.store} className="chart-dot" data-store={s.store} cx={dotX} cy={y(s.value)} r="5" />
          ))}
          {!narrow &&
            active === null &&
            ends.map((s) => (
              <text key={s.store} className="chart-end" x={left + plotWidth + 12} y={s.y} dy="0.32em">
                {s.label}
              </text>
            ))}
        </svg>
        <div
          className="chart-touch"
          role="slider"
          tabIndex={0}
          aria-label="Gün seç"
          aria-valuemin={0}
          aria-valuemax={last}
          aria-valuenow={shown}
          aria-valuetext={`${formatDay(days[shown])}: ${at(shown)
            .map((s) => `${s.label} ${formatMoney(s.value)}`)
            .join(', ')}`}
          onPointerDown={pick}
          onPointerMove={pick}
          onPointerLeave={() => setActive(null)}
          onBlur={() => setActive(null)}
          onKeyDown={onKeyDown}
        />
        {active !== null && (
          <div className="chart-tip" data-side={dotX > width / 2 ? 'left' : 'right'} style={{ left: dotX }}>
            <strong>{formatDay(days[active])}</strong>
            {at(active).map((s) => (
              <span key={s.store} data-store={s.store}>
                {s.label} <b>{formatMoney(s.value)}</b>
              </span>
            ))}
          </div>
        )}
      </div>
    </figure>
  );
}

const range = (n) => Array.from({ length: n }, (_, i) => i);
const clamp = (i, last) => Math.min(last, Math.max(0, i));

// Fiyat değiştiği gün dik iner ya da çıkar, arada düz gider.
function steps(values, x, y) {
  let path = '';
  let open = false;
  values.forEach((value, i) => {
    if (value != null) path += `${open ? 'V' : `M${x(i)} `}${y(value)}H${x(i + 1)}`;
    open = value != null;
  });
  return path;
}

// Sıfırdan başlayan, yuvarlak aralıklı eksen
function axis(highest) {
  const power = 10 ** Math.floor(Math.log10(Math.max(highest, 1) / 4));
  const unit = power * [1, 2, 2.5, 5, 10].find((m) => highest / (power * m) <= 4);
  const count = Math.max(1, Math.ceil(highest / unit));
  return { max: unit * count, ticks: range(count + 1).map((i) => i * unit) };
}

// Çizgi uçlarındaki yazılar üst üste binmesin
function spread(items, gap = 18) {
  const sorted = items.sort((a, b) => a.y - b.y);
  sorted.forEach((item, i) => {
    if (i > 0) item.y = Math.max(item.y, sorted[i - 1].y + gap);
  });
  return sorted;
}
