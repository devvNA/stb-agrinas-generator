import { MAX_BACKUP_FILE_BYTES, MAX_LOGO_FILE_BYTES } from '../domain/formatters.js';
import { sanitizeSTBRecord } from '../domain/stbDocument.js';
import {
  sanitizeSettings,
  sanitizeSkuRecord,
  sanitizeSupplierRecord
} from './repositories.js';

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export class BackupSerializer {
  serialize({ settings, skus, suppliers, history, exportedAt = new Date().toISOString() }) {
    return JSON.stringify(
      { exportedAt, settings, skus, suppliers, history },
      null,
      2
    );
  }

  parse(jsonText) {
    const data = JSON.parse(jsonText);
    if (!isPlainObject(data)) {
      throw new Error('Format file JSON tidak valid.');
    }

    const hasSettings = Object.hasOwn(data, 'settings');
    const hasSkus = Object.hasOwn(data, 'skus');
    const hasSuppliers = Object.hasOwn(data, 'suppliers');
    const hasHistory = Object.hasOwn(data, 'history');

    if (!hasSettings && !hasSkus && !hasSuppliers && !hasHistory) {
      throw new Error('File JSON tidak berisi data backup STB.');
    }

    if (hasSettings && !isPlainObject(data.settings)) {
      throw new Error('Bagian "settings" tidak valid.');
    }
    if (hasSkus && !Array.isArray(data.skus)) {
      throw new Error('Bagian "skus" harus berupa daftar.');
    }
    if (hasSuppliers && !Array.isArray(data.suppliers)) {
      throw new Error('Bagian "suppliers" harus berupa daftar.');
    }
    if (hasHistory && !Array.isArray(data.history)) {
      throw new Error('Bagian "history" harus berupa daftar.');
    }

    return {
      settings: hasSettings ? sanitizeSettings(data.settings) : null,
      skus: hasSkus ? data.skus.map(sanitizeSkuRecord).filter(Boolean) : null,
      suppliers: hasSuppliers ? data.suppliers.map(sanitizeSupplierRecord).filter(Boolean) : null,
      history: hasHistory ? data.history.map(sanitizeSTBRecord).filter(Boolean) : null
    };
  }
}

export class BrowserFileTransfer {
  downloadJson(filename, jsonContent) {
    const blob = new Blob([jsonContent], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  }

  readTextFile(file, maxBytes = MAX_BACKUP_FILE_BYTES) {
    if (file.size > maxBytes) {
      return Promise.reject(new Error('Ukuran file JSON melebihi batas maksimum 5 MB.'));
    }
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = event => resolve(String(event.target.result || ''));
      reader.onerror = () => reject(new Error('Gagal membaca file teks.'));
      reader.readAsText(file);
    });
  }

  readDataUrlFile(file, maxBytes = MAX_LOGO_FILE_BYTES) {
    if (file.size > maxBytes) {
      return Promise.reject(new Error('Ukuran logo maksimal 500 KB agar penyimpanan offline tetap aman.'));
    }
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = event => resolve(String(event.target.result || ''));
      reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
      reader.readAsDataURL(file);
    });
  }
}
