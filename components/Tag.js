import { formatMoney } from '../lib/format.js';

// Fiyat etiketi. Rengi mağazayı söyler; quiet verilirse renksiz kalır.
export default function Tag({ offer, quiet = false, big = false }) {
  const [lira, kurus] = formatMoney(offer.try_minor).replace(' TL', '').split(',');
  return (
    <span className="tag" data-store={quiet ? undefined : offer.store} data-size={big ? 'big' : undefined}>
      <span className="sr-only">
        {formatMoney(offer.try_minor)}
        {offer.discount_pct > 0 && `, yüzde ${offer.discount_pct} indirimli`}
      </span>
      {offer.discount_pct > 0 && (
        <span className="tag-cut" aria-hidden="true">
          %{offer.discount_pct}
        </span>
      )}
      <span className="tag-price" aria-hidden="true">
        {lira}
        <sup>,{kurus}</sup>
        <small>TL</small>
      </span>
    </span>
  );
}
