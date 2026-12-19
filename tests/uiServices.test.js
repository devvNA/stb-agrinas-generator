import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { PrintOrientationManager, DocumentPrinter } from '../js/infrastructure/printService.js';

describe('Infrastructure: PrintOrientationManager & DocumentPrinter', () => {
  it('updates @page style orientation and falls back safely to portrait', () => {
    const styleEl = { textContent: '' };
    const manager = new PrintOrientationManager(styleEl);

    manager.apply('landscape');
    assert.ok(styleEl.textContent.includes('size: A4 landscape;'));

    manager.apply('invalid-value');
    assert.ok(styleEl.textContent.includes('size: A4 portrait;'));
  });

  it('guards duplicate prints and handles beforeprint / afterprint lifecycle', async () => {
    const listeners = {};
    const fakeWin = {
      addEventListener: (event, fn) => { listeners[event] = fn; }
    };
    const printContainer = { innerHTML: '', querySelectorAll: () => [] };
    let printCalls = 0;

    const printer = new DocumentPrinter({
      printContainer,
      renderDocumentHTML: stb => `<div>${stb.noDO}</div>`,
      getActivePrintState: () => ({ stb: { noDO: 'CTRL-P-DO' }, settings: {} }),
      printFn: () => { printCalls += 1; },
      win: fakeWin
    });

    listeners.beforeprint();
    assert.equal(printContainer.innerHTML, '<div>CTRL-P-DO</div>');
    listeners.afterprint();
    assert.equal(printContainer.innerHTML, '');

    await Promise.all([
      printer.print({ noDO: 'DO-1' }, {}),
      printer.print({ noDO: 'DO-2' }, {})
    ]);
    assert.equal(printCalls, 1);
    assert.equal(printContainer.innerHTML, '<div>DO-1</div>');
  });
});
