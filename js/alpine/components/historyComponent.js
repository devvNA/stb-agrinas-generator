import { formatIndonesianDate } from '../../domain/formatters.js';

export function createHistoryComponent({ historyRepo, workflow }) {
  return {
    searchQuery: '',

    get filteredHistory() {
      const query = String(this.searchQuery || '').trim().toLowerCase();
      return this.$store.app.history.filter(entry => (
        String(entry.noDO || '').toLowerCase().includes(query) ||
        String(entry.noPO || '').toLowerCase().includes(query) ||
        String(entry.pengirim || '').toLowerCase().includes(query)
      ));
    },

    get emptyMessage() {
      return this.$store.app.history.length === 0
        ? 'Belum ada riwayat STB tersimpan.'
        : 'Tidak ada riwayat STB yang cocok dengan pencarian.';
    },

    formatDate(isoDate) {
      return formatIndonesianDate(isoDate);
    },

    openEntry(id) {
      const found = historyRepo.findById(id);
      if (!found) return;
      this.$store.app.setCurrentSTB(found);
      this.$store.ui.switchTab('buat');
      this.$store.ui.showToast('STB dimuat ke editor.', 'success');
    },

    reprintEntry(id) {
      const found = historyRepo.findById(id);
      if (found) this.$store.app.printSTB(found);
    },

    duplicateEntry(id) {
      const duplicated = workflow.duplicateFromHistory(id);
      if (!duplicated) return;
      this.$store.app.setCurrentSTB(duplicated);
      this.$store.ui.switchTab('buat');
      this.$store.ui.showToast('STB diduplikasi sebagai dokumen baru.', 'success');
    },

    requestDelete(id) {
      this.$store.ui.confirm({
        title: 'Hapus riwayat STB?',
        intro: 'Data STB ini akan dihapus permanen dari arsip perangkat ini.',
        actionLabel: 'Hapus',
        tone: 'danger',
        onConfirm: () => {
          try {
            historyRepo.remove(id);
            this.$store.app.clearEditingIdIfMatches(id);
            this.$store.app.refreshHistory();
            this.$store.ui.showToast('Riwayat STB dihapus.', 'success');
          } catch (error) {
            this.$store.ui.showToast(error?.message || 'Gagal menghapus riwayat STB.', 'error');
          }
        }
      });
    }
  };
}
