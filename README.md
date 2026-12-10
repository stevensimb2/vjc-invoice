<img src="assets/icon.svg" width="64" height="64" alt="">

# VJC Document Generator (Penawaran, Invoice & Surat Jalan)

Web app React + TypeScript + Tailwind CSS + Supabase + Vercel (dijalankan dengan **Bun**) untuk membuat dokumen PDF A4 **Penawaran**, **Invoice**, dan **Surat Jalan** milik **Vens Jaya Computindo** sesuai template Microsoft Word resmi, lengkap dengan **Supabase Auth login**, halaman **Overview** default, database customer, penomoran otomatis berbasis tanggal, UI **Plus Jakarta Sans** yang ringkas dengan **Dark Mode**, serta penyimpanan ke Supabase Bucket.

## Fitur Utama

- **Sistem Login (Supabase Auth)**: Autentikasi email & password (`Masuk` / `Daftar Akun` / `Keluar`) dengan kebijakan RLS `authenticated` pada tabel database dan storage bucket.
- **Tampilan Default Overview yang Ringkas**: Setelah masuk, pengguna langsung diarahkan ke halaman Overview berisi KPI ringkasan, direktori customer, dan tabel dokumen dengan filter, pratinjau PDF, edit ulang, dan download.
- **3 Template Resmi VJC**: Penawaran Harga, Invoice (`Terbilang` otomatis Bahasa Indonesia), dan Surat Jalan dengan kop surat, watermark, stempel VJC, tabel `Grid Table 2 Accent 4`, dan font `Open Sans`.
- **Database Customer**: Pilih customer yang sudah tersimpan atau tambahkan customer baru langsung dari editor maupun halaman Overview.
- **Penomoran Otomatis Berbasis Tanggal**: Format otomatis mengikuti tanggal (`DDMM-A/P/VJC/YY`, `DDMM/I/VJC/YY`, `DDMM/SJ/VJC/YY`) dan naik otomatis (`A → B → C`) jika nomor pada tanggal tersebut sudah ada.
- **UI Plus Jakarta Sans & Dark Mode**: Tata letak ringkas dengan toggle Light/Dark mode tersimpan di `localStorage`.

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

## Database & Storage Supabase

Skema database sudah diterapkan ke project Supabase **`vjc-invoice`** (`jtylhkljdtdveakpopaa`) melalui [`supabase/migrations/20261210000001_init_vjc_schema.sql`](supabase/migrations/20261210000001_init_vjc_schema.sql) (identik dengan [`supabase/schema.sql`](supabase/schema.sql)):

- Bucket `documents` (private, akses `authenticated`)
- Tabel `public.customers` (akses `authenticated`, terisi 2 customer awal dari template Word)
- Tabel `public.generated_documents` (akses `authenticated`, relasi `customer_id`)

## Deployment Vercel

Repositori dilengkapi [`vercel.json`](vercel.json) dengan konfigurasi Bun (`bun install` & `bun run build`) dan terhubung ke project Vercel **`vjc-invoice`**.
