import { normalizeOrientation } from '../domain/formatters.js';

export class PrintOrientationManager {
  constructor(styleElement) {
    this.styleElement = styleElement;
  }

  apply(orientation) {
    const safeOrientation = normalizeOrientation(orientation);
    if (!this.styleElement) return;
    this.styleElement.textContent = `
      @page {
        size: A4 ${safeOrientation};
        margin: 10mm;
      }
    `;
  }
}

export class DocumentPrinter {
  constructor({
    printContainer,
    renderDocumentHTML,
    getActivePrintState = null,
    printFn = () => window.print(),
    win = globalThis.window
  }) {
    this.printContainer = printContainer;
    this.renderDocumentHTML = renderDocumentHTML;
    this.getActivePrintState = getActivePrintState;
    this.printFn = printFn;
    this.win = win;
    this.isPrinting = false;
    this.hasExplicitRender = false;

    this.#bindLifecycle();
  }

  #bindLifecycle() {
    if (!this.win?.addEventListener) return;

    this.win.addEventListener('beforeprint', () => {
      if (this.hasExplicitRender || !this.getActivePrintState || !this.printContainer) return;
      const state = this.getActivePrintState();
      if (!state?.stb) return;
      this.printContainer.innerHTML = this.renderDocumentHTML(state.stb, state.settings);
    });

    this.win.addEventListener('afterprint', () => {
      this.isPrinting = false;
      this.hasExplicitRender = false;
      if (this.printContainer) this.printContainer.innerHTML = '';
    });
  }

  async #waitForImages() {
    const images = this.printContainer?.querySelectorAll?.('img');
    if (!images || images.length === 0) return;

    await Promise.all(
      Array.from(images).map(img => (
        typeof img.decode === 'function' ? img.decode().catch(() => {}) : Promise.resolve()
      ))
    );
  }

  async print(stb, settings) {
    if (!this.printContainer || this.isPrinting) return;
    this.isPrinting = true;
    this.hasExplicitRender = true;
    this.printContainer.innerHTML = this.renderDocumentHTML(stb, settings);

    try {
      await this.#waitForImages();
      this.printFn();
    } finally {
      // Fallback reset if environment does not fire afterprint synchronously
      setTimeout(() => {
        this.isPrinting = false;
        this.hasExplicitRender = false;
      }, 300);
    }
  }
}
