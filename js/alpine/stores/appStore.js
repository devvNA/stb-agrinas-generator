import { PAPER_ORIENTATIONS } from '../../config/constants.js';
import { normalizeOrientation } from '../../domain/formatters.js';
import { applyExpToEmptyItems, mergeBulkItems } from '../../domain/stbDocument.js';
import { renderSTBDocumentHTML } from '../renderers/stbDocumentRenderer.js';

let rowUidCounter = 1;

export function createRowUid() {
  return `row-${rowUidCounter++}`;
}

export function withRowKeys(items) {
  return (items || []).map(item => ({
    ...item,
    _uid: item._uid || createRowUid()
  }));
}

export function createAppStore({
  settingsRepo,
  skuRepo,
  supplierRepo,
  historyRepo,
  workflow,
  orientationManager,
  documentPrinter,
  uiStore
}) {
  const initialSettings = settingsRepo.load();
  orientationManager.apply(initialSettings.orientation);

  const initialDraft = workflow.createFreshSTB();
  initialDraft.items = withRowKeys(initialDraft.items);

  return {
    settings: initialSettings,
    skus: skuRepo.getAll(),
    suppliers: supplierRepo.getAll(),
    history: historyRepo.getAll(),
    currentSTB: initialDraft,

    get historyCount() {
      return this.history.length;
    },

    get orientationLabel() {
      const safe = normalizeOrientation(this.settings.orientation);
      return PAPER_ORIENTATIONS[safe].label;
    },

    get validation() {
      return workflow.validateSTB(this.currentSTB);
    },

    get previewHTML() {
      return renderSTBDocumentHTML(this.currentSTB, this.settings);
    },

    setCurrentSTB(stb) {
      this.currentSTB = {
        ...stb,
        items: withRowKeys(stb.items)
      };
    },

    resetCurrentSTB() {
      this.setCurrentSTB(workflow.createFreshSTB());
    },

    clearEditingIdIfMatches(deletedId) {
      if (this.currentSTB && this.currentSTB.id === deletedId) {
        this.currentSTB.id = null;
      }
    },

    refreshSkus() {
      this.skus = skuRepo.getAll();
    },

    refreshSuppliers() {
      this.suppliers = supplierRepo.getAll();
    },

    refreshHistory() {
      this.history = historyRepo.getAll();
    },

    applySettings(savedSettings) {
      this.settings = savedSettings;
      orientationManager.apply(savedSettings.orientation);
    },

    refreshAllAfterImport() {
      const reloadedSettings = settingsRepo.load();
      this.applySettings(reloadedSettings);
      this.refreshSkus();
      this.refreshSuppliers();
      this.refreshHistory();
    },

    submitBulkPaste() {
      const rawText = String(uiStore.bulkPasteModal.text || '').trim();
      if (!rawText) {
        uiStore.showToast('Teks masih kosong.', 'warning');
        return 0;
      }
      const parsed = workflow.parseBulkPaste(rawText);
      if (parsed.length === 0) {
        uiStore.showToast('Tidak ada baris valid yang terbaca.', 'warning');
        return 0;
      }

      this.currentSTB.items = withRowKeys(mergeBulkItems(this.currentSTB.items, parsed));
      uiStore.closeBulkPaste();
      uiStore.showToast(`${parsed.length} SKU berhasil ditambahkan.`, 'success');
      return parsed.length;
    },

    applyExpModal() {
      const modal = uiStore.expModal;
      const year = parseInt(String(modal.year ?? '').trim(), 10);
      if (!Number.isInteger(year) || year < 2020 || year > 2100) {
        uiStore.showToast('Tahun expired harus valid (2020–2100).', 'warning');
        return 0;
      }

      const expLabel = `Exp ${modal.month} ${year}`;
      if (modal.targetIndex !== null) {
        const targetItem = this.currentSTB.items[modal.targetIndex];
        if (targetItem) targetItem.keterangan = expLabel;
        uiStore.closeExpModal();
        return 1;
      }

      const existingUids = this.currentSTB.items.map(item => item._uid);
      const { items, updatedCount } = applyExpToEmptyItems(this.currentSTB.items, expLabel);
      if (updatedCount > 0) {
        this.currentSTB.items = items.map((item, idx) => ({
          ...item,
          _uid: existingUids[idx] || createRowUid()
        }));
      }
      uiStore.closeExpModal();

      if (updatedCount === 0) {
        uiStore.showToast('Semua baris sudah memiliki keterangan.', 'warning');
      } else {
        uiStore.showToast(`Expired diterapkan ke ${updatedCount} baris kosong.`, 'success');
      }
      return updatedCount;
    },

    saveCurrentSTB({ autoLearnSkus = true } = {}) {
      try {
        const saved = workflow.saveSTB(this.currentSTB, { autoLearnSkus });
        this.setCurrentSTB(saved);
        this.refreshSkus();
        this.refreshHistory();
        uiStore.showToast('STB berhasil disimpan ke Riwayat.', 'success');
        return true;
      } catch (error) {
        uiStore.showToast(error?.message || 'Gagal menyimpan STB.', 'error');
        return false;
      }
    },

    printSTB(stb) {
      documentPrinter.print(stb, this.settings);
    },

    requestPrintCurrentSTB() {
      const issues = this.validation;
      const warningItems = [
        ...issues.errors.map(text => ({ text, tone: 'error' })),
        ...issues.warnings.map(text => ({ text, tone: 'warning' }))
      ];

      if (warningItems.length === 0) {
        this.printSTB(this.currentSTB);
        return;
      }

      uiStore.confirm({
        title: 'Periksa sebelum mencetak',
        intro: 'Ditemukan beberapa catatan pada STB ini:',
        items: warningItems,
        outro: 'Tetap lanjutkan cetak / simpan PDF?',
        actionLabel: 'Tetap Cetak',
        onConfirm: () => this.printSTB(this.currentSTB)
      });
    }
  };
}
