import { formatPrice } from '../lib/format.js';

// İndirim büyüdükçe etiketin rengi parlar.
const level = (discount) => (discount >= 75 ? 3 : discount >= 50 ? 2 : 1);

export default function PriceTag({ price, list, discount, size }) {
  const reduced = discount > 0 && list > price;
  return (
    <span className="price" data-size={size}>
      {reduced && (
        <span className="cut" data-level={level(discount)}>
          <span className="sr-only">İndirim </span>%{discount}
        </span>
      )}
      <span className="price-numbers">
        {reduced && (
          <s>
            <span className="sr-only">Liste fiyatı </span>
            {formatPrice(list)}
          </s>
        )}
        <b>{formatPrice(price)}</b>
      </span>
    </span>
  );
}
