import Alpine from './vendor/alpine.esm.min.js';
import { createDefaultValidator } from './domain/validation.js';
import {
  InMemoryStorageAdapter,
  LocalStorageAdapter
} from './infrastructure/storageAdapter.js';
import {
  SettingsRepository,
  MasterSkuRepository,
  MasterSupplierRepository,
  StbHistoryRepository
} from './infrastructure/repositories.js';
import { BackupSerializer, BrowserFileTransfer } from './infrastructure/backupService.js';
import { PrintOrientationManager, DocumentPrinter } from './infrastructure/printService.js';
import { StbWorkflowService } from './application/stbWorkflowService.js';
import { BackupCoordinator } from './application/backupCoordinator.js';
import { renderSTBDocumentHTML } from './alpine/renderers/stbDocumentRenderer.js';
import { createUiStore } from './alpine/stores/uiStore.js';
import { createAppStore } from './alpine/stores/appStore.js';
import { createEditorComponent } from './alpine/components/editorComponent.js';
import { createPreviewComponent } from './alpine/components/previewComponent.js';
import { createHistoryComponent } from './alpine/components/historyComponent.js';
import { createMasterDataComponent } from './alpine/components/masterDataComponent.js';
import { createSettingsComponent } from './alpine/components/settingsComponent.js';

function createSafeStorage(reactiveUiStore) {
  try {
    return new LocalStorageAdapter(
      window.localStorage,
      () => reactiveUiStore.showToast('Penyimpanan browser penuh atau dibatasi.', 'error')
    );
  } catch {
    reactiveUiStore.showToast('Mode penyimpanan sementara aktif (localStorage tidak tersedia).', 'warning');
    return new InMemoryStorageAdapter();
  }
}

function bootstrapAlpineApp() {
  // Register UI store first so all downstream consumers use Alpine's reactive proxy
  Alpine.store('ui', createUiStore());
  const uiStore = Alpine.store('ui');

  const storage = createSafeStorage(uiStore);
  const fileTransfer = new BrowserFileTransfer();

  const settingsRepo = new SettingsRepository(storage);
  const skuRepo = new MasterSkuRepository(storage);
  const supplierRepo = new MasterSupplierRepository(storage);
  const historyRepo = new StbHistoryRepository(storage);

  const workflow = new StbWorkflowService({
    settingsRepo,
    skuRepo,
    historyRepo,
    validator: createDefaultValidator()
  });

  const backupCoordinator = new BackupCoordinator({
    settingsRepo,
    skuRepo,
    supplierRepo,
    historyRepo,
    backupSerializer: new BackupSerializer()
  });

  const orientationManager = new PrintOrientationManager(
    document.getElementById('dynamic-page-style')
  );

  const documentPrinter = new DocumentPrinter({
    printContainer: document.getElementById('print-container'),
    renderDocumentHTML: renderSTBDocumentHTML,
    getActivePrintState: () => ({
      stb: Alpine.store('app')?.currentSTB,
      settings: settingsRepo.load()
    })
  });

  Alpine.store('app', createAppStore({
    settingsRepo,
    skuRepo,
    supplierRepo,
    historyRepo,
    workflow,
    orientationManager,
    documentPrinter,
    uiStore
  }));

  Alpine.data('stbEditor', () => createEditorComponent({ supplierRepo, skuRepo }));
  Alpine.data('stbPreview', () => createPreviewComponent(window));
  Alpine.data('stbHistory', () => createHistoryComponent({ historyRepo, workflow }));
  Alpine.data('masterData', () => createMasterDataComponent({
    skuRepo,
    supplierRepo,
    backupCoordinator,
    fileTransfer
  }));
  Alpine.data('stbSettings', () => createSettingsComponent({ settingsRepo, fileTransfer }));

  window.Alpine = Alpine;
  Alpine.start();
}

window.addEventListener('DOMContentLoaded', bootstrapAlpineApp);
