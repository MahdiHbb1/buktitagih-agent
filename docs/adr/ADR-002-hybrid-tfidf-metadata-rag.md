# ADR-002: Hybrid TF-IDF + Metadata Regulation RAG (16 Pasal Hukum RI)

- **Status:** Accepted
- **Tanggal:** 2026-12-13
- **Konteks:** Dalam domain hukum konsumen Indonesia, kesalahan mengutip pasal yang sudah dicabut (mis. POJK 77/2016 dan POJK 10/2022 yang telah dicabut dan diganti `POJK 40/2024` & `POJK 22/2023`) atau salah menyarankan kanal pelaporan antara pinjol legal OJK dan pinjol ilegal berbahaya bagi korban.

## Pilihan yang Dipertimbangkan
1. **Free-text LLM Parametric Memory:** Mengandalkan memori model bahasa langsung tanpa corpus terkurasi.
   - *Kekurangan:* Rawan halusinasi nomor pasal, tidak deterministik, dan sering mencampuradukkan aturan lama.
2. **External Managed Vector DB (Pinecone/Qdrant/AstraDB):** Menambah latensi jaringan, biaya/kredensial tambahan, dan ketergantungan layanan eksternal untuk korpus hukum ringkas.
3. **In-Process Hybrid TF-IDF + Strict Metadata Filtering (`regulation_rag.py`):** Indeks `scikit-learn` `TfidfVectorizer(ngram_range=(1, 2))` di atas 16 chunk hukum terkurasi dalam [`regulations_corpus.json`](../../agent-service/app/data/regulations_corpus.json), dipadukan dengan filter metadata `ViolationCategory` dan `LegalityStatus`.

## Keputusan
Menggunakan **In-Process Hybrid TF-IDF + Metadata Filtering**:
- Filter ketat berdasarkan `ViolationCategory` aktif (plus `SPAM` bila `flooding_detected`) dan `LegalityStatus` (`LEGAL_OJK` vs `ILEGAL_TERIDENTIFIKASI`/`TIDAK_TERDAFTAR`).
- Skor relevansi menggabungkan rasio overlap kategori metadata, kemiripan kosinus bigram TF-IDF, dan boost kata kunci hukum spesifik.
- Ekspos juga fungsi `search_regulations_by_query()` untuk menjawab pertanyaan bebas di **Case Co-Pilot**.

## Konsekuensi
- **Positif:** `0 ms` overhead jaringan eksternal, 100% reproduksibel pada CI/CD dan mode offline, tidak pernah memunculkan pasal di luar korpus terverifikasi (`19/19` kasus pelanggaran pada benchmark ter-grounding `100%`).
- **Catatan Pengembangan Lanjutan:** Apabila korpus berkembang dari 16 pasal ke ribuan yurisprudensi/surat edaran di masa depan, indeks dapat dipindahkan ke `pgvector` (Supabase) tanpa mengubah kontrak `RegulationChunk`.
