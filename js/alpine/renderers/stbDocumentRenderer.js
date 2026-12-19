import { DEFAULT_LOGO_DATA_URI } from '../../config/defaultLogo.js';
import {
  clampMinRows,
  escapeHTML,
  formatIndonesianDate,
  sanitizeImageDataUri
} from '../../domain/formatters.js';

function renderItemRows(items, minRows) {
  const totalRows = Math.max(items.length, clampMinRows(minRows));
  const rows = [];

  for (let index = 0; index < totalRows; index += 1) {
    const item = items[index];
    if (item) {
      rows.push(`
        <tr>
          <td class="stb-col-center">${index + 1}</td>
          <td class="stb-col-name">${escapeHTML(item.nama)}</td>
          <td class="stb-col-center">${escapeHTML(item.spesifikasi)}</td>
          <td class="stb-col-center">${escapeHTML(item.jumlah)}</td>
          <td class="stb-col-center stb-col-upper">${escapeHTML(item.satuan)}</td>
          <td class="stb-col-center">${escapeHTML(item.kondisi)}</td>
          <td class="stb-col-center">${escapeHTML(item.keterangan)}</td>
        </tr>
      `);
      continue;
    }

    rows.push(`
      <tr>
        <td class="stb-col-center">${index + 1}</td>
        <td class="stb-col-name">&nbsp;</td>
        <td class="stb-col-center">&nbsp;</td>
        <td class="stb-col-center">&nbsp;</td>
        <td class="stb-col-center">&nbsp;</td>
        <td class="stb-col-center">&nbsp;</td>
        <td class="stb-col-center">&nbsp;</td>
      </tr>
    `);
  }

  return rows.join('');
}

function formatSignatureDisplay(rawName, emptySignLine) {
  const cleaned = String(rawName || '')
    .trim()
    .replace(/^\(\s*|\s*\)$/g, '')
    .trim();
  return cleaned ? `( ${escapeHTML(cleaned)} )` : emptySignLine;
}

export function renderSTBDocumentHTML(stb, settings = {}) {
  const safeCustomLogo = sanitizeImageDataUri(settings.customLogo);
  const logoSrc = safeCustomLogo || DEFAULT_LOGO_DATA_URI;
  const formattedDate = formatIndonesianDate(stb.tanggal);
  const formattedAddress = escapeHTML(stb.alamatPengirim).replace(/\r?\n/g, '<br/>');
  const rowsHTML = renderItemRows(stb.items || [], settings.minRows);

  const emptySignLine = '(<span class="stb-sign-line"></span>)';
  const pembuatDisplay = formatSignatureDisplay(stb.dibuatOleh, emptySignLine);
  const diterimaDisplay = formatSignatureDisplay(stb.diterimaOleh, emptySignLine);

  return `
    <div class="stb-document">
      <div class="stb-header">
        <div class="stb-logo-cell">
          <img src="${escapeHTML(logoSrc)}" alt="Logo Agrinas Pangan Nusantara" class="stb-logo-img" />
        </div>
        <div class="stb-title-cell">
          <h1 class="stb-title-text">SURAT TERIMA BARANG</h1>
        </div>
      </div>

      <div class="stb-meta">
        <div class="stb-meta-left">
          <table class="stb-meta-table">
            <tr>
              <td class="stb-meta-label">No DO</td>
              <td class="stb-meta-colon">:</td>
              <td class="stb-meta-bold">${escapeHTML(stb.noDO)}</td>
            </tr>
            <tr>
              <td class="stb-meta-label">No PO</td>
              <td class="stb-meta-colon">:</td>
              <td>${escapeHTML(stb.noPO)}</td>
            </tr>
            <tr>
              <td class="stb-meta-label">Tanggal</td>
              <td class="stb-meta-colon">:</td>
              <td>${escapeHTML(formattedDate)}</td>
            </tr>
            <tr>
              <td class="stb-meta-label">Pengirim Barang</td>
              <td class="stb-meta-colon">:</td>
              <td class="stb-col-upper">${escapeHTML(stb.pengirim)}</td>
            </tr>
            <tr>
              <td class="stb-meta-label">Penerima Barang</td>
              <td class="stb-meta-colon">:</td>
              <td class="stb-col-upper">${escapeHTML(stb.penerima)}</td>
            </tr>
          </table>
        </div>
        <div class="stb-meta-right">
          <table class="stb-meta-table">
            <tr>
              <td class="stb-meta-label-right">Jam</td>
              <td class="stb-meta-colon">:</td>
              <td>${escapeHTML(stb.jam)}</td>
            </tr>
            <tr>
              <td class="stb-meta-label-right">Alamat Pengirim</td>
              <td class="stb-meta-colon">:</td>
              <td class="stb-meta-address">${formattedAddress}</td>
            </tr>
          </table>
        </div>
      </div>

      <table class="stb-items-table">
        <colgroup>
          <col style="width:5%;" />
          <col style="width:34%;" />
          <col style="width:14%;" />
          <col style="width:8%;" />
          <col style="width:9%;" />
          <col style="width:9%;" />
          <col style="width:21%;" />
        </colgroup>
        <thead>
          <tr>
            <th>No</th>
            <th>Nama Barang</th>
            <th>Spesifikasi</th>
            <th>Jumlah</th>
            <th>Satuan</th>
            <th>Kondisi</th>
            <th>Keterangan</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHTML}
        </tbody>
      </table>

      <div class="stb-signature">
        <div class="stb-sign-box">
          <div>Dibuat Oleh,</div>
          <div class="stb-sign-space"></div>
          <div class="stb-sign-name">${pembuatDisplay}</div>
        </div>
        <div class="stb-sign-box">
          <div>Diterima Oleh,</div>
          <div class="stb-sign-space"></div>
          <div class="stb-sign-name">${diterimaDisplay}</div>
        </div>
      </div>
    </div>
  `;
}
