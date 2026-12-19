import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  escapeHTML,
  formatIndonesianDate,
  formatIsoDate,
  formatTime,
  normalizeUppercase,
  sanitizeImageDataUri,
  MAX_LOGO_DATA_URI_LENGTH
} from '../js/domain/formatters.js';
import {
  createEmptyItem,
  createEmptySTB,
  addItem,
  duplicateItem,
  removeItem,
  moveItem,
  updateItem,
  mergeBulkItems,
  applyExpToEmptyItems
} from '../js/domain/stbDocument.js';
import {
  StbValidator,
  createDefaultValidator
} from '../js/domain/validation.js';
import { parseBulkPasteText } from '../js/domain/bulkPasteParser.js';

describe('Domain: formatters', () => {
  it('escapes HTML special characters to prevent XSS', () => {
    const raw = `<script>alert("x'&")</script>`;
    assert.equal(
      escapeHTML(raw),
      '&lt;script&gt;alert(&quot;x&#39;&amp;&quot;)&lt;/script&gt;'
    );
  });

  it('formats valid ISO dates and rejects invalid calendar dates', () => {
    assert.equal(formatIndonesianDate('2026-07-11'), '11 Juli 2026');
    assert.equal(formatIndonesianDate('2026-01-05'), '5 Januari 2026');
    assert.equal(formatIndonesianDate(''), '');
    assert.equal(formatIndonesianDate('2026-01-99'), '2026-01-99');
    assert.equal(formatIndonesianDate('2026-02-30'), '2026-02-30');
    assert.equal(formatIndonesianDate('bad-01-05foo'), 'bad-01-05foo');
  });

  it('formats Date object to YYYY-MM-DD and HH:MM', () => {
    const sampleDate = new Date(2026, 6, 9, 8, 5);
    assert.equal(formatIsoDate(sampleDate), '2026-07-09');
    assert.equal(formatTime(sampleDate), '08:05');
  });

  it('normalizes strings to trimmed uppercase', () => {
    assert.equal(normalizeUppercase('  pt indomarco  '), 'PT INDOMARCO');
    assert.equal(normalizeUppercase(null), '');
  });

  it('accepts safe raster image data URIs and rejects unsafe, whitespace-padded, or oversized payloads', () => {
    const safePng = 'data:image/png;base64,iVBORw0KGgo=';
    assert.equal(sanitizeImageDataUri(safePng), safePng);
    assert.equal(sanitizeImageDataUri('data:image/png;base64,iVBOR w0KGgo='), null);
    assert.equal(sanitizeImageDataUri('data:image/svg+xml;base64,PHN2Zz4='), null);
    assert.equal(sanitizeImageDataUri('javascript:alert(1)'), null);
    assert.equal(sanitizeImageDataUri('" onerror="alert(1)'), null);
    assert.equal(
      sanitizeImageDataUri(`data:image/png;base64,${'A'.repeat(MAX_LOGO_DATA_URI_LENGTH)}`),
      null
    );
    assert.equal(sanitizeImageDataUri(null), null);
  });
});

describe('Domain: stbDocument operations & guards', () => {
  it('creates an empty STB using settings defaults and injected clock', () => {
    const fixedDate = new Date(2026, 6, 11, 15, 51);
    const stb = createEmptySTB({
      defaultPenerima: 'KDKMP SAMBIREJO',
      defaultPembuat: 'Lenis Nur K.',
      now: fixedDate
    });

    assert.equal(stb.id, null);
    assert.equal(stb.tanggal, '2026-07-11');
    assert.equal(stb.jam, '15:51');
    assert.equal(stb.penerima, 'KDKMP SAMBIREJO');
    assert.equal(stb.dibuatOleh, 'Lenis Nur K.');
    assert.equal(stb.items.length, 1);
    assert.equal(stb.items[0].satuan, 'CTN');
    assert.equal(stb.items[0].kondisi, 'Baik');
  });

  it('adds, duplicates, moves, and resets last item safely', () => {
    let items = [createEmptyItem({ nama: 'BERAS 5KG', jumlah: 2 })];
    items = addItem(items);
    assert.equal(items.length, 2);

    items = updateItem(items, 1, 'nama', 'minyak goreng');
    assert.equal(items[1].nama, 'MINYAK GORENG');

    items = moveItem(items, 1, -1);
    assert.equal(items[0].nama, 'MINYAK GORENG');
    assert.equal(items[1].nama, 'BERAS 5KG');

    items = duplicateItem(items, 0);
    assert.equal(items.length, 3);
    assert.equal(items[1].nama, 'MINYAK GORENG');

    items = removeItem(items, 0);
    items = removeItem(items, 0);
    items = removeItem(items, 0);
    assert.equal(items.length, 1);
    assert.equal(items[0].nama, '');
  });

  it('ignores out-of-bounds indices, NaN indices, disallowed fields, and empty bulk merges', () => {
    const base = [createEmptyItem({ nama: 'A' }), createEmptyItem({ nama: 'B' })];

    assert.equal(moveItem(base, 2, -1).length, 2);
    assert.equal(moveItem(base, NaN, -1).length, 2);
    assert.equal(duplicateItem(base, NaN).length, 2);
    assert.equal(removeItem([createEmptyItem({ nama: 'SOLO' })], NaN)[0].nama, 'SOLO');

    const updated = updateItem(base, 0, '__proto__', 'polluted');
    assert.equal(Object.hasOwn(updated[0], '__proto__'), false);

    const mergedEmpty = mergeBulkItems([createEmptyItem()], []);
    assert.equal(mergedEmpty.length, 1);
  });

  it('fills expired text only on rows with empty keterangan', () => {
    const items = [
      createEmptyItem({ nama: 'A', keterangan: 'Exp Mei 2027' }),
      createEmptyItem({ nama: 'B', keterangan: '' }),
      createEmptyItem({ nama: 'C', keterangan: '   ' })
    ];
    const { items: updated, updatedCount } = applyExpToEmptyItems(items, 'Exp April 2027');
    assert.equal(updatedCount, 2);
    assert.equal(updated[0].keterangan, 'Exp Mei 2027');
    assert.equal(updated[1].keterangan, 'Exp April 2027');
    assert.equal(updated[2].keterangan, 'Exp April 2027');
  });
});

describe('Domain: validation (OCP + Anti-Ditolak)', () => {
  it('flags missing required fields, Infinity qty, and rejects summary SKU wording', () => {
    const validator = createDefaultValidator();
    const invalidStb = createEmptySTB({ defaultPenerima: '' });
    invalidStb.items = [
      createEmptyItem({ nama: '14 SKU', spesifikasi: 'Campuran', jumlah: '1e309', keterangan: '' })
    ];

    const result = validator.validate(invalidStb);
    assert.ok(result.errors.some(e => e.includes('No DO')));
    assert.ok(result.errors.some(e => e.includes('No PO')));
    assert.ok(result.errors.some(e => e.includes('Pengirim')));
    assert.ok(result.errors.some(e => e.includes('Penerima')));
    assert.ok(result.errors.some(e => e.includes('rekap ("SKU")')));
    assert.ok(result.errors.some(e => e.includes('Jumlah harus lebih dari 0')));
    // Short name should not append ellipsis
    assert.ok(result.warnings.some(w => w.includes('(14 SKU):')));
  });

  it('passes cleanly for a valid STB BENAR payload', () => {
    const validator = createDefaultValidator();
    const validStb = createEmptySTB({ defaultPenerima: 'KDKMP SAMBIREJO' });
    validStb.noDO = '365743-RPS';
    validStb.noPO = 'R43232';
    validStb.pengirim = 'PT INDOMARCO ADI PRIMA';
    validStb.items = [
      createEmptyItem({
        nama: 'MINYAK GORENG BIMOLI 2L',
        spesifikasi: '6 / CAR',
        jumlah: 10,
        satuan: 'CTN',
        kondisi: 'Baik',
        keterangan: 'Exp Februari 2027'
      })
    ];

    const result = validator.validate(validStb);
    assert.deepEqual(result.errors, []);
    assert.deepEqual(result.warnings, []);
  });

  it('supports extending validation rules without modifying StbValidator (OCP)', () => {
    const customRule = {
      validate(stb) {
        return stb.dibuatOleh.trim() ? {} : { warnings: ['Nama pembuat belum diisi.'] };
      }
    };
    const validator = new StbValidator([customRule]);
    const stb = createEmptySTB({ defaultPembuat: '' });
    const result = validator.validate(stb);
    assert.deepEqual(result.warnings, ['Nama pembuat belum diisi.']);
  });
});

describe('Domain: bulkPasteParser', () => {
  it('prioritizes tab over pipe, preserves decimals, and falls back to Master SKU spec/unit', () => {
    const masterSkus = [
      { id: 'sku-1', name: 'MINYAK GORENG BIMOLI 2L', spec: '6 / CAR', unit: 'CTN' }
    ];
    const raw = [
      'minyak goreng bimoli 2l | | 2.5 | | Exp Februari 2027',
      'BERAS A | PREMIUM\t1 / SAK\t5\tsak\tExp Agustus 2027'
    ].join('\n');

    const parsed = parseBulkPasteText(raw, masterSkus);
    assert.equal(parsed.length, 2);
    assert.equal(parsed[0].jumlah, 2.5);
    assert.equal(parsed[0].spesifikasi, '6 / CAR');
    assert.equal(parsed[1].nama, 'BERAS A | PREMIUM');
    assert.equal(parsed[1].satuan, 'SAK');
  });
});
