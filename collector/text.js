const ENTITIES = { amp: '&', quot: '"', lt: '<', gt: '>', apos: "'", nbsp: ' ' };

// "Kaç &amp; Kovala" → "Kaç & Kovala"
export function decodeEntities(text) {
  return text.replace(/&(?:#(x?[\da-f]+)|(\w+));/gi, (all, code, name) =>
    code ? String.fromCodePoint(Number(code.replace(/^x/i, '0x'))) : (ENTITIES[name] ?? all),
  );
}
