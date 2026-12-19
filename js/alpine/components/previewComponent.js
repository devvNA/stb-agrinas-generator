import { PAPER_ORIENTATIONS } from '../../config/constants.js';
import { normalizeOrientation } from '../../domain/formatters.js';

export function createPreviewComponent(win = globalThis.window) {
  let resizeFrameId = null;

  return {
    zoom: null,
    scale: 0.6,
    paperWidthPx: 760,
    marginBottomPx: 0,
    handleResize: null,

    init() {
      this.handleResize = () => {
        if (this.zoom !== null) return;
        if (typeof win?.requestAnimationFrame !== 'function') {
          this.updateScale();
          return;
        }
        if (resizeFrameId !== null) return;
        resizeFrameId = win.requestAnimationFrame(() => {
          resizeFrameId = null;
          this.updateScale();
        });
      };

      win?.addEventListener?.('resize', this.handleResize);

      this.$watch('$store.app.previewHTML', () => this.$nextTick(() => this.updateScale()));
      this.$watch('$store.app.settings.orientation', () => this.$nextTick(() => this.updateScale()));
      this.$watch('$store.ui.activeTab', tab => {
        if (tab === 'buat') setTimeout(() => this.updateScale(), 50);
      });
      this.$watch('$store.ui.mobileView', view => {
        if (view === 'preview') setTimeout(() => this.updateScale(), 50);
      });

      this.$nextTick(() => this.updateScale());
    },

    destroy() {
      if (this.handleResize) win?.removeEventListener?.('resize', this.handleResize);
      if (resizeFrameId !== null && win?.cancelAnimationFrame) {
        win.cancelAnimationFrame(resizeFrameId);
      }
    },

    get zoomLabel() {
      return this.zoom === null ? 'Auto' : `${Math.round(this.scale * 100)}%`;
    },

    get paperStyle() {
      return {
        width: `${this.paperWidthPx}px`,
        transform: `scale(${this.scale})`,
        marginBottom: `${this.marginBottomPx}px`
      };
    },

    getPaperWidthPx() {
      const orientation = normalizeOrientation(this.$store.app.settings.orientation);
      return PAPER_ORIENTATIONS[orientation].previewWidthPx;
    },

    computeAutoScale(paperWidthPx) {
      const viewport = this.$refs?.viewport;
      if (!viewport) return 0.6;
      const availableWidth = viewport.clientWidth - 28;
      return availableWidth > 0 ? Math.min(1, availableWidth / paperWidthPx) : 0.6;
    },

    updateScale() {
      const widthPx = this.getPaperWidthPx();
      this.paperWidthPx = widthPx;
      this.scale = this.zoom === null ? this.computeAutoScale(widthPx) : this.zoom;

      const wrapperHeight = this.$refs?.wrapper?.offsetHeight || 0;
      this.marginBottomPx = Math.round(wrapperHeight * (this.scale - 1));
    },

    adjustZoom(delta) {
      const widthPx = this.getPaperWidthPx();
      const baseZoom = this.zoom === null ? this.computeAutoScale(widthPx) : this.zoom;
      this.zoom = Math.max(0.35, Math.min(1.4, Number((baseZoom + delta).toFixed(2))));
      this.updateScale();
    },

    resetZoom() {
      this.zoom = null;
      this.updateScale();
    }
  };
}
