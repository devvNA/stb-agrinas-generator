import { DEFAULT_LOGO_DATA_URI } from '../../config/defaultLogo.js';
import { sanitizeImageDataUri } from '../../domain/formatters.js';

export function createSettingsComponent({ settingsRepo, fileTransfer }) {
  return {
    form: {
      penerima: '',
      pembuat: '',
      orientation: 'portrait',
      minRows: 0,
      customLogo: null
    },

    init() {
      this.syncFromStore();
      this.$watch('$store.ui.activeTab', tab => {
        if (tab === 'pengaturan') this.syncFromStore();
      });
      this.$watch('$store.app.settings', () => this.syncFromStore());
    },

    get logoPreviewSrc() {
      return sanitizeImageDataUri(this.form.customLogo) || DEFAULT_LOGO_DATA_URI;
    },

    syncFromStore() {
      const current = this.$store.app.settings;
      this.form = {
        penerima: current.penerima || '',
        pembuat: current.pembuat || '',
        orientation: current.orientation || 'portrait',
        minRows: current.minRows || 0,
        customLogo: sanitizeImageDataUri(current.customLogo)
      };
    },

    async handleLogoUpload(event) {
      const file = event?.target?.files?.[0];
      if (!file) return;
      try {
        const dataUrl = await fileTransfer.readDataUrlFile(file);
        const safeLogo = sanitizeImageDataUri(dataUrl);
        if (!safeLogo) {
          this.$store.ui.showToast('Format logo harus PNG, JPG, WEBP, atau GIF (maks. 500 KB).', 'warning');
          return;
        }
        this.form.customLogo = safeLogo;
      } catch (error) {
        this.$store.ui.showToast(error?.message || 'Gagal membaca file logo.', 'error');
      } finally {
        if (event?.target) event.target.value = '';
      }
    },

    resetLogo() {
      this.form.customLogo = null;
    },

    save() {
      try {
        const saved = settingsRepo.save(this.form);
        this.$store.app.applySettings(saved);
        this.$store.ui.showToast('Pengaturan berhasil disimpan.', 'success');
      } catch (error) {
        this.$store.ui.showToast(error?.message || 'Gagal menyimpan pengaturan.', 'error');
      }
    }
  };
}
