export const STORAGE_KEYS = Object.freeze({
  SETTINGS: 'stb_app_settings_v1',
  SKUS: 'stb_app_master_skus_v1',
  SUPPLIERS: 'stb_app_master_suppliers_v1',
  HISTORY: 'stb_app_history_v1'
});

export const MONTHS_ID = Object.freeze([
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
]);

export const PAPER_ORIENTATIONS = Object.freeze({
  portrait: { label: 'A4 Portrait', previewWidthPx: 760 },
  landscape: { label: 'A4 Landscape', previewWidthPx: 1040 }
});

export const ITEM_CONDITIONS = Object.freeze(['Baik', 'Rusak', 'Kurang']);

export const DEFAULT_SETTINGS = Object.freeze({
  penerima: 'KDKMP BANJARSARI WETAN',
  pembuat: '',
  orientation: 'portrait',
  minRows: 0,
  customLogo: null
});

export const SEED_SUPPLIERS = Object.freeze([
  Object.freeze({
    id: 'sup-1',
    name: 'PT INDOMARCO ADI PRIMA',
    address: 'Indofood Tower Lt. 19\nJl. Jend. Sudirman Kav 76-78 Setiabudi\nJakarta Selatan'
  }),
  Object.freeze({
    id: 'sup-2',
    name: 'PT GARUDA PRIMA DISTRIBUSI',
    address: 'Jl. Raya Industri Purwokerto\nBanyumas, Jawa Tengah'
  })
]);

export const SEED_SKUS = Object.freeze([
  Object.freeze({ id: 'sku-1', name: 'SANKIN-SUN BC SUSU KACANG MERAH K', spec: '24 / CAR', unit: 'CTN' }),
  Object.freeze({ id: 'sku-2', name: 'SANKIN-SUN BC SUSU KACANG HIJAU K', spec: '24 / CAR', unit: 'CTN' }),
  Object.freeze({ id: 'sku-3', name: 'CLUB 1500-AMDK CLUB 1500 ML', spec: '12 / CAR', unit: 'CTN' }),
  Object.freeze({ id: 'sku-4', name: 'CLUB 0600-AMDK CLUB 600 ML', spec: '24 / CAR', unit: 'CTN' }),
  Object.freeze({ id: 'sku-5', name: 'CBCHER8-SNACK CHIKI BALLS CH', spec: '60 / CAR', unit: 'CTN' }),
  Object.freeze({ id: 'sku-6', name: 'CTBEBI15REN-SNACK CHITATO BEB', spec: '60 / CAR', unit: 'CTN' }),
  Object.freeze({ id: 'sku-7', name: 'MINYAK GORENG BIMOLI 2L', spec: '6 / CAR', unit: 'CTN' }),
  Object.freeze({ id: 'sku-8', name: 'BERAS MEDIUM 5 KG', spec: '1 / SAK', unit: 'SAK' })
]);
