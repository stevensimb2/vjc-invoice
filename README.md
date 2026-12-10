<img src="assets/icon.svg" width="64" height="64" alt="">

# VJC Document Generator (Penawaran, Invoice & Surat Jalan)

Web app React + TypeScript + Tailwind CSS + Supabase + Vercel (dijalankan dengan **Bun**) untuk membuat dokumen PDF A4 **Penawaran**, **Invoice**, dan **Surat Jalan** milik **Vens Jaya Computindo** sesuai template Microsoft Word resmi, lengkap dengan database customer, overview seluruh dokumen, penomoran otomatis berbasis tanggal, UI **Plus Jakarta Sans** dengan **Dark Mode**, serta penyimpanan ke Supabase Bucket.

## Fitur Utama

- **3 Template Resmi VJC**: Penawaran Harga, Invoice (`Terbilang` otomatis Bahasa Indonesia), dan Surat Jalan.
- **Desain Identik Template Word**: Kop surat ungu VJC, watermark VJC transparan di belakang tabel, stempel + tanda tangan VJC, tabel `Grid Table 2 Accent 4` (`#60CAF3` & `#CAEDFB`), dan font `Open Sans`.
- **Database Customer & Overview Dokumen**:
  - **Selectable & Creatable Customers**: Pilih customer yang sudah tersimpan di database atau tambahkan customer baru langsung dari editor maupun halaman Overview.
  - **Overview Dashboard**: Ringkasan KPI (total dokumen, total nilai invoice, total nilai penawaran, jumlah customer), filter berdasarkan jenis & customer, pratinjau PDF, edit ulang, download, dan hapus.
- **Penomoran Otomatis Berbasis Tanggal**:
  - Format otomatis mengikuti tanggal (`DDMM-A/P/VJC/YY`, `DDMM/I/VJC/YY`, `DDMM/SJ/VJC/YY`).
  - Jika dokumen dengan huruf `A` sudah ada pada tanggal tersebut (mis. `2311-A/P/VJC/26`), otomatis naik ke `B` (`2311-B/P/VJC/26`), `C`, dan seterusnya.
- **UI Plus Jakarta Sans & Dark Mode**: Toggle Light/Dark mode dengan penyimpanan preferensi di `localStorage`.

## Menjalankan Secara Lokal dengan Bun

```bash
bun install
bun run dev
```

Perintah lainnya:

```bash
bun test           # Menjalankan unit test & tes generate PDF
bun run typecheck  # Mengecek TypeScript (tsc -b)
bun run build      # Build produksi ke dist/
```

## Setup Database & Storage Supabase

Project sudah terhubung ke project Supabase **`vjc-invoice`** (`jtylhkljdtdveakpopaa`). Jika tabel belum dibuat di database Supabase Anda:

1. Buka [Supabase SQL Editor](https://supabase.com/dashboard/project/jtylhkljdtdveakpopaa/sql/new).
2. Jalankan isi [`supabase/schema.sql`](supabase/schema.sql) (atau [`supabase/migrations/20261210000001_init_vjc_schema.sql`](supabase/migrations/20261210000001_init_vjc_schema.sql)) untuk membuat storage bucket `documents`, tabel `customers`, dan tabel `generated_documents`.
3. Refresh aplikasi — status badge akan berubah menjadi **Supabase Connected**.

## Deployment Vercel

Repositori dilengkapi [`vercel.json`](vercel.json) dengan konfigurasi Bun (`bun install` & `bun run build`) dan terhubung ke project Vercel **`vjc-invoice`**.
