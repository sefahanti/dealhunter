// Steam mağazasının kendi sayfalarında kullandığı, anahtar istemeyen adresler.
// Fiyatlar ve satışta olup olmadığı Türkiye'ye göre gelir.
const API = 'https://api.steampowered.com';

export const steamUrl = (method, language, input) => {
  const query = { ...input, context: { language, country_code: 'TR', steam_realm: 1 } };
  return `${API}/${method}/v1/?input_json=${encodeURIComponent(JSON.stringify(query))}`;
};

export const itemsUrl = (appids, language, fields = {}) =>
  steamUrl('IStoreBrowseService/GetItems', language, { ids: appids.map((appid) => ({ appid })), data_request: fields });

export const MEDIA = 'https://shared.fastly.steamstatic.com/store_item_assets/';

// name: header (yatay kapak), library_capsule (dik kapak) ya da library_hero (geniş görsel)
export const imageUrl = (assets, name) =>
  assets?.[name] ? MEDIA + assets.asset_url_format.replace('${FILENAME}', assets[name]) : null;

const ADULT = [3, 4]; // yetişkinlere özel ve sık çıplaklık içeren oyunlar listeye girmez

// Siteye girebilecek kayıtlar: satışta olan ücretli oyunlar. 0: oyun; ek paket, müzik ve yazılım değil.
export const isListable = (item) =>
  item.success === 1 &&
  Boolean(item.visible) &&
  item.type === 0 &&
  !item.is_free &&
  Boolean(item.best_purchase_option) &&
  !item.content_descriptorids?.some((mark) => ADULT.includes(mark));

export function priceOf({ best_purchase_option: price }) {
  if (!price?.final_price_in_cents) return null; // Türkiye'de satışta değil
  const amountMinor = Number(price.final_price_in_cents);
  const saleEnds = price.active_discounts?.[0]?.discount_end_date;
  return {
    currency: currencyOf(price.formatted_final_price),
    amountMinor,
    listMinor: Number(price.original_price_in_cents ?? amountMinor),
    discountPct: price.discount_pct ?? 0,
    saleEndsAt: saleEnds ? new Date(saleEnds * 1000).toISOString() : null,
  };
}

function currencyOf(text = '') {
  if (text.includes('$')) return 'USD';
  if (/₺|TL/.test(text)) return 'TRY';
  throw new Error(`Steam fiyatının para birimi tanınmadı: ${text}`);
}
