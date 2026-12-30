import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { decide, LIMITS, PICKS } from '../lib/kural.js';

test('karar kuralı', () => {
  assert.equal(decide({ gain: 15, cut: 70, daysToSale: 78 }), 'BEKLE'); // geçmişte belirgin biçimde ucuzdu
  assert.equal(decide({ gain: 14, cut: 70, daysToSale: 5 }), 'AL'); // fark küçük, indirimi zaten yüksek
  assert.equal(decide({ gain: 0, cut: 0, daysToSale: 5 }), 'BEKLE'); // büyük indirim kapıda
  assert.equal(decide({ gain: 0, cut: 0, daysToSale: 45 }), 'BEKLE');
  assert.equal(decide({ gain: 0, cut: 10, daysToSale: 5 }), 'AL'); // indirimde ve gördüğü en iyi fiyatta
  assert.equal(decide({ gain: 0, cut: 0, daysToSale: 46 }), 'AL'); // yakında büyük indirim yok
  assert.equal(decide({ gain: 0, cut: 0, daysToSale: null }), 'AL'); // takvim bilinmiyor
});

test("SKILL.md'deki sayılar koddaki sınırlarla aynı", async () => {
  const skill = await readFile(new URL('../skills/al-mi-bekle-mi/SKILL.md', import.meta.url), 'utf8');
  assert.match(skill, new RegExp(`beklersen_ucuzlar_yuzde\` en az ${LIMITS.gain} `));
  assert.match(skill, new RegExp(`en çok ${LIMITS.days} gün kaldıysa`));
  assert.match(skill, /`indirim_yuzde` 0 ise/);
  assert.match(skill, new RegExp(`BEKLE çıkanları al, en çok ${PICKS.waits} tane`));
  assert.match(skill, new RegExp(`populerlik_sirasi\` en çok ${PICKS.top} olan`));
});
