export function createMasterDataComponent({ skuRepo, supplierRepo, backupCoordinator, fileTransfer }) {
  return {
    skuSearch: '',
    supplierSearch: '',
    newSku: { name: '', spec: '', unit: 'CTN' },
    newSupplier: { name: '', address: '' },

    get filteredSkus() {
      const query = String(this.skuSearch || '').trim().toLowerCase();
      return this.$store.app.skus.filter(sku => (
        sku.name.toLowerCase().includes(query) || sku.spec.toLowerCase().includes(query)
      ));
    },

    get filteredSuppliers() {
      const query = String(this.supplierSearch || '').trim().toLowerCase();
      return this.$store.app.suppliers.filter(sup => (
        sup.name.toLowerCase().includes(query) || sup.address.toLowerCase().includes(query)
      ));
    },

    addSku() {
      try {
        const res = skuRepo.add(this.newSku);
        if (res.status === 'invalid') return;
        if (res.status === 'duplicate') {
          this.$store.ui.showToast('SKU dengan nama tersebut sudah terdaftar.', 'warning');
          return;
        }
        this.$store.app.refreshSkus();
        this.newSku = { name: '', spec: '', unit: 'CTN' };
        this.$store.ui.showToast('SKU ditambahkan ke Master Data.', 'success');
      } catch (error) {
        this.$store.ui.showToast(error?.message || 'Gagal menambahkan SKU.', 'error');
      }
    },

    deleteSku(id) {
      try {
        skuRepo.remove(id);
        this.$store.app.refreshSkus();
      } catch (error) {
        this.$store.ui.showToast(error?.message || 'Gagal menghapus SKU.', 'error');
      }
    },

    addSupplier() {
      try {
        const res = supplierRepo.add(this.newSupplier);
        if (res.status === 'invalid') return;
        if (res.status === 'duplicate') {
          this.$store.ui.showToast('Supplier dengan nama tersebut sudah terdaftar.', 'warning');
          return;
        }
        this.$store.app.refreshSuppliers();
        this.newSupplier = { name: '', address: '' };
        this.$store.ui.showToast('Supplier ditambahkan ke Master Data.', 'success');
      } catch (error) {
        this.$store.ui.showToast(error?.message || 'Gagal menambahkan supplier.', 'error');
      }
    },

    deleteSupplier(id) {
      try {
        supplierRepo.remove(id);
        this.$store.app.refreshSuppliers();
      } catch (error) {
        this.$store.ui.showToast(error?.message || 'Gagal menghapus supplier.', 'error');
      }
    },

    exportBackup() {
      fileTransfer.downloadJson(backupCoordinator.getFilename(), backupCoordinator.exportJson());
      this.$store.ui.showToast('File backup JSON berhasil diunduh.', 'success');
    },

    async importBackup(event) {
      const file = event?.target?.files?.[0];
      if (!file) return;
      try {
        const text = await fileTransfer.readTextFile(file);
        backupCoordinator.importJson(text);
        this.$store.app.refreshAllAfterImport();
        this.$store.ui.showToast('Data backup JSON berhasil dipulihkan.', 'success');
      } catch (error) {
        this.$store.ui.showToast(error?.message || 'Format file JSON tidak valid.', 'error');
      } finally {
        if (event?.target) event.target.value = '';
      }
    }
  };
}
