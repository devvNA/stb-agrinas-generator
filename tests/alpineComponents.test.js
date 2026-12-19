import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { InMemoryStorageAdapter } from '../js/infrastructure/storageAdapter.js';
import {
  SettingsRepository,
  MasterSkuRepository,
  MasterSupplierRepository,
  StbHistoryRepository
} from '../js/infrastructure/repositories.js';
import { BackupSerializer } from '../js/infrastructure/backupService.js';
import { createDefaultValidator } from '../js/domain/validation.js';
import { StbWorkflowService } from '../js/application/stbWorkflowService.js';
import { BackupCoordinator } from '../js/application/backupCoordinator.js';
import { createUiStore } from '../js/alpine/stores/uiStore.js';
import { createAppStore } from '../js/alpine/stores/appStore.js';
import { createEditorComponent } from '../js/alpine/components/editorComponent.js';
import { createPreviewComponent } from '../js/alpine/components/previewComponent.js';
import { createHistoryComponent } from '../js/alpine/components/historyComponent.js';
import { createMasterDataComponent } from '../js/alpine/components/masterDataComponent.js';
import { createSettingsComponent } from '../js/alpine/components/settingsComponent.js';

function createAlpineTestHarness() {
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

  const backupCoordinator = new BackupCoordinator({
    settingsRepo,
    skuRepo,
    supplierRepo,
    historyRepo,
    backupSerializer: new BackupSerializer(),
    nowProvider: fixedNow
  });

  let appliedOrientation = null;
  const orientationManager = { apply: ori => { appliedOrientation = ori; } };
  const printed = [];
  const documentPrinter = { print: (stb, settings) => printed.push({ stb, settings }) };

  const uiStore = createUiStore({ toastDurationMs: 0 });
  const appStore = createAppStore({
    settingsRepo,
    skuRepo,
    supplierRepo,
    historyRepo,
    workflow,
    backupCoordinator,
    orientationManager,
    documentPrinter,
    uiStore
  });

  const stores = { ui: uiStore, app: appStore };
  const attachMagic = comp => Object.assign(comp, {
    $store: stores,
    $nextTick: fn => fn && fn()
  });

  return {
    storage,
    uiStore,
    appStore,
    printed,
    getAppliedOrientation: () => appliedOrientation,
    editor: attachMagic(createEditorComponent({ supplierRepo, skuRepo, workflow })),
    history: attachMagic(createHistoryComponent({ historyRepo, workflow })),
    masterData: attachMagic(createMasterDataComponent({
      skuRepo,
      supplierRepo,
      backupCoordinator,
      fileTransfer: {
        downloadJson: () => {},
        readTextFile: async file => file.text
      }
    })),
    settings: attachMagic(createSettingsComponent({
      settingsRepo,
      fileTransfer: {
        readDataUrlFile: async file => file.dataUrl
      }
    }))
  };
}

describe('Alpine.js Stores & Components', () => {
  it('manages navigation tabs, mobile view, toasts, and confirmation modal in uiStore', () => {
    const ui = createUiStore({ toastDurationMs: 0 });
    assert.equal(ui.activeTab, 'buat');
    assert.equal(ui.mobileView, 'editor');

    ui.switchTab('riwayat');
    assert.equal(ui.activeTab, 'riwayat');

    ui.setMobileView('preview');
    assert.equal(ui.mobileView, 'preview');

    let confirmed = false;
    ui.confirm({
      title: 'Tes',
      intro: 'Yakin?',
      onConfirm: () => { confirmed = true; }
    });
    assert.equal(ui.confirmModal.open, true);
    ui.acceptConfirm();
    assert.equal(confirmed, true);
    assert.equal(ui.confirmModal.open, false);
  });

  it('auto-fills supplier address and SKU spec/unit in place with stable _uid keys', () => {
    const { appStore, editor } = createAlpineTestHarness();
    const initialUid = appStore.currentSTB.items[0]._uid;
    assert.ok(initialUid);

    appStore.currentSTB.pengirim = 'pt indomarco adi prima';
    editor.onSupplierInput();
    assert.equal(appStore.currentSTB.pengirim, 'PT INDOMARCO ADI PRIMA');
    assert.ok(appStore.currentSTB.alamatPengirim.includes('Indofood Tower'));

    appStore.currentSTB.items[0].nama = 'minyak goreng bimoli 2l';
    editor.onItemNameInput(0);
    // Stable _uid preserved so Alpine x-for never recreates the input DOM node or steals focus
    assert.equal(appStore.currentSTB.items[0]._uid, initialUid);
    assert.equal(appStore.currentSTB.items[0].nama, 'MINYAK GORENG BIMOLI 2L');
    assert.equal(appStore.currentSTB.items[0].spesifikasi, '6 / CAR');
    assert.equal(appStore.currentSTB.items[0].satuan, 'CTN');
  });

  it('handles bulk paste, exp date helper, save, history filtering, and active-edit clear on delete', () => {
    const { appStore, uiStore, editor, history } = createAlpineTestHarness();
    appStore.currentSTB.noDO = '365743-RPS';
    appStore.currentSTB.noPO = 'R43232';
    appStore.currentSTB.pengirim = 'PT INDOMARCO ADI PRIMA';

    editor.openBulkPaste();
    uiStore.bulkPasteModal.text = 'BERAS 5KG | 1 / SAK | 2 | SAK | \nGULA 1KG | 12 / BAL | 3 | BAL | Exp Mei 2027';
    editor.submitBulkPaste();
    assert.equal(appStore.currentSTB.items.length, 2);

    editor.openExpModal(null);
    uiStore.expModal.month = 'April';
    uiStore.expModal.year = 2027;
    editor.applyExpModal();
    assert.equal(appStore.currentSTB.items[0].keterangan, 'Exp April 2027');
    assert.equal(appStore.currentSTB.items[1].keterangan, 'Exp Mei 2027');

    editor.saveCurrentSTB();
    assert.equal(appStore.historyCount, 1);
    const savedId = appStore.currentSTB.id;
    assert.ok(savedId);

    history.searchQuery = '365743';
    assert.equal(history.filteredHistory.length, 1);
    history.searchQuery = 'NOMATCH';
    assert.equal(history.filteredHistory.length, 0);

    history.requestDelete(savedId);
    uiStore.acceptConfirm();
    assert.equal(appStore.historyCount, 0);
    assert.equal(appStore.currentSTB.id, null);
  });

  it('prevents duplicate SKU/Supplier adds and updates settings with orientation sync', () => {
    const { appStore, masterData, settings, getAppliedOrientation } = createAlpineTestHarness();
    masterData.newSku = { name: 'GARAM 500G', spec: '20 / BAL', unit: 'bal' };
    masterData.addSku();
    assert.equal(masterData.newSku.unit, 'CTN');

    const countAfterAdd = appStore.skus.length;
    masterData.newSku = { name: 'garam 500g', spec: '20 / BAL', unit: 'BAL' };
    masterData.addSku();
    assert.equal(appStore.skus.length, countAfterAdd);

    settings.syncFromStore();
    settings.form.orientation = 'landscape';
    settings.form.penerima = 'KDKMP BARU';
    settings.save();
    assert.equal(appStore.settings.orientation, 'landscape');
    assert.equal(getAppliedOrientation(), 'landscape');
  });

  it('computes valid positive marginBottom at >100% zoom and safe scale on narrow viewport in previewComponent', () => {
    const preview = createPreviewComponent();
    preview.$store = { app: { settings: { orientation: 'portrait' } } };
    preview.$refs = {
      viewport: { clientWidth: 10 },
      wrapper: { offsetHeight: 1000 }
    };

    preview.adjustZoom(0.6); // 0.6 fallback + 0.6 = 1.2
    assert.equal(preview.scale, 1.2);
    assert.equal(preview.zoomLabel, '120%');
    assert.equal(preview.paperStyle.transform, 'scale(1.2)');
    assert.equal(preview.paperStyle.marginBottom, '200px');
  });
});
