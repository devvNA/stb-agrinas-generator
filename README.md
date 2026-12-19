# STB Generator — Surat Terima Barang

Aplikasi web **zero-build** dan **offline-first** untuk membuat, mengarsipkan, dan mencetak formulir resmi **Surat Terima Barang (STB)** dengan format kertas **A4 Portrait** (default) maupun **A4 Landscape**.

## Fitur Utama

- **Live Preview & Cetak A4 Presisi**: Tampilan formulir langsung terlihat saat mengetik dan siap dicetak (`Ctrl+P` / tombol Cetak) dengan garis tabel tegas serta logo resmi Agrinas.
- **Validasi "Anti-Ditolak"**: Mencegah kesalahan umum pengisian STB, termasuk menolak penulisan rekap seperti `"14 SKU"` agar rincian barang tetap ditulis per item.
- **Master Data SKU & Supplier**: Isi otomatis alamat supplier serta spesifikasi & satuan barang saat mengetik nama barang.
- **Tempel Banyak SKU (Bulk Paste)**: Salin daftar barang langsung dari Excel/Spreadsheet (dipisah Tab atau `|`) ke dalam formulir sekaligus.
- **Bantuan Tanggal Kedaluwarsa (Exp Date)**: Isi keterangan `Exp` pada baris yang masih kosong dalam sekali klik.
- **Riwayat STB & Duplikat**: Simpan arsip STB di browser, cari berdasarkan No DO/PO/Supplier, edit ulang, atau duplikat untuk pengiriman berikutnya.
- **Backup & Restore JSON**: Ekspor dan impor seluruh data (Pengaturan, Master SKU, Master Supplier, dan Riwayat STB) untuk cadangan atau pindah perangkat.
- **Responsif**: Mendukung tampilan split-view di desktop serta toggle **Edit Form / Preview STB** di layar mobile.

## Teknologi

- **HTML5 + CSS3** (CSS cetak A4 murni tanpa dependensi eksternal)
- **Alpine.js 3.17.6** (vendored lokal di `js/vendor/alpine.esm.min.js`)
- **Tailwind CSS** (UI editor & navigasi)
- **JavaScript ES Modules** dengan arsitektur **SOLID** (`domain` → `application` → `infrastructure` & `alpine`)
- **Node.js Native Test Runner** (`node --test`) tanpa dependensi npm eksternal

## Struktur Folder

```text
├── index.html                 # Entry point aplikasi (Alpine.js deklaratif)
├── css/
│   ├── app.css                # Gaya UI aplikasi & preview desk
│   └── stb-document.css       # Gaya dokumen STB resmi & @media print A4
├── js/
│   ├── main.js                # Composition root (inisialisasi store & komponen)
│   ├── config/                # Konstanta, logo default base64, konfigurasi Tailwind
│   ├── domain/                # Logika inti (formatter, dokumen, validasi, parser)
│   ├── application/           # Workflow simpan/duplikat & koordinasi backup
│   ├── infrastructure/        # Adapter localStorage, repository, cetak, file transfer
│   ├── alpine/                # Stores, components, dan HTML renderer dokumen STB
│   └── vendor/                # Alpine.js 3.17.6 ESM lokal
└── tests/                     # Unit & integration test
```

## Cara Menjalankan Secara Lokal

> **Catatan:** Jangan membuka `index.html` langsung lewat `file://` karena browser memblokir ES Modules. Jalankan melalui server HTTP lokal.

1. Jalankan server lokal (pilih salah satu):
   ```bash
   npm run serve
   ```
   atau:
   ```bash
   python -m http.server 8000
   ```
2. Buka di browser:
   ```text
   http://localhost:8000/index.html
   ```

## Menjalankan Pengujian (Tests)

Pastikan Node.js terpasang, lalu jalankan:

```bash
npm test
```

## Penyimpanan Data

Seluruh data (Pengaturan, Master Data, dan Riwayat STB) disimpan di **`localStorage` browser masing-masing perangkat**. Gunakan menu **Pengaturan → Backup / Restore JSON** secara berkala untuk mencadangkan data atau memindahkannya ke perangkat lain.

## Deploy ke Vercel

Project ini dapat langsung di-deploy sebagai static site di Vercel:
- **Framework Preset**: `Other`
- **Build Command**: *(kosongkan)*
- **Output Directory**: `.`
