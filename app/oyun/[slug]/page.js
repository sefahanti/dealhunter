import { notFound } from 'next/navigation';
import { cache } from 'react';
import Cover from '../../../components/Cover.js';
import PriceChart from '../../../components/PriceChart.js';
import Rails from '../../../components/Rails.js';
import Screenshots from '../../../components/Screenshots.js';
import { getPool } from '../../../lib/db.js';
import { formatDate, formatMoney } from '../../../lib/format.js';
import { gameOffers, getGame, priceChanges, priceHistory } from '../../../lib/queries.js';
import { CONSOLE_STORES, PC_STORES, STORES } from '../../../lib/stores.js';
import { telegramEnabled } from '../../../lib/telegram.js';

export const revalidate = 900;
export const generateStaticParams = () => []; // sayfalar ilk ziyarette oluşturulur

const loadGame = cache(async (slug) => {
  const game = await getGame(getPool(), slug);
  if (!game) return null;
  const offers = await gameOffers(getPool(), game.id);
  return {
    game,
    pc: offers.filter((offer) => PC_STORES.includes(offer.store)),
    consoles: offers.filter((offer) => CONSOLE_STORES.includes(offer.store)),
  };
});

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const data = await loadGame(slug);
  if (!data) return {};
  const { game, pc } = data;
  const price = pc[0] && `${STORES[pc[0].store].at} ${formatMoney(pc[0].try_minor)}`;
  return {
    title: `${game.title} fiyatı`,
    description: price
      ? `${game.title} şu an en ucuz ${price}. Mağazaların Türkiye fiyatlarını karşılaştır, fiyat geçmişine bak.`
      : `${game.title} Türkiye fiyatları ve fiyat geçmişi.`,
    alternates: { canonical: `/oyun/${slug}` },
    openGraph: { title: `${game.title} fiyatı`, images: game.cover_url ? [game.cover_url] : [] },
  };
}

export default async function GamePage({ params }) {
  const { slug } = await params;
  const data = await loadGame(slug);
  if (!data) notFound();
  const { game, pc, consoles } = data;
  const [history, changes] = await Promise.all([priceHistory(getPool(), game.id), priceChanges(getPool(), game.id)]);

  return (
    <article>
      <header className="game-head">
        <Cover title={game.title} src={game.cover_url} eager />
        <div>
          <h1 className="poster">{game.title}</h1>
          <dl className="facts">
            {game.genres.length > 0 && (
              <div>
                <dt>Tür</dt>
                <dd>{game.genres.join(', ')}</dd>
              </div>
            )}
            {game.release_date && (
              <div>
                <dt>Çıkış</dt>
                <dd>{formatDate(game.release_date)}</dd>
              </div>
            )}
          </dl>
          {game.description && <p className="lede">{game.description}</p>}
        </div>
      </header>

      <section>
        <div className="section-head">
          <h2>PC fiyatları</h2>
          <p>{summary(pc)}</p>
        </div>
        <Rails offers={pc} />
      </section>

      {consoles.length > 0 && (
        <section>
          <div className="section-head">
            <h2>Konsol fiyatları</h2>
            <p>Konsol sürümü ayrı bir üründür, PC'de oynanmaz.</p>
          </div>
          <Rails offers={consoles} />
        </section>
      )}

      {pc.length > 0 && telegramEnabled() && <Alarm game={game} best={pc[0]} />}

      <History game={game} history={history} changes={changes} best={pc[0]} />

      <Screenshots title={game.title} images={game.screenshots} />

      {pc.length > 0 && <JsonLd game={game} offers={pc} />}
    </article>
  );
}

function summary(offers) {
  if (!offers.length) return "Bu oyun şu an takip ettiğimiz PC mağazalarında Türkiye'ye satılmıyor.";
  const [best, next] = offers;
  if (!next) return `Takip ettiğimiz PC mağazalarından yalnızca ${STORES[best.store].at} bulduk.`;
  const diff = next.try_minor - best.try_minor;
  if (!diff) return 'İki mağazada fiyat aynı.';
  return `En ucuzu ${STORES[best.store].label}. ${STORES[next.store].than} ${formatMoney(diff)} daha az.`;
}

function Alarm({ game, best }) {
  // Hazır gelen hedef: bugünkü fiyatın yüzde 10 altı
  const suggested = Math.max(1, Math.floor((best.try_minor * 0.9) / 100));
  return (
    <section className="alarm">
      <h2>Fiyat inince haber al</h2>
      <form action="/alarm" target="_blank">
        <input type="hidden" name="oyun" value={game.slug} />
        <label className="field">
          Hedef fiyat (TL)
          <input type="number" name="hedef" min="1" max="99999" required inputMode="numeric" defaultValue={suggested} />
        </label>
        <button type="submit">Telegram'da alarm kur</button>
      </form>
      <p>Telegram açılır, Başlat'a basman yeter. Alarmı istediğin zaman oradan silebilirsin.</p>
    </section>
  );
}

function History({ game, history, changes, best }) {
  if (!history.length) return null;
  const days = [...new Set(history.map((row) => row.day))];
  const series = Object.keys(STORES)
    .filter((store) => history.some((row) => row.store === store))
    .map((store) => {
      const byDay = new Map(history.filter((row) => row.store === store).map((row) => [row.day, row.try_minor]));
      const label = CONSOLE_STORES.includes(store) ? `${STORES[store].label} (konsol)` : STORES[store].label;
      return { store, label, values: days.map((day) => byDay.get(day) ?? null) };
    });

  return (
    <section>
      <div className="section-head">
        <h2>Fiyat geçmişi</h2>
        <p>{historyNote(history, days, best)}</p>
      </div>
      {days.length > 1 && <PriceChart title={`${game.title} fiyat geçmişi`} days={days} series={series} />}
      <details className="changes">
        <summary>Fiyat değişikliklerini tablo olarak göster</summary>
        <table>
          <thead>
            <tr>
              <th scope="col">Tarih</th>
              <th scope="col">Mağaza</th>
              <th scope="col">Fiyat</th>
              <th scope="col">İndirim</th>
            </tr>
          </thead>
          <tbody>
            {changes.map((row) => (
              <tr key={row.store + row.recorded_at}>
                <td>{formatDate(row.recorded_at)}</td>
                <td>{STORES[row.store].label}</td>
                <td>{formatMoney(row.amount_minor, row.currency)}</td>
                <td>{row.discount_pct > 0 ? `%${row.discount_pct}` : 'Yok'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  );
}

function historyNote(history, days, best) {
  if (days.length < 2) return `Bu oyunu ${formatDate(days[0])} tarihinde takibe aldık. Grafik yarından itibaren çizilecek.`;
  const pc = history.filter((row) => PC_STORES.includes(row.store));
  if (!pc.length || !best) return 'TL cinsinden, gün gün.';
  const low = pc.reduce((min, row) => (row.try_minor < min.try_minor ? row : min));
  if (best.try_minor <= low.try_minor) return `Bugünkü fiyat, takip ettiğimiz ${days.length} günün en düşüğü.`;
  return `Takip ettiğimiz ${days.length} günün en düşüğü ${formatMoney(low.try_minor)}: ${formatDate(low.day)}, ${STORES[low.store].label}.`;
}

// Arama motorlarının fiyatı sonuçlarda gösterebilmesi için
function JsonLd({ game, offers }) {
  const data = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: game.title,
    image: game.cover_url ?? undefined,
    description: game.description || undefined,
    offers: {
      '@type': 'AggregateOffer',
      priceCurrency: 'TRY',
      lowPrice: (offers[0].try_minor / 100).toFixed(2),
      highPrice: (offers.at(-1).try_minor / 100).toFixed(2),
      offerCount: offers.length,
    },
  };
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }}
    />
  );
}
