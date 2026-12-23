// npm run report — kayıtlı fiyatları mağaza mağaza karşılaştırır, popüler oyunlar başta.
import { pathToFileURL } from 'node:url';
import { withDb } from '../lib/db.js';
import { formatMoney } from '../lib/format.js';
import { currentPrices } from '../lib/queries.js';
import { STORES } from '../lib/stores.js';

export async function printReport(db, limit) {
  const games = new Map();
  for (const row of await currentPrices(db, limit)) {
    if (!games.has(row.game_id)) games.set(row.game_id, []);
    games.get(row.game_id).push(row);
  }

  const ids = Object.keys(STORES);
  const lines = [['Oyun', ...ids.map((id) => STORES[id].label), "PC'de en ucuz"]];
  for (const rows of games.values()) {
    const cells = ids.map((id) => priceCell(rows.find((row) => row.store === id)));
    lines.push([rows[0].title.slice(0, 34), ...cells, cheapest(rows)]);
  }

  const widths = lines[0].map((_, col) => Math.max(...lines.map((line) => line[col].length)));
  console.log();
  for (const line of lines) {
    console.log(line.map((cell, col) => cell.padEnd(widths[col])).join('  ').trimEnd());
  }
}

function priceCell(row) {
  if (!row) return '-';
  const price = row.try_minor == null ? formatMoney(row.amount_minor, row.currency) : formatMoney(row.try_minor);
  return row.discount_pct ? `${price} (-%${row.discount_pct})` : price;
}

// Satırlar TL karşılığına göre sıralı gelir.
function cheapest(rows) {
  const pc = rows.filter((row) => row.on_pc && row.try_minor != null);
  if (pc.length < 2) return '';
  const diff = pc[1].try_minor - pc[0].try_minor;
  return diff ? `${STORES[pc[0].store].label} (${formatMoney(diff)} fark)` : 'aynı';
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) await withDb((db) => printReport(db));
