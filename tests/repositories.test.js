import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { STORAGE_KEYS, DEFAULT_SETTINGS } from '../js/config/constants.js';
import {
  InMemoryStorageAdapter,
  LocalStorageAdapter,
  StorageWriteError
} from '../js/infrastructure/storageAdapter.js';
import {
  SettingsRepository,
  MasterSkuRepository,
  MasterSupplierRepository,
  StbHistoryRepository
} from '../js/infrastructure/repositories.js';

describe('Infrastructure: Storage Adapters (LSP)', () => {
  it('handles missing keys, corrupt JSON, and write errors consistently across adapters', () => {
    const backing = new Map([['bad', '{corrupt']]);
    const mockBrowserStorage = {
      getItem: k => (backing.has(k) ? backing.get(k) : null),
      setItem: () => { throw new Error('QuotaExceededError'); }
    };
    let errorCalled = false;
    const localAdapter = new LocalStorageAdapter(mockBrowserStorage, () => { errorCalled = true; });
    assert.equal(localAdapter.get('missing', 'fallback'), 'fallback');
    assert.equal(localAdapter.get('bad', 'fallback'), 'fallback');
    assert.equal(localAdapter.set('k', { a: 1 }), false);
    assert.equal(errorCalled, true);

    let memErrorCalled = false;
    const memAdapter = new InMemoryStorageAdapter({ obj: { ok: true } }, {
      failWrites: true,
      onError: () => { memErrorCalled = true; }
    });
    assert.deepEqual(memAdapter.get('obj', null), { ok: true });
    assert.equal(memAdapter.set('k', { a: 1 }), false);
    assert.equal(memErrorCalled, true);
  });
});

describe('Infrastructure: Repositories (ISP + Persistence Safety)', () => {
  it('merges settings with DEFAULT_SETTINGS, caches reads, and preserves STORAGE_KEYS v1', () => {
    assert.equal(STORAGE_KEYS.SETTINGS, 'stb_app_settings_v1');
    assert.equal(STORAGE_KEYS.SKUS, 'stb_app_master_skus_v1');
    assert.equal(STORAGE_KEYS.SUPPLIERS, 'stb_app_master_suppliers_v1');
    assert.equal(STORAGE_KEYS.HISTORY, 'stb_app_history_v1');

    const storage = new InMemoryStorageAdapter();
    const repo = new SettingsRepository(storage);
    assert.equal(repo.load().orientation, 'portrait');
    assert.equal(repo.load().penerima, DEFAULT_SETTINGS.penerima);

    repo.save({ penerima: 'KDKMP TEST', pembuat: 'Ani', orientation: 'landscape', minRows: 5, customLogo: null });
    assert.equal(repo.load().orientation, 'landscape');
  });

  it('does not resurrect seed data after user deletes all Master SKUs or Suppliers', () => {
    const storage = new InMemoryStorageAdapter();
    const skuRepo = new MasterSkuRepository(storage);
    for (const sku of skuRepo.getAll()) skuRepo.remove(sku.id);
    assert.equal(skuRepo.getAll().length, 0);

    // Reload from same storage: should stay empty!
    const reloadedSkuRepo = new MasterSkuRepository(storage);
    assert.equal(reloadedSkuRepo.getAll().length, 0);

    const supRepo = new MasterSupplierRepository(storage);
    for (const sup of supRepo.getAll()) supRepo.remove(sup.id);
    const reloadedSupRepo = new MasterSupplierRepository(storage);
    assert.equal(reloadedSupRepo.getAll().length, 0);
  });

  it('rejects duplicate SKU/Supplier on add() and prevents in-memory desync on storage failure', () => {
    const storage = new InMemoryStorageAdapter();
    const skuRepo = new MasterSkuRepository(storage);
    const first = skuRepo.add({ name: 'GULA 1KG', spec: '12 / BAL', unit: 'BAL' });
    assert.equal(first.status, 'added');

    const dup = skuRepo.add({ name: 'gula 1kg', spec: '12 / BAL', unit: 'BAL' });
    assert.equal(dup.status, 'duplicate');

    const beforeCount = skuRepo.getAll().length;
    storage.failWrites = true;
    assert.throws(() => skuRepo.add({ name: 'GARAM 500G' }), StorageWriteError);
    assert.equal(skuRepo.getAll().length, beforeCount);
  });

  it('tracks history count without cloning and saves/updates/deletes cleanly', () => {
    const storage = new InMemoryStorageAdapter();
    const historyRepo = new StbHistoryRepository(storage);
    assert.equal(historyRepo.count(), 0);

    const created = historyRepo.save({ id: null, noDO: 'DO-01', items: [] }, '2026-07-11T08:00:00.000Z');
    assert.equal(historyRepo.count(), 1);

    const updated = historyRepo.save({ ...created, noDO: 'DO-01-REV' }, '2026-07-11T09:00:00.000Z');
    assert.equal(updated.id, created.id);
    assert.equal(historyRepo.count(), 1);
    assert.equal(historyRepo.findById(created.id).noDO, 'DO-01-REV');

    historyRepo.remove(created.id);
    assert.equal(historyRepo.count(), 0);
  });
});
