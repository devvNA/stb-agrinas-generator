import { DEFAULT_SETTINGS, ITEM_CONDITIONS } from '../config/constants.js';
import { formatIsoDate, formatTime } from './formatters.js';

const EDITABLE_ITEM_FIELDS = new Set([
  'nama',
  'spesifikasi',
  'jumlah',
  'satuan',
  'kondisi',
  'keterangan'
]);

function isValidIndex(items, index) {
  return Number.isInteger(index) && index >= 0 && index < items.length;
}

function cloneItems(items) {
  return items.map(item => ({ ...item }));
}

export function normalizeCondition(kondisi) {
  const clean = String(kondisi ?? '').trim();
  return ITEM_CONDITIONS.includes(clean) ? clean : 'Baik';
}

export function createEmptyItem(overrides = {}) {
  const source = overrides && typeof overrides === 'object' ? overrides : {};
  return {
    nama: String(source.nama ?? ''),
    spesifikasi: String(source.spesifikasi ?? ''),
    jumlah: source.jumlah ?? 1,
    satuan: String(source.satuan ?? 'CTN'),
    kondisi: normalizeCondition(source.kondisi),
    keterangan: String(source.keterangan ?? '')
  };
}

export function createEmptySTB({ defaultPenerima, defaultPembuat, now = new Date() } = {}) {
  const penerima = defaultPenerima === undefined ? DEFAULT_SETTINGS.penerima : String(defaultPenerima);
  const pembuat = defaultPembuat === undefined ? DEFAULT_SETTINGS.pembuat : String(defaultPembuat);

  return {
    id: null,
    noDO: '',
    noPO: '',
    tanggal: formatIsoDate(now),
    jam: formatTime(now),
    pengirim: '',
    alamatPengirim: '',
    penerima,
    dibuatOleh: pembuat,
    diterimaOleh: '',
    items: [createEmptyItem()]
  };
}

export function sanitizeSTBRecord(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const rawItems = Array.isArray(raw.items) ? raw.items : [];
  const items = rawItems
    .filter(item => item && typeof item === 'object' && !Array.isArray(item))
    .map(item => createEmptyItem(item));

  const record = {
    id: raw.id ? String(raw.id) : null,
    noDO: String(raw.noDO ?? ''),
    noPO: String(raw.noPO ?? ''),
    tanggal: String(raw.tanggal ?? ''),
    jam: String(raw.jam ?? ''),
    pengirim: String(raw.pengirim ?? ''),
    alamatPengirim: String(raw.alamatPengirim ?? ''),
    penerima: String(raw.penerima ?? ''),
    dibuatOleh: String(raw.dibuatOleh ?? ''),
    diterimaOleh: String(raw.diterimaOleh ?? ''),
    items: items.length > 0 ? items : [createEmptyItem()]
  };

  if (raw.createdAt) record.createdAt = String(raw.createdAt);
  if (raw.updatedAt) record.updatedAt = String(raw.updatedAt);
  return record;
}

export function cloneSTB(stb) {
  const sanitized = sanitizeSTBRecord(stb);
  if (!sanitized) return createEmptySTB();
  return {
    ...sanitized,
    items: cloneItems(sanitized.items)
  };
}

export function addItem(items, newItem = createEmptyItem()) {
  return [...cloneItems(items), createEmptyItem(newItem)];
}

export function duplicateItem(items, index) {
  if (!isValidIndex(items, index)) return cloneItems(items);
  const next = cloneItems(items);
  next.splice(index + 1, 0, { ...items[index] });
  return next;
}

export function removeItem(items, index) {
  if (!isValidIndex(items, index)) return cloneItems(items);
  if (items.length === 1) return [createEmptyItem()];
  return items
    .filter((_, currentIndex) => currentIndex !== index)
    .map(item => ({ ...item }));
}

export function moveItem(items, index, direction) {
  if (!Number.isInteger(direction)) return cloneItems(items);
  const targetIndex = index + direction;
  if (!isValidIndex(items, index) || !isValidIndex(items, targetIndex)) {
    return cloneItems(items);
  }

  const next = cloneItems(items);
  const current = next[index];
  next[index] = next[targetIndex];
  next[targetIndex] = current;
  return next;
}

export function updateItem(items, index, field, value) {
  if (!isValidIndex(items, index) || !EDITABLE_ITEM_FIELDS.has(field)) {
    return cloneItems(items);
  }

  let normalizedValue = value;
  if (field === 'nama' || field === 'satuan') {
    normalizedValue = String(value ?? '').toUpperCase();
  } else if (field === 'kondisi') {
    normalizedValue = normalizeCondition(value);
  }

  return items.map((item, currentIndex) => (
    currentIndex === index ? { ...item, [field]: normalizedValue } : { ...item }
  ));
}

export function mergeBulkItems(existingItems, parsedItems) {
  if (!Array.isArray(parsedItems) || parsedItems.length === 0) {
    return existingItems.length > 0 ? cloneItems(existingItems) : [createEmptyItem()];
  }

  const isSingleUntouchedRow =
    existingItems.length === 1 && !String(existingItems[0].nama || '').trim();
  if (isSingleUntouchedRow) return parsedItems.map(item => createEmptyItem(item));
  return [...cloneItems(existingItems), ...parsedItems.map(item => createEmptyItem(item))];
}

export function applyExpToEmptyItems(items, expLabel) {
  let updatedCount = 0;
  const updatedItems = items.map(item => {
    if (String(item.keterangan || '').trim()) return { ...item };
    updatedCount += 1;
    return { ...item, keterangan: expLabel };
  });
  return { items: updatedItems, updatedCount };
}
