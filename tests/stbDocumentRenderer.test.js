import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { renderSTBDocumentHTML } from '../js/alpine/renderers/stbDocumentRenderer.js';
import { DEFAULT_LOGO_DATA_URI } from '../js/config/defaultLogo.js';
import { createEmptySTB } from '../js/domain/stbDocument.js';

describe('Presentation: stbDocumentRenderer', () => {
  it('renders official Agrinas default logo, A4 table colgroup, and blank signature line', () => {
    const stb = createEmptySTB({ defaultPenerima: 'KDKMP BANJARSARI WETAN' });
    stb.noDO = '365743-RPS';
    stb.noPO = 'R43232';
    stb.tanggal = '2026-07-11';
    stb.jam = '15:51';
    stb.pengirim = 'PT INDOMARCO ADI PRIMA';
    stb.alamatPengirim = 'Baris 1\r\nBaris 2';

    const html = renderSTBDocumentHTML(stb, { minRows: 5, customLogo: null });

    assert.ok(html.includes(DEFAULT_LOGO_DATA_URI));
    assert.ok(html.includes('SURAT TERIMA BARANG'));
    assert.ok(html.includes('<colgroup>'));
    assert.ok(html.includes('Baris 1<br/>Baris 2'));
    assert.ok(html.includes('(<span class="stb-sign-line"></span>)'));
    assert.ok(html.includes('<td class="stb-col-center">5</td>'));
  });

  it('escapes untrusted HTML across metadata and item fields to prevent XSS', () => {
    const stb = createEmptySTB({});
    stb.noDO = '<img src=x onerror=alert(1)>';
    stb.alamatPengirim = '<b>Alamat</b>\nBaris 2';
    stb.items[0].nama = '<script>evil()</script>';

    const html = renderSTBDocumentHTML(stb, { minRows: 0, customLogo: 'javascript:alert(1)' });

    assert.ok(!html.includes('<script>evil()</script>'));
    assert.ok(!html.includes('<img src=x onerror=alert(1)>'));
    assert.ok(!html.includes('javascript:alert(1)'));
    assert.ok(html.includes('&lt;b&gt;Alamat&lt;/b&gt;<br/>Baris 2'));
  });

  it('wraps both Dibuat Oleh and Diterima Oleh names in single parentheses', () => {
    const stb = createEmptySTB({});
    stb.dibuatOleh = 'Lenis Nur K.';
    stb.diterimaOleh = '(Budi Santoso)';

    const html = renderSTBDocumentHTML(stb, { minRows: 0 });

    assert.ok(html.includes('<div class="stb-sign-name">( Lenis Nur K. )</div>'));
    assert.ok(html.includes('<div class="stb-sign-name">( Budi Santoso )</div>'));
    assert.ok(!html.includes('( ('));
  });
});
