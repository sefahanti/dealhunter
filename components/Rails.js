import { isAffiliate } from '../lib/affiliate.js';
import { formatMoney } from '../lib/format.js';
import { STORES } from '../lib/stores.js';
import Tag from './Tag.js';

// Raf görünümü: her mağaza bir ray, etiket fiyatın olduğu yerde asılı.
// Kalın kısım bugünkü fiyat, ince kısım liste fiyatına kadar olan indirim.
export default function Rails({ offers, links = true }) {
  const longest = Math.max(1, ...offers.map((offer) => offer.list_try_minor));
  return (
    <ol className="rails">
      {offers.map((offer, i) => (
        <li
          key={offer.store}
          style={{ '--now': offer.try_minor / longest, '--list': offer.list_try_minor / longest }}
        >
          <span className="rail-store">{STORES[offer.store].label}</span>
          <span className="rail">
            {offer.discount_pct > 0 && <span className="rail-list" />}
            <span className="rail-now" />
            <Tag offer={offer} quiet={i > 0} />
          </span>
          <span className="rail-note">{note(offer)}</span>
          {links && (
            <a
              className="button"
              href={`/git/${offer.listing_id}`}
              target="_blank"
              rel={isAffiliate(offer.store) ? 'sponsored nofollow noopener' : 'nofollow noopener'}
            >
              {STORES[offer.store].go}
            </a>
          )}
        </li>
      ))}
    </ol>
  );
}

// "Steam anahtarı, mağazada $8,32, liste fiyatı $20,99"
function note({ store, on_pc, currency, amount_minor, list_minor, discount_pct }) {
  const parts = [
    on_pc && STORES[store].kind,
    currency !== 'TRY' && `mağazada ${formatMoney(amount_minor, currency)}`,
    discount_pct > 0 ? `liste fiyatı ${formatMoney(list_minor, currency)}` : 'indirim yok',
  ];
  const text = parts.filter(Boolean).join(', ');
  return text[0].toLocaleUpperCase('tr') + text.slice(1);
}
