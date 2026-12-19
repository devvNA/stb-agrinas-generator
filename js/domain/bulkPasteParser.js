import { normalizeUppercase } from './formatters.js';
import { createEmptyItem } from './stbDocument.js';

function parseQuantity(rawValue) {
  const cleaned = String(rawValue ?? '').trim().replace(',', '.');
  if (!cleaned) return 1;
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
}

function parseLine(line, masterSkus) {
  // Prioritize tab separator (Excel/Sheets copy) before pipe '|'
  const separator = line.includes('\t') ? '\t' : '|';
  const parts = line.split(separator);
  const nama = normalizeUppercase(parts[0]);
  if (!nama) return null;

  const matched = masterSkus.find(sku => normalizeUppercase(sku.name) === nama);
  const spesifikasi = String(parts[1] || '').trim() || (matched ? matched.spec : '');
  const jumlah = parseQuantity(parts[2]);
  const satuan = normalizeUppercase(parts[3] || (matched ? matched.unit : 'CTN')) || 'CTN';
  const keterangan = String(parts[4] || '').trim();

  return createEmptyItem({ nama, spesifikasi, jumlah, satuan, kondisi: 'Baik', keterangan });
}

export function parseBulkPasteText(rawText, masterSkus = []) {
  const trimmed = String(rawText || '').trim();
  if (!trimmed) return [];

  return trimmed
    .split(/\r?\n/)
    .filter(line => line.trim() !== '')
    .map(line => parseLine(line, masterSkus))
    .filter(Boolean);
}
