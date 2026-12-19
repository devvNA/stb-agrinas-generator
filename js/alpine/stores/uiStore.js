let nextToastId = 1;

export function createUiStore({ toastDurationMs = 2800 } = {}) {
  let activeConfirmCallback = null;

  return {
    activeTab: 'buat',
    mobileView: 'editor',
    toasts: [],

    confirmModal: {
      open: false,
      title: 'Konfirmasi',
      intro: '',
      items: [],
      outro: '',
      actionLabel: 'Lanjutkan',
      tone: 'primary'
    },

    bulkPasteModal: {
      open: false,
      text: ''
    },

    expModal: {
      open: false,
      targetIndex: null,
      month: 'Januari',
      year: 2027
    },

    get expModalTitle() {
      return this.expModal.targetIndex === null
        ? 'Terapkan Expired ke Baris Kosong'
        : `Pilih Expired Baris #${this.expModal.targetIndex + 1}`;
    },

    switchTab(tabName) {
      this.activeTab = tabName;
    },

    setMobileView(view) {
      this.mobileView = view === 'preview' ? 'preview' : 'editor';
    },

    showToast(message, type = 'success') {
      const id = nextToastId++;
      this.toasts.push({ id, message: String(message ?? ''), type });
      if (toastDurationMs > 0) {
        setTimeout(() => this.dismissToast(id), toastDurationMs);
      }
    },

    dismissToast(id) {
      this.toasts = this.toasts.filter(toast => toast.id !== id);
    },

    confirm({ title, intro = '', items = [], outro = '', actionLabel = 'Lanjutkan', tone = 'primary', onConfirm }) {
      activeConfirmCallback = onConfirm || null;
      this.confirmModal = {
        open: true,
        title: String(title ?? 'Konfirmasi'),
        intro: String(intro ?? ''),
        items: Array.isArray(items) ? items : [],
        outro: String(outro ?? ''),
        actionLabel: String(actionLabel ?? 'Lanjutkan'),
        tone: tone === 'danger' ? 'danger' : 'primary'
      };
    },

    acceptConfirm() {
      const handler = activeConfirmCallback;
      this.closeConfirm();
      if (handler) handler();
    },

    closeConfirm() {
      activeConfirmCallback = null;
      this.confirmModal.open = false;
    },

    openBulkPaste() {
      this.bulkPasteModal.text = '';
      this.bulkPasteModal.open = true;
    },

    closeBulkPaste() {
      this.bulkPasteModal.open = false;
    },

    openExpModal(targetIndex = null) {
      this.expModal.targetIndex = targetIndex;
      this.expModal.open = true;
    },

    closeExpModal() {
      this.expModal.open = false;
    },

    closeTopModal() {
      if (this.confirmModal.open) {
        this.closeConfirm();
        return;
      }
      if (this.expModal.open) {
        this.closeExpModal();
        return;
      }
      if (this.bulkPasteModal.open) {
        this.closeBulkPaste();
      }
    }
  };
}
