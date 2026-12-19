import { ITEM_CONDITIONS, MONTHS_ID } from '../../config/constants.js';
import { normalizeUppercase } from '../../domain/formatters.js';
import {
  addItem,
  duplicateItem,
  moveItem,
  removeItem
} from '../../domain/stbDocument.js';
import { createRowUid } from '../stores/appStore.js';

export function createEditorComponent({ supplierRepo, skuRepo }) {
  return {
    autoLearnSkus: true,
    itemConditions: ITEM_CONDITIONS,
    monthsId: MONTHS_ID,

    onSupplierInput() {
      const stb = this.$store.app.currentSTB;
      const upper = normalizeUppercase(stb.pengirim);
      stb.pengirim = upper;

      const matched = supplierRepo.findByName(upper);
      if (matched) {
        stb.alamatPengirim = matched.address;
      }
    },

    onPenerimaInput() {
      const stb = this.$store.app.currentSTB;
      stb.penerima = String(stb.penerima ?? '').toUpperCase();
    },

    onItemNameInput(index) {
      const item = this.$store.app.currentSTB.items[index];
      if (!item) return;
      item.nama = String(item.nama ?? '').toUpperCase();

      const matchedSku = skuRepo.findByName(item.nama);
      if (matchedSku) {
        // Mutate sibling fields in place; _uid stays identical so focus is never stolen
        item.spesifikasi = matchedSku.spec;
        item.satuan = matchedSku.unit;
      }
    },

    onItemUnitInput(index) {
      const item = this.$store.app.currentSTB.items[index];
      if (!item) return;
      item.satuan = String(item.satuan ?? '').toUpperCase();
    },

    addItemRow() {
      const stb = this.$store.app.currentSTB;
      const next = addItem(stb.items);
      stb.items = next.map((item, idx) => ({
        ...item,
        _uid: stb.items[idx]?._uid || createRowUid()
      }));
    },

    moveItemRow(index, direction) {
      const stb = this.$store.app.currentSTB;
      const targetIndex = index + direction;
      if (targetIndex < 0 || targetIndex >= stb.items.length) return;
      const swappedUids = stb.items.map(item => item._uid);
      [swappedUids[index], swappedUids[targetIndex]] = [swappedUids[targetIndex], swappedUids[index]];

      const moved = moveItem(stb.items, index, direction);
      stb.items = moved.map((item, idx) => ({ ...item, _uid: swappedUids[idx] || createRowUid() }));
    },

    duplicateItemRow(index) {
      const stb = this.$store.app.currentSTB;
      const uids = stb.items.map(item => item._uid);
      uids.splice(index + 1, 0, createRowUid());
      const duplicated = duplicateItem(stb.items, index);
      stb.items = duplicated.map((item, idx) => ({ ...item, _uid: uids[idx] || createRowUid() }));
    },

    removeItemRow(index) {
      const stb = this.$store.app.currentSTB;
      if (stb.items.length === 1) {
        const reset = removeItem(stb.items, 0);
        stb.items = [{ ...reset[0], _uid: createRowUid() }];
        return;
      }
      const remainingUids = stb.items.filter((_, idx) => idx !== index).map(item => item._uid);
      const removed = removeItem(stb.items, index);
      stb.items = removed.map((item, idx) => ({ ...item, _uid: remainingUids[idx] || createRowUid() }));
    },

    quickSaveSupplier() {
      const stb = this.$store.app.currentSTB;
      if (!String(stb.pengirim || '').trim()) {
        this.$store.ui.showToast('Isi nama pengirim terlebih dahulu.', 'warning');
        return;
      }
      try {
        const result = supplierRepo.upsert(stb.pengirim, stb.alamatPengirim);
        if (!result) return;
        this.$store.app.refreshSuppliers();
        const message = result.updated
          ? `Alamat supplier "${result.record.name}" diperbarui.`
          : `Supplier "${result.record.name}" disimpan ke Master Data.`;
        this.$store.ui.showToast(message, 'success');
      } catch (error) {
        this.$store.ui.showToast(error?.message || 'Gagal menyimpan supplier.', 'error');
      }
    },

    saveCurrentSTB() {
      this.$store.app.saveCurrentSTB({ autoLearnSkus: this.autoLearnSkus });
    },

    requestPrint() {
      this.$store.app.requestPrintCurrentSTB();
    },

    requestReset() {
      this.$store.ui.confirm({
        title: 'Buat STB baru?',
        intro: 'Form saat ini akan dikosongkan dan diatur ulang ke tanggal & jam sekarang.',
        actionLabel: 'Ya, Buat Baru',
        onConfirm: () => {
          this.$store.app.resetCurrentSTB();
          this.$store.ui.showToast('Form direset untuk STB baru.', 'success');
        }
      });
    },

    openBulkPaste() {
      this.$store.ui.openBulkPaste();
    },

    submitBulkPaste() {
      return this.$store.app.submitBulkPaste();
    },

    openExpModal(targetIndex = null) {
      this.$store.ui.openExpModal(targetIndex);
    },

    applyExpModal() {
      return this.$store.app.applyExpModal();
    }
  };
}
