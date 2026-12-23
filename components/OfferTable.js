import { formatMoney, formatPrice, timeLeft } from '../lib/format.js';
import { isAffiliate } from '../lib/affiliate.js';
import { STORES } from '../lib/stores.js';
import PriceTag from './PriceTag.js';

// Oyunun mağazalardaki fiyatları, ucuzdan pahalıya
export default function OfferTable({ offers }) {
  const best = offers[0]?.try_minor;
  return (
    <ol className="offers">
      {offers.map((offer) => {
        const left = offer.sale_ends_at && timeLeft(offer.sale_ends_at);
        const extra = offer.try_minor - best;
        return (
          <li key={offer.listing_id} data-best={!extra || undefined}>
            <div className="offer-store">
              <span className="store" data-store={offer.store}>
                {STORES[offer.store].label}
              </span>
              <small>{details(offer, left)}</small>
            </div>
            <p className="offer-gap">{extra ? `${formatPrice(Math.round(extra / 100) * 100)} daha pahalı` : 'En ucuz'}</p>
            <PriceTag price={offer.try_minor} list={offer.list_try_minor} discount={offer.discount_pct} size="large" />
            <a
              className={extra ? 'button quiet' : 'button'}
              href={`/git/${offer.listing_id}`}
              target="_blank"
              rel={isAffiliate(offer.store) ? 'sponsored noopener' : 'nofollow noopener'}
            >
              {STORES[offer.store].go}
            </a>
          </li>
        );
      })}
    </ol>
  );
}

function details(offer, left) {
  const notes = [];
  if (offer.store !== 'xbox') notes.push(STORES[offer.store].kind);
  else notes.push(offer.on_pc ? STORES.xbox.kind : 'Yalnızca konsolda oynanır');
  if (offer.currency !== 'TRY') notes.push(`Mağazada ${formatMoney(offer.amount_minor, offer.currency)}`);
  if (left && offer.discount_pct > 0) notes.push(`İndirim ${left} sonra bitiyor`);
  return notes.filter(Boolean).join('. ');
}
