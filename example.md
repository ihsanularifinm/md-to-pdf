# Contoh Dokumen Proposal & Alur Kerja

> **Catatan:** Ini adalah dokumen contoh untuk menguji konversi Markdown + Mermaid ke PDF menggunakan `md-to-pdf.mjs`.

## 1. Ringkasan

Dokumen ini menunjukkan fitur dasar yang didukung oleh converter:

1. **Tipografi rapi** untuk judul, paragraf, dan daftar.
2. **Diagram Mermaid** yang otomatis disesuaikan ukurannya agar muat di kertas A4.
3. **Tabel & checklist** yang mudah dibaca saat dibuka di ponsel maupun dicetak.

---

## 2. Contoh Diagram Alur

```mermaid
flowchart TD
    A["1. Pesanan Masuk"] --> B["2. Cek Ketersediaan Stok"]
    B -->|Stok Tersedia| C["3. Proses Pengemasan"]
    B -->|Stok Kosong| D["3b. Produksi / Pengadaan"]
    D --> C
    C --> E["4. Pengiriman & Cetak Kwitansi"]
    E --> F["5. Pembayaran & Laporan"]
```

---

## 3. Contoh Tabel & Checklist

| Peran | Akses Utama |
| :--- | :--- |
| **Admin** | Kelola data master, stok, dan laporan bulanan. |
| **Operator** | Input transaksi harian dan cetak dokumen. |

Checklist verifikasi:

- [ ] Alur kerja sudah sesuai kebutuhan operasional
- [ ] Format dokumen cetak sudah disetujui
- [ ] Daftar pengguna awal sudah disiapkan
