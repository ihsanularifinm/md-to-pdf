# md-to-pdf

Script ringan untuk mengonversi file **Markdown (`.md`)**—lengkap dengan **diagram Mermaid**, tabel, callout, dan checklist—menjadi **PDF (A4)** dan/atau **DOCX (Microsoft Word / siap upload ke Google Docs)**.

## Fitur

- **Export PDF & DOCX** — dukung output `.pdf`, `.docx`, atau keduanya sekaligus (`--both`).
- **Dukungan Mermaid penuh** — diagram `flowchart`, `sequenceDiagram`, dll. otomatis ter-render tajam ke SVG (untuk PDF) dan gambar PNG resolusi 2x (untuk DOCX).
- **Tata letak A4 siap cetak/kirim** — setiap heading utama (`##`) otomatis dimulai di halaman baru agar judul tidak menggantung di bawah halaman (bisa dimatikan dengan `--no-page-break`).
- **Gambar relatif & lokal** — `![keterangan](gambar/x.png)` (PNG, JPG/JPEG, GIF, BMP) dibaca relatif terhadap folder file `.md` dan diperkecil otomatis agar muat selebar halaman, baik pada **PDF** maupun **DOCX**.
- **Lintas platform** — mendeteksi Chrome/Edge/Chromium otomatis di Windows, macOS, dan Linux (atau lewat `CHROME_PATH`).

## Persyaratan

- **Node.js** v18 atau lebih baru
- **Google Chrome**, **Microsoft Edge**, atau **Chromium**
- Koneksi internet aktif saat konversi (untuk memuat renderer Mermaid dari CDN)

## Cara Pakai

### 1. Clone repo & install dependency (untuk export `.docx`)

```bash
git clone https://github.com/ihsanularifinm/md-to-pdf.git
cd md-to-pdf
pnpm install
```

*(Jika hanya membutuhkan export `.pdf`, script tetap bisa dijalankan tanpa `pnpm install`.)*

### 2. Konversi file Markdown

```bash
# Export ke PDF (default)
node md-to-pdf.mjs example.md

# Export ke DOCX (Microsoft Word / Google Docs)
node md-to-pdf.mjs example.md --docx

# Export keduanya sekaligus (PDF + DOCX)
node md-to-pdf.mjs example.md --both
```

File hasil akan otomatis dibuat di folder yang sama dengan nama yang sama (`example.pdf` / `example.docx`).

### 3. Opsi tambahan

Menentukan lokasi/nama output sendiri (format otomatis mengikuti ekstensi `.pdf` / `.docx`):

```bash
node md-to-pdf.mjs ./docs/proposal.md ./output/proposal-final.pdf
node md-to-pdf.mjs ./docs/proposal.md ./output/proposal-final.docx
```

Menonaktifkan pemisahan halaman otomatis per heading `##`:

```bash
node md-to-pdf.mjs example.md --both --no-page-break
```

Menentukan lokasi browser secara manual jika berada di path non-standar:

```bash
# macOS / Linux
CHROME_PATH="/path/to/chrome" node md-to-pdf.mjs example.md --both

# Windows (PowerShell)
$env:CHROME_PATH="C:\Path\To\chrome.exe"; node md-to-pdf.mjs example.md --both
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
| **Diagram Mermaid tidak muncul** | Pastikan koneksi internet aktif saat menjalankan script agar library Mermaid termuat. |
| **Gagal menimpa file PDF/DOCX (`EBUSY` / terkunci)** | Tutup dulu file lama jika masih terbuka di PDF viewer atau Microsoft Word, lalu jalankan ulang. |
| **Diagram terlalu lebar / mengecil** | Gunakan arah `flowchart TD` (atas-bawah) dibanding `flowchart LR` (kiri-kanan) untuk kertas A4 portrait. |
| **Browser tidak ditemukan** | Set environment variable `CHROME_PATH` ke lokasi `chrome` / `msedge` / `chromium` di komputer Anda. |
