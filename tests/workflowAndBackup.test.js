import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { InMemoryStorageAdapter, StorageWriteError } from '../js/infrastructure/storageAdapter.js';
import {
  SettingsRepository,
  MasterSkuRepository,
  MasterSupplierRepository,
  StbHistoryRepository
} from '../js/infrastructure/repositories.js';
import { createDefaultValidator } from '../js/domain/validation.js';
import { BackupSerializer } from '../js/infrastructure/backupService.js';
import { StbWorkflowService } from '../js/application/stbWorkflowService.js';
import { BackupCoordinator } from '../js/application/backupCoordinator.js';

function createContext() {
  const storage = new InMemoryStorageAdapter();
  const settingsRepo = new SettingsRepository(storage);
  const skuRepo = new MasterSkuRepository(storage);
  const supplierRepo = new MasterSupplierRepository(storage);
  const historyRepo = new StbHistoryRepository(storage);
  const fixedNow = () => new Date(2026, 6, 11, 15, 51);

  const workflow = new StbWorkflowService({
    settingsRepo,
    skuRepo,
    historyRepo,
    validator: createDefaultValidator(),
    nowProvider: fixedNow
  });

  const backup = new BackupCoordinator({
    settingsRepo,
    skuRepo,
    supplierRepo,
    historyRepo,
    backupSerializer: new BackupSerializer(),
    nowProvider: fixedNow
  });

  return { storage, settingsRepo, skuRepo, supplierRepo, historyRepo, workflow, backup };
}

describe('Application: StbWorkflowService & BackupCoordinator', () => {
  it('saves an STB to history and auto-learns new SKUs when enabled', () => {
    const { skuRepo, historyRepo, workflow } = createContext();
    const initialSkuCount = skuRepo.getAll().length;

    const draft = workflow.createFreshSTB();
    draft.noDO = '365743-RPS';
    draft.noPO = 'R43232';
    draft.pengirim = 'PT INDOMARCO ADI PRIMA';
    draft.items = [
      { nama: 'TEH BOTOL SOSRO 450ML', spesifikasi: '12 / CAR', jumlah: 5, satuan: 'CTN', kondisi: 'Baik', keterangan: 'Exp Mei 2027' }
    ];

    const saved = workflow.saveSTB(draft, { autoLearnSkus: true });
    assert.ok(saved.id);
    assert.equal(historyRepo.count(), 1);
    assert.equal(skuRepo.getAll().length, initialSkuCount + 1);
  });

  it('duplicates an archived STB with cleared id/noDO/timestamps and refreshed date/time', () => {
    const { workflow } = createContext();
    const draft = workflow.createFreshSTB();
    draft.noDO = 'DO-OLD';
    draft.noPO = 'PO-123';
    const saved = workflow.saveSTB(draft, { autoLearnSkus: false });

    const duplicate = workflow.duplicateFromHistory(saved.id);
    assert.equal(duplicate.id, null);
    assert.equal(duplicate.noDO, '');
    assert.equal(duplicate.noPO, 'PO-123');
    assert.equal(duplicate.createdAt, undefined);
    assert.equal(duplicate.updatedAt, undefined);
    assert.equal(duplicate.tanggal, '2026-07-11');
    assert.equal(duplicate.jam, '15:51');
  });

  it('rejects empty/unrelated JSON or array settings on backup import without touching storage', () => {
    const { settingsRepo, backup } = createContext();
    settingsRepo.save({ penerima: 'KDKMP ASLI', pembuat: 'Budi', orientation: 'portrait', minRows: 2, customLogo: null });

    assert.throws(() => backup.importJson('{}'), /tidak berisi data backup/);
    assert.throws(() => backup.importJson('{"settings": []}'), /tidak valid/);
    assert.equal(settingsRepo.load().penerima, 'KDKMP ASLI');
  });

  it('sanitizes numeric noDO and unsafe customLogo during valid backup import', () => {
    const { settingsRepo, historyRepo, backup } = createContext();
    const payload = {
      settings: { penerima: 'KDKMP IMPORTED', customLogo: 'javascript:alert(1)' },
      history: [{ id: 'stb-99', noDO: 365743, noPO: 43232, items: [null, { nama: 'BERAS' }] }]
    };

    backup.importJson(JSON.stringify(payload));
    assert.equal(settingsRepo.load().penerima, 'KDKMP IMPORTED');
    assert.equal(settingsRepo.load().customLogo, null);
    const restored = historyRepo.findById('stb-99');
    assert.equal(restored.noDO, '365743');
    assert.equal(restored.items.length, 1);
    assert.equal(restored.items[0].nama, 'BERAS');
  });

  it('rolls back earlier repositories if a later storage write fails mid-import', () => {
    const { storage, settingsRepo, skuRepo, backup } = createContext();
    settingsRepo.save({ penerima: 'KDKMP ORIGINAL', pembuat: 'Sari', orientation: 'portrait', minRows: 0, customLogo: null });

    let writeCalls = 0;
    const originalSet = storage.set.bind(storage);
    storage.set = (key, value) => {
      writeCalls += 1;
      // Fail on the 2nd write (SKUs) after settings succeeded
      if (writeCalls === 2) return false;
      return originalSet(key, value);
    };

    assert.throws(
      () => backup.importJson(JSON.stringify({
        settings: { penerima: 'KDKMP PARTIAL' },
        skus: [{ name: 'NEW SKU' }]
      })),
      StorageWriteError
    );

    // Rolled back cleanly to KDKMP ORIGINAL!
    assert.equal(settingsRepo.load().penerima, 'KDKMP ORIGINAL');
    assert.ok(skuRepo.getAll().length >= 8);
  });
});
