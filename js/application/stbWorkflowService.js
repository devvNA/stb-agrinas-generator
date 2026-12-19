import { createEmptySTB, cloneSTB } from '../domain/stbDocument.js';
import { formatIsoDate, formatTime } from '../domain/formatters.js';
import { parseBulkPasteText } from '../domain/bulkPasteParser.js';

export class StbWorkflowService {
  constructor({
    settingsRepo,
    skuRepo,
    historyRepo,
    validator,
    nowProvider = () => new Date()
  }) {
    this.settingsRepo = settingsRepo;
    this.skuRepo = skuRepo;
    this.historyRepo = historyRepo;
    this.validator = validator;
    this.nowProvider = nowProvider;
  }

  createFreshSTB() {
    const settings = this.settingsRepo.load();
    return createEmptySTB({
      defaultPenerima: settings.penerima,
      defaultPembuat: settings.pembuat,
      now: this.nowProvider()
    });
  }

  validateSTB(stb) {
    return this.validator.validate(stb);
  }

  parseBulkPaste(rawText) {
    return parseBulkPasteText(rawText, this.skuRepo.getAll());
  }

  saveSTB(stb, { autoLearnSkus = true } = {}) {
    if (autoLearnSkus) {
      this.skuRepo.addManyUnique(stb.items);
    }
    return this.historyRepo.save(stb, this.nowProvider().toISOString());
  }

  duplicateFromHistory(id) {
    const found = this.historyRepo.findById(id);
    if (!found) return null;

    const now = this.nowProvider();
    const draft = cloneSTB(found);
    delete draft.createdAt;
    delete draft.updatedAt;

    return {
      ...draft,
      id: null,
      noDO: '',
      tanggal: formatIsoDate(now),
      jam: formatTime(now)
    };
  }
}
