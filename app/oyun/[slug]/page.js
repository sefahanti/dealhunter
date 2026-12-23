import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import Gallery from '../../../components/Gallery.js';
import GameCard from '../../../components/GameCard.js';
import OfferTable from '../../../components/OfferTable.js';
import PriceChart from '../../../components/PriceChart.js';
import PriceTag from '../../../components/PriceTag.js';
import Row from '../../../components/Row.js';
import SaveButtons from '../../../components/SaveButtons.js';
import ShareButton from '../../../components/ShareButton.js';
import { getPool } from '../../../lib/db.js';
import { FEATURES, TURKISH } from '../../../lib/features.js';
import { formatCount, formatDate, formatMoney, formatPrice } from '../../../lib/format.js';
import { GENRES } from '../../../lib/genres.js';
import { gameOffers, getGame, priceChanges, priceHistory, similarGames } from '../../../lib/queries.js';
import { STORES, storeAt } from '../../../lib/stores.js';
import { telegramEnabled } from '../../../lib/telegram.js';

export const revalidate = 900;
export const generateStaticParams = () => []; // sayfalar ilk ziyarette oluşturulur

const loadGame = cache(async (slug) => {
  const game = await getGame(getPool(), slug);
  if (!game) return null;
  const offers = await gameOffers(getPool(), game.id);
  return {
    game,
    pc: offers.filter((offer) => offer.on_pc),
    consoles: offers.filter((offer) => !offer.on_pc),
  };
});

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const data = await loadGame(slug);
  if (!data) return {};
  const { game, pc } = data;
  const price = pc[0] && `${storeAt(pc[0])} ${formatMoney(pc[0].try_minor)}`;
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
  const db = getPool();
  const [history, changes, similar] = await Promise.all([
    priceHistory(db, game.id),
    priceChanges(db, game.id),
    similarGames(db, game, 12),
  ]);
  const best = pc[0] ?? consoles[0];

  return (
    <article className="game">
      {game.hero_url && <div className="backdrop" style={{ backgroundImage: `url("${game.hero_url}")` }} />}

      <header className="game-head">
        <div>
          <h1>{game.title}</h1>
          <Genres names={game.genres} />
        </div>
        <div className="game-actions">
          <SaveButtons slug={game.slug} title={game.title} price={best?.try_minor ?? null} labels />
          <ShareButton title={game.title} />
        </div>
      </header>

      <div className="game-top">
        <Gallery title={game.title} trailer={game.trailer_url} images={game.screenshots} cover={game.cover_url} />
        <aside className="panel game-facts">
          {best && <BuyBox offers={pc.length ? pc : consoles} />}
          {game.description && <p>{game.description}</p>}
          <Facts game={game} />
        </aside>
      </div>

      <section>
        <div className="section-head">
          <h2>PC fiyatları</h2>
          <p>{summary(pc)}</p>
        </div>
        {pc.length > 0 && <OfferTable offers={pc} />}
      </section>

      {consoles.length > 0 && (
        <section>
          <div className="section-head">
            <h2>Konsol fiyatları</h2>
            <p>Bu oyunun konsol sürümü ayrı bir üründür, PC'de oynanmaz.</p>
          </div>
          <OfferTable offers={consoles} />
        </section>
      )}

      {pc.length > 0 && telegramEnabled() && <Alarm game={game} best={pc[0]} />}

      <History game={game} history={history} changes={changes} best={pc[0]} />

      {similar.length > 0 && (
        <Row title="Benzer oyunlar">
          {similar.map((item) => (
            <GameCard key={item.slug} game={item} />
          ))}
        </Row>
      )}

      {pc.length > 0 && <JsonLd game={game} offers={pc} />}
    </article>
  );
}

// En ucuz fiyat, sayfa açılır açılmaz görünsün
function BuyBox({ offers }) {
  const [best] = offers;
  const steam = offers.find((offer) => offer.store === 'steam');
  const saving = steam ? steam.try_minor - best.try_minor : 0;
  return (
    <div className="buy">
      <div>
        <span className="store" data-store={best.store}>
          {STORES[best.store].label}
        </span>
        <PriceTag price={best.try_minor} list={best.list_try_minor} discount={best.discount_pct} size="large" />
      </div>
      {saving >= 100 && <p className="good">Steam'den {formatPrice(Math.round(saving / 100) * 100)} ucuz</p>}
      <a className="button" href={`/git/${best.listing_id}`} target="_blank" rel="nofollow noopener">
        {STORES[best.store].go}
      </a>
    </div>
  );
}

function Genres({ names }) {
  const slugs = new Map(GENRES.map((genre) => [genre.name, genre.slug]));
  const known = names.filter((name) => slugs.has(name)).slice(0, 6);
  if (!known.length) return null;
  return (
    <ul className="chips" aria-label="Türler">
      {known.map((name) => (
        <li key={name}>
          <Link className="chip" href={`/tur/${slugs.get(name)}`}>
            {name}
          </Link>
        </li>
      ))}
    </ul>
  );
}

function Facts({ game }) {
  const features = game.features.map((id) => FEATURES[id]).filter(Boolean);
  const facts = [
    game.review_pct && ['Beğenilme', `%${game.review_pct} (${formatCount(game.review_count)} Steam yorumu)`],
    ['Dil', TURKISH[game.turkish]],
    features.length > 0 && ['Oynanış', features.join(', ')],
    game.release_date && ['Çıkış', formatDate(game.release_date)],
    game.developer && ['Geliştirici', game.developer],
    game.publisher && game.publisher !== game.developer && ['Yayıncı', game.publisher],
  ].filter(Boolean);
  return (
    <dl className="facts">
      {facts.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function summary(offers) {
  if (!offers.length) return "Bu oyun şu an takip ettiğimiz PC mağazalarında Türkiye'ye satılmıyor.";
  const [best, next] = offers;
  if (!next) return `Takip ettiğimiz PC mağazalarından yalnızca ${storeAt(best)} bulduk.`;
  const diff = next.try_minor - best.try_minor;
  if (diff < 100) return 'En ucuz iki mağazada fiyat neredeyse aynı.';
  return `En ucuzu ${STORES[best.store].label}. ${STORES[next.store].than} ${formatPrice(Math.round(diff / 100) * 100)} daha az.`;
}

function Alarm({ game, best }) {
  // Hazır gelen hedef: bugünkü fiyatın yüzde 10 altı
  const suggested = Math.max(1, Math.floor((best.try_minor * 0.9) / 100));
  return (
    <section className="panel alarm">
      <h2>Fiyat inince haber al</h2>
      <form action="/alarm" target="_blank">
        <input type="hidden" name="oyun" value={game.slug} />
        <label className="field">
          Hedef fiyat (TL)
          <input type="number" name="hedef" min="1" max="99999" required inputMode="numeric" defaultValue={suggested} />
        </label>
        <button type="submit" className="button">Telegram'da alarm kur</button>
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
      const rows = history.filter((row) => row.store === store);
      const byDay = new Map(rows.map((row) => [row.day, row.try_minor]));
      const label = STORES[store].label + (rows[0].on_pc ? '' : ' (konsol)');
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
  const pc = history.filter((row) => row.on_pc);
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
