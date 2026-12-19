import { formatIsoDate } from '../domain/formatters.js';

export class BackupCoordinator {
  constructor({
    settingsRepo,
    skuRepo,
    supplierRepo,
    historyRepo,
    backupSerializer,
    nowProvider = () => new Date()
  }) {
    this.settingsRepo = settingsRepo;
    this.skuRepo = skuRepo;
    this.supplierRepo = supplierRepo;
    this.historyRepo = historyRepo;
    this.backupSerializer = backupSerializer;
    this.nowProvider = nowProvider;
  }

  exportJson() {
    return this.backupSerializer.serialize({
      exportedAt: this.nowProvider().toISOString(),
      settings: this.settingsRepo.load(),
      skus: this.skuRepo.getAll(),
      suppliers: this.supplierRepo.getAll(),
      history: this.historyRepo.getAll()
    });
  }

  getFilename() {
    return `STB-Backup-${formatIsoDate(this.nowProvider())}.json`;
  }

  importJson(jsonText) {
    const parsed = this.backupSerializer.parse(jsonText);

    // Snapshot previous state before mutating any repository (atomic rollback)
    const snapshot = {
      settings: this.settingsRepo.load(),
      skus: this.skuRepo.getAll(),
      suppliers: this.supplierRepo.getAll(),
      history: this.historyRepo.getAll()
    };

    try {
      if (parsed.settings) this.settingsRepo.save(parsed.settings);
      if (parsed.skus) this.skuRepo.replaceAll(parsed.skus);
      if (parsed.suppliers) this.supplierRepo.replaceAll(parsed.suppliers);
      if (parsed.history) this.historyRepo.replaceAll(parsed.history);
    } catch (error) {
      // Best-effort rollback of already-written repositories
      try {
        this.settingsRepo.save(snapshot.settings);
        this.skuRepo.replaceAll(snapshot.skus);
        this.supplierRepo.replaceAll(snapshot.suppliers);
        this.historyRepo.replaceAll(snapshot.history);
      } catch {
        // Ignore secondary rollback failure when storage itself is full
      }
      throw error;
    }
  }
}
