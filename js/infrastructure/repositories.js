import {
  STORAGE_KEYS,
  DEFAULT_SETTINGS,
  SEED_SKUS,
  SEED_SUPPLIERS
} from '../config/constants.js';
import {
  clampMinRows,
  normalizeOrientation,
  normalizeUppercase,
  sanitizeImageDataUri
} from '../domain/formatters.js';
import { cloneSTB, sanitizeSTBRecord } from '../domain/stbDocument.js';
import { StorageWriteError } from './storageAdapter.js';

function createUniqueId(prefix) {
  if (globalThis.crypto?.randomUUID) {
    return `${prefix}-${globalThis.crypto.randomUUID().slice(0, 8)}`;
  }
  const randomSuffix = Math.random().toString(36).slice(2, 8).padEnd(6, '0');
  return `${prefix}-${Date.now()}-${randomSuffix}`;
}

function persistOrThrow(storage, key, payload) {
  const ok = storage.set(key, payload);
  if (!ok) throw new StorageWriteError(key);
}

export function sanitizeSettings(rawSettings = {}) {
  const source = rawSettings && typeof rawSettings === 'object' && !Array.isArray(rawSettings)
    ? rawSettings
    : {};
  const merged = { ...DEFAULT_SETTINGS, ...source };
  return {
    penerima: normalizeUppercase(merged.penerima),
    pembuat: String(merged.pembuat ?? '').trim(),
    orientation: normalizeOrientation(merged.orientation),
    minRows: clampMinRows(merged.minRows),
    customLogo: sanitizeImageDataUri(merged.customLogo)
  };
}

export function sanitizeSkuRecord(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const name = normalizeUppercase(raw.name);
  if (!name) return null;
  return {
    id: raw.id ? String(raw.id) : createUniqueId('sku'),
    name,
    spec: String(raw.spec ?? '').trim(),
    unit: normalizeUppercase(raw.unit) || 'CTN'
  };
}

export function sanitizeSupplierRecord(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const name = normalizeUppercase(raw.name);
  if (!name) return null;
  return {
    id: raw.id ? String(raw.id) : createUniqueId('sup'),
    name,
    address: String(raw.address ?? '').trim()
  };
}

export class SettingsRepository {
  constructor(storage) {
    this.storage = storage;
    this.cached = this.#loadInitial();
  }

  #loadInitial() {
    const stored = this.storage.get(STORAGE_KEYS.SETTINGS, null);
    if (!stored) return { ...DEFAULT_SETTINGS };
    return sanitizeSettings(stored);
  }

  load() {
    return { ...this.cached };
  }

  save(settings) {
    const clean = sanitizeSettings(settings);
    persistOrThrow(this.storage, STORAGE_KEYS.SETTINGS, clean);
    this.cached = clean;
    return { ...clean };
  }
}

export class MasterSkuRepository {
  constructor(storage) {
    this.storage = storage;
    this.items = this.#loadOrSeed();
  }

  #loadOrSeed() {
    const stored = this.storage.get(STORAGE_KEYS.SKUS, null);
    if (Array.isArray(stored)) {
      return stored.map(sanitizeSkuRecord).filter(Boolean);
    }
    const seeded = SEED_SKUS.map(item => ({ ...item }));
    this.storage.set(STORAGE_KEYS.SKUS, seeded);
    return seeded;
  }

  getAll() {
    return this.items.map(item => ({ ...item }));
  }

  findByName(name) {
    const normalized = normalizeUppercase(name);
    if (!normalized) return null;
    const found = this.items.find(sku => normalizeUppercase(sku.name) === normalized);
    return found ? { ...found } : null;
  }

  add({ name, spec = '', unit = 'CTN' }) {
    const cleanName = normalizeUppercase(name);
    if (!cleanName) return { status: 'invalid' };
    if (this.findByName(cleanName)) return { status: 'duplicate' };

    const record = {
      id: createUniqueId('sku'),
      name: cleanName,
      spec: String(spec ?? '').trim(),
      unit: normalizeUppercase(unit) || 'CTN'
    };
    const next = [record, ...this.items];
    persistOrThrow(this.storage, STORAGE_KEYS.SKUS, next);
    this.items = next;
    return { status: 'added', record: { ...record } };
  }

  addManyUnique(stbItems) {
    const existingNames = new Set(this.items.map(sku => normalizeUppercase(sku.name)));
    const additions = [];

    for (const item of stbItems || []) {
      const cleanName = normalizeUppercase(item.nama);
      if (!cleanName || existingNames.has(cleanName)) continue;
      existingNames.add(cleanName);
      additions.push({
        id: createUniqueId('sku'),
        name: cleanName,
        spec: String(item.spesifikasi ?? '').trim(),
        unit: normalizeUppercase(item.satuan) || 'CTN'
      });
    }

    if (additions.length === 0) return 0;
    const next = [...this.items, ...additions];
    persistOrThrow(this.storage, STORAGE_KEYS.SKUS, next);
    this.items = next;
    return additions.length;
  }

  remove(id) {
    const next = this.items.filter(item => item.id !== id);
    persistOrThrow(this.storage, STORAGE_KEYS.SKUS, next);
    this.items = next;
  }

  replaceAll(skus) {
    const sanitized = skus.map(sanitizeSkuRecord).filter(Boolean);
    persistOrThrow(this.storage, STORAGE_KEYS.SKUS, sanitized);
    this.items = sanitized;
  }
}

export class MasterSupplierRepository {
  constructor(storage) {
    this.storage = storage;
    this.items = this.#loadOrSeed();
  }

  #loadOrSeed() {
    const stored = this.storage.get(STORAGE_KEYS.SUPPLIERS, null);
    if (Array.isArray(stored)) {
      return stored.map(sanitizeSupplierRecord).filter(Boolean);
    }
    const seeded = SEED_SUPPLIERS.map(item => ({ ...item }));
    this.storage.set(STORAGE_KEYS.SUPPLIERS, seeded);
    return seeded;
  }

  getAll() {
    return this.items.map(item => ({ ...item }));
  }

  findByName(name) {
    const normalized = normalizeUppercase(name);
    if (!normalized) return null;
    const found = this.items.find(sup => normalizeUppercase(sup.name) === normalized);
    return found ? { ...found } : null;
  }

  add({ name, address = '' }) {
    const cleanName = normalizeUppercase(name);
    if (!cleanName) return { status: 'invalid' };
    if (this.findByName(cleanName)) return { status: 'duplicate' };

    const record = {
      id: createUniqueId('sup'),
      name: cleanName,
      address: String(address ?? '').trim()
    };
    const next = [record, ...this.items];
    persistOrThrow(this.storage, STORAGE_KEYS.SUPPLIERS, next);
    this.items = next;
    return { status: 'added', record: { ...record } };
  }

  upsert(name, address = '') {
    const cleanName = normalizeUppercase(name);
    const cleanAddress = String(address ?? '').trim();
    if (!cleanName) return null;

    const existingIndex = this.items.findIndex(sup => normalizeUppercase(sup.name) === cleanName);
    if (existingIndex >= 0) {
      const updatedRecord = { ...this.items[existingIndex], address: cleanAddress };
      const next = this.items.map((item, idx) => (idx === existingIndex ? updatedRecord : item));
      persistOrThrow(this.storage, STORAGE_KEYS.SUPPLIERS, next);
      this.items = next;
      return { record: { ...updatedRecord }, updated: true };
    }

    const record = { id: createUniqueId('sup'), name: cleanName, address: cleanAddress };
    const next = [...this.items, record];
    persistOrThrow(this.storage, STORAGE_KEYS.SUPPLIERS, next);
    this.items = next;
    return { record: { ...record }, updated: false };
  }

  remove(id) {
    const next = this.items.filter(item => item.id !== id);
    persistOrThrow(this.storage, STORAGE_KEYS.SUPPLIERS, next);
    this.items = next;
  }

  replaceAll(suppliers) {
    const sanitized = suppliers.map(sanitizeSupplierRecord).filter(Boolean);
    persistOrThrow(this.storage, STORAGE_KEYS.SUPPLIERS, sanitized);
    this.items = sanitized;
  }
}

export class StbHistoryRepository {
  constructor(storage) {
    this.storage = storage;
    const stored = this.storage.get(STORAGE_KEYS.HISTORY, []);
    this.items = Array.isArray(stored)
      ? stored.map(sanitizeSTBRecord).filter(Boolean)
      : [];
  }

  count() {
    return this.items.length;
  }

  getAll() {
    return this.items.map(entry => cloneSTB(entry));
  }

  findById(id) {
    const found = this.items.find(entry => entry.id === id);
    return found ? cloneSTB(found) : null;
  }

  save(stb, nowIso = new Date().toISOString()) {
    const snapshot = cloneSTB(stb);

    if (snapshot.id) {
      const existingIndex = this.items.findIndex(entry => entry.id === snapshot.id);
      const updated = { ...snapshot, updatedAt: nowIso };
      const next = existingIndex >= 0
        ? this.items.map((entry, idx) => (idx === existingIndex ? updated : entry))
        : [updated, ...this.items];
      persistOrThrow(this.storage, STORAGE_KEYS.HISTORY, next);
      this.items = next;
      return cloneSTB(updated);
    }

    const created = {
      ...snapshot,
      id: createUniqueId('stb'),
      createdAt: nowIso,
      updatedAt: nowIso
    };
    const next = [created, ...this.items];
    persistOrThrow(this.storage, STORAGE_KEYS.HISTORY, next);
    this.items = next;
    return cloneSTB(created);
  }

  remove(id) {
    const next = this.items.filter(entry => entry.id !== id);
    persistOrThrow(this.storage, STORAGE_KEYS.HISTORY, next);
    this.items = next;
  }

  replaceAll(entries) {
    const sanitized = entries
      .map(entry => {
        const clean = sanitizeSTBRecord(entry);
        if (!clean) return null;
        return { ...clean, id: clean.id || createUniqueId('stb') };
      })
      .filter(Boolean);
    persistOrThrow(this.storage, STORAGE_KEYS.HISTORY, sanitized);
    this.items = sanitized;
  }
}
