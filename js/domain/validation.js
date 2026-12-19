const SKU_REKAP_PATTERN = /\bsku\b/i;

function requiredMetadataRule() {
  const requiredFields = [
    ['noDO', 'No DO wajib diisi.'],
    ['noPO', 'No PO wajib diisi.'],
    ['pengirim', 'Pengirim Barang (Supplier) wajib diisi.'],
    ['penerima', 'Penerima Barang wajib diisi.']
  ];

  return {
    validate(stb) {
      const errors = [];
      for (const [field, message] of requiredFields) {
        if (!String(stb[field] || '').trim()) errors.push(message);
      }
      return { errors };
    }
  };
}

function minimumOneItemRule() {
  return {
    validate(stb) {
      const hasValidItem = (stb.items || []).some(item => String(item.nama || '').trim() !== '');
      return hasValidItem ? {} : { errors: ['Minimal harus ada 1 rincian barang.'] };
    }
  };
}

function antiRekapSkuRule() {
  return {
    validate(stb) {
      const errors = [];
      (stb.items || []).forEach((item, index) => {
        const hasRekapWord =
          SKU_REKAP_PATTERN.test(item.nama || '') ||
          SKU_REKAP_PATTERN.test(item.spesifikasi || '');
        if (!hasRekapWord) return;
        errors.push(
          `Baris #${index + 1}: Terdeteksi penulisan rekap ("SKU"). Setiap barang wajib dirinci satu per satu agar STB tidak ditolak.`
        );
      });
      return { errors };
    }
  };
}

function positiveQuantityRule() {
  return {
    validate(stb) {
      const errors = [];
      (stb.items || []).forEach((item, index) => {
        if (!String(item.nama || '').trim()) return;
        const qty = Number(item.jumlah);
        if (Number.isFinite(qty) && qty > 0) return;
        errors.push(`Baris #${index + 1}: Jumlah harus lebih dari 0.`);
      });
      return { errors };
    }
  };
}

function missingExpWarningRule() {
  return {
    validate(stb) {
      const warnings = [];
      (stb.items || []).forEach((item, index) => {
        const nama = String(item.nama || '').trim();
        if (!nama || String(item.keterangan || '').trim()) return;
        const label = nama.length > 22 ? `${nama.slice(0, 22)}...` : nama;
        warnings.push(`Baris #${index + 1} (${label}): Keterangan / Exp Date masih kosong.`);
      });
      return { warnings };
    }
  };
}

export class StbValidator {
  constructor(rules = []) {
    this.rules = [...rules];
  }

  validate(stb) {
    const errors = [];
    const warnings = [];

    for (const rule of this.rules) {
      const outcome = rule.validate(stb) || {};
      if (Array.isArray(outcome.errors)) errors.push(...outcome.errors);
      if (Array.isArray(outcome.warnings)) warnings.push(...outcome.warnings);
    }

    return { errors, warnings };
  }
}

export function createDefaultValidator() {
  return new StbValidator([
    requiredMetadataRule(),
    minimumOneItemRule(),
    antiRekapSkuRule(),
    positiveQuantityRule(),
    missingExpWarningRule()
  ]);
}
