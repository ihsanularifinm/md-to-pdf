# md-to-pdf

Script ringan tanpa dependency (`zero-dependency`) untuk mengonversi file **Markdown (`.md`)**—lengkap dengan **diagram Mermaid**, tabel, callout, dan checklist—menjadi **PDF A4** yang rapi dan siap dibagikan.

## Fitur

- **Tanpa `npm install`** — cukup pakai Node.js + Google Chrome / Microsoft Edge / Chromium yang sudah ada di komputer.
- **Dukungan Mermaid penuh** — diagram `flowchart`, `sequenceDiagram`, dll. otomatis ter-render tajam ke SVG di dalam PDF.
- **Tata letak A4 siap cetak/kirim** — setiap heading utama (`##`) otomatis dimulai di halaman baru agar judul tidak menggantung di bawah halaman (bisa dimatikan dengan `--no-page-break`).
- **Lintas platform** — mendeteksi Chrome/Edge/Chromium otomatis di Windows, macOS, dan Linux (atau lewat `CHROME_PATH`).

## Persyaratan

- **Node.js** v18 atau lebih baru
- **Google Chrome**, **Microsoft Edge**, atau **Chromium**
- Koneksi internet aktif saat konversi (untuk memuat renderer `marked` dan `mermaid` dari CDN)

## Cara Pakai

### 1. Clone repo

```bash
git clone https://github.com/ihsanularifinm/md-to-pdf.git
cd md-to-pdf
```

### 2. Konversi file Markdown ke PDF

```bash
node md-to-pdf.mjs example.md
```

File PDF akan otomatis dibuat di folder yang sama dengan nama yang sama (`example.pdf`).

### 3. Opsi tambahan

Menentukan lokasi/nama output sendiri:

```bash
node md-to-pdf.mjs ./docs/proposal.md ./output/proposal-final.pdf
```

Menonaktifkan pemisahan halaman otomatis per heading `##`:

```bash
node md-to-pdf.mjs example.md --no-page-break
```

Menentukan lokasi browser secara manual jika berada di path non-standar:

```bash
# macOS / Linux
CHROME_PATH="/path/to/chrome" node md-to-pdf.mjs example.md

# Windows (PowerShell)
$env:CHROME_PATH="C:\Path\To\chrome.exe"; node md-to-pdf.mjs example.md
```

## Alternatif Export Tanpa Terminal

### A. Lewat VS Code
1. Install ekstensi **Markdown Preview Enhanced**.
2. Buka file `.md`, lalu buka preview (`Ctrl + K` lalu `V`).
3. Klik kanan pada area preview → **Chrome (Puppeteer)** → **PDF** (atau **Open in Browser** → `Ctrl + P` → **Save as PDF**).

### B. Lewat Web (Kirim Link)
- **HackMD** (https://hackmd.io) atau **GitHub Gist** — tempel isi `.md`, diagram Mermaid otomatis tampil di browser HP/desktop dan bisa dibagikan lewat link.

## Troubleshooting

| Masalah | Solusi |
| :--- | :--- |
| **Diagram Mermaid muncul sebagai teks kode** | Pastikan koneksi internet aktif saat menjalankan script agar library Mermaid termuat. |
| **Gagal menimpa file PDF (`EBUSY` / terkunci)** | Tutup dulu file PDF lama jika masih terbuka di aplikasi PDF viewer, lalu jalankan ulang. |
| **Diagram terlalu lebar / mengecil** | Gunakan arah `flowchart TD` (atas-bawah) dibanding `flowchart LR` (kiri-kanan) untuk kertas A4 portrait. |
| **Browser tidak ditemukan** | Set environment variable `CHROME_PATH` ke lokasi `chrome` / `msedge` / `chromium` di komputer Anda. |
