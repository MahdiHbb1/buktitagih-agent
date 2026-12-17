# ADR-003: Sesi Anonim Tanpa Login Wall + Rate Limiting Publik

- **Status:** Accepted
- **Tanggal:** 2026-12-13
- **Konteks:** Dua kebutuhan utama bertemu: (1) korban teror penagihan sedang panik di HP dan enggan membuat akun/memasukkan email pribadi di awal, dan (2) Guidebook Tech League 2026 (Hal. 18 & 20) menegaskan tautan aplikasi berjalan dan QR Code poster wajib dapat diuji dewan juri dan voter **tanpa login**. Di sisi lain, mentoring Hacktiv8 mengingatkan risiko spam/abuse pada form publik tanpa autentikasi.

## Pilihan yang Dipertimbangkan
1. **Wajib Autentikasi (Login/Register/Firebase Auth):**
   - *Kekurangan:* Memicu gesekan tinggi bagi korban panik dan berisiko membuat karya **tidak dinilai** oleh juri bila dianggap terkunci login wall (Guidebook Hal. 20).
2. **Sesi Kasus Anonim (`caseId` unik) + Rate Limiting per-IP:**

## Keputusan
- Halaman awal ([`app/page.tsx`](../../app/page.tsx)) langsung memberi akses ke upload multi-bukti ter-hash `SHA-256` di browser maupun **2 tombol demo 1-klik 100% sintetis** tanpa login.
- Setiap kasus memiliki `case_id` unik yang dipersistensikan di `CaseStore` SQLite (`data/cases.db`).
- Untuk mencegah spam dan penyalahgunaan kuota Gemini pada endpoint publik tanpa login, backend (`agent-service/app/main.py`) menerapkan **per-IP sliding-window rate limiter** (`RATE_LIMIT_MAX_REQUESTS=60` per `60` detik secara default, mendukung header `X-Forwarded-For` di belakang proxy Vercel/Render) yang mengembalikan `HTTP 429` ramah bila batas terlampaui.

## Konsekuensi
- **Positif:** Waktu ke nilai (*time-to-value*) `< 3 menit` untuk juri maupun korban, serta meminimalkan penyimpanan kredensial pengguna (mengurangi permukaan risiko akun sesuai prinsip minimalisasi data UU PDP).
- **Negatif / Mitigasi:** Riwayat kasus terikat pada URL `case_id` sesi tersebut; bila nanti dibutuhkan dashboard multi-perangkat untuk pendamping LBH/operator, sistem dapat menambah login opsional khusus peran admin (*Next Development*) tanpa menutup jalur anonim korban.
