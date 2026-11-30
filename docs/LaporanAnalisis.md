# LAPORAN ANALISIS KEBUTUHAN SISTEM

## Sistem Informasi Terpadu Lost & Found Kampus (`lostnfound`)

**Mata Kuliah:** Sistem Web dan Seluler Lanjut (S1 Teknologi Informasi - 3 SKS)  
**Tanggal:** 3 November 2026  
**Status Dokumen:** Laporan Analisis Kebutuhan Proyek (Final Analysis Phase)  

---

### TABEL KONTRIBUSI TIM PROYEK

| Nama Anggota | NIM | Peran Tim Proyek | Kontribusi Utama dalam Analisis |
| :--- | :--- | :--- | :--- |
| **Dzakii Luqman Faid** | 2410506016 | UI/UX Designer | Formulasi Problem Statement 4 Bagian, Perancangan Alur UX Mobile/Web, Pemetaan Persona Pengguna, dan Penyusunan Wireframe Antarmuka. |
| **Lu’luatina Zakiyatal Fikri** | 2420506034 | Frontend Web Developer | Elisitasi Kebutuhan Admin Satpam, Perancangan Dashboard Web (React + Vite + Tailwind CSS), Alur Form BAST Digital, dan Matriks Ruang Lingkup. |
| **Farrel Apriandry Ciu** | 2430506056 | Backend Engineer | Analisis 5 Whys Akar Masalah, Perancangan Draf Endpoint REST API (ElysiaJS/Bun), DDL Neon Serverless PostgreSQL, dan Kebutuhan Non-Fungsional (ISO 25010). |
| **Nabila Syafiqah Zahran Firlina** | 2430506058 | Mobile Developer | Elisitasi Kebutuhan Civitas Akademika, Pemodelan User Story (React Native), Diagram Use Case & Spesifikasi Detail, serta Matriks Keterlacakan (Traceability Matrix). |

---

## 1. Latar Belakang

### 1.1 Deskripsi Topik
Pengelolaan barang hilang (*lost*) dan barang temuan (*found*) di kawasan kampus universitas terpadu sering kali menghadapi hambatan koordinasi operasional. Saat ini, civitas akademika (mahasiswa, dosen, dan tenaga kependidikan) bergantung pada pengumuman yang tersebar secara sporadis di grup percakapan media sosial (WhatsApp, Telegram, atau Instagram Story). Pendekatan yang tidak terpusat ini menimbulkan berbagai celah, seperti informasi yang cepat tertimbun, ketidakpastian posisi fisik penyimpanan barang, hingga tingginya risiko klaim fiktif oleh pihak yang tidak bertanggung jawab.

Di sisi lain, unit Satuan Pengamanan (Satpam) kampus di pos-pos penjagaan secara fisik sering menerima barang tercecer yang dititipkan oleh civitas. Namun, proses pencatatan inventaris masih dilakukan secara manual pada buku log kertas. Kondisi ini menyulitkan pencocokan data saat ada civitas yang datang melapor kehilangan, serta menghambat pembuatan berita acara penyerahan barang yang sah dan akuntabel.

### 1.2 Bukti dan Data Pendukung
Berdasarkan hasil survei awal dan observasi lapangan yang dilakukan di area kampus terpadu:
1. **Tingginya Frekuensi Kejadian:** Terdapat rata-rata 35 hingga 50 insiden barang tercecer setiap bulannya di lokasi-lokasi krusial seperti Perpustakaan Utama, Laboratorium Komputer Terpadu, Kantin, dan Gelanggang Olahraga.
2. **Rendahnya Tingkat Pengembalian (*Recovery Rate*):** Hanya sekitar $28\%$ barang hilang yang berhasil kembali ke pemilik sahnya dalam kurun waktu 7 hari. Sisanya menumpuk di pos pengamanan tanpa kejelasan status kepemilikan.
3. **Risiko Keamanan dan Penipuan:** Terdapat 4 kasus pengklaiman barang elektronik (gawai/laptop) yang salah sasaran akibat tidak adanya prosedur pengujian bukti kepemilikan dan dokumentasi serah terima yang resmi.

Oleh karena itu, diperlukan sebuah **Sistem Informasi Terpadu Lost & Found (`lostnfound`)** berbasis arsitektur *Client-Server* modern (Aplikasi Mobile React Native untuk Civitas, Dashboard Web React+Vite untuk Satpam, dan REST API ElysiaJS/Bun dengan Database Neon PostgreSQL) untuk memusatkan informasi dan mengamankan alur serah terima fisik barang.

---

## 2. Identifikasi Masalah (5 Whys Analysis)

Untuk memastikan bahwa pengembangan sistem difokuskan pada penyelesaian akar masalah dan bukan sekadar menangani gejala di permukaan, dilakukan analisis menggunakan teknik **5 Whys**:

```
[GEJALA]
Barang tercecer di kampus sering hilang permanen, klaim barang lambat, 
dan terjadi penumpukan barang tak bertuan di Pos Satpam.
       │
       ▼ (Mengapa 1?)
[Mengapa 1]: Informasi penemuan barang tersebar acak di media sosial dan tidak diketahui pemiliknya.
       │
       ▼ (Mengapa 2?)
[Mengapa 2]: Tidak ada katalog pusat yang dapat diakses seluruh civitas untuk mengecek barang yang ditemukan.
       │
       ▼ (Mengapa 3?)
[Mengapa 3]: Pencatatan titipan barang temuan di Pos Satpam masih menggunakan buku log manual dan terisolasi antar-pos.
       │
       ▼ (Mengapa 4?)
[Mengapa 4]: Tidak ada platform digital yang menghubungkan pelaporan civitas secara real-time dengan sistem inventaris Pos Satpam.
       │
       ▼ (Mengapa 5?)
[AKAR MASALAH (ROOT CAUSE)]
Tidak adanya sistem informasi terpadu berbasis jaringan yang mencatat, 
memverifikasi bukti kepemilikan, memetakan lokasi loker penyimpanan fisik, 
dan menerbitkan Berita Acara Serah Terima (BAST) Digital secara terpusat.
```

---

## 3. Pemetaan Stakeholder

### 3.1 Identifikasi dan Kepentingan Stakeholder

| Stakeholder | Peran / Jenis | Perangkat / Antarmuka | Kepentingan Utama |
| :--- | :--- | :--- | :--- |
| **Mahasiswa** | Pengguna Primer | Mobile App (React Native - Android/iOS) | Melaporkan kehilangan/temuan secara cepat, mengecek posisi penyimpanan barang di pos satpam, dan berdiskusi via *live chat*. |
| **Tenaga Kependidikan (Tendik / Dosen)** | Pengguna Primer | Mobile App & Web Browser | Melaporkan barang tercecer di area kerja/lab, serta mengklaim barang milik unit dengan perlindungan privasi data pribadi. |
| **Petugas Satpam** | Pengguna Primer (Admin) | Dashboard Web (React + Vite + Tailwind CSS) | Mencatat penerimaan fisik barang (*intake*), mengalokasikan nomor loker pos, menguji bukti kepemilikan, dan menerbitkan BAST Digital. |
| **Koordinator Keamanan Kampus** | Pengguna Sekunder | Dashboard Web (Analitik) | Memantau rekap data keberhasilan pengembalian barang (*recovery rate*) dan analisis gedung rawan kehilangan (*hotspot*). |
| **Komite Penjaminan Mutu & Pimpinan Kampus** | Sponsor / Pembuat Kebijakan | Laporan Cetak BAST / PDF | Memastikan transparansi tata kelola aset civitas dan kepatuhan Prosedur Operasional Standar (SOP) kampus. |
| **Unit TIK Kampus** | Pendukung Teknis | Server Infrastructure & Database | Menjamin ketersediaan API peladen (Bun Runtime), keamanan database Neon PostgreSQL, dan keandalan *object storage*. |

### 3.2 Matriks Grid Pengaruh-Kepentingan (Mendelows Grid)

```
  Pengaruh (Power) Tinggi
   ▲
   │  [JAGA KEPUASAN / KEEP SATISFIED]          │  [KELOLA ERAT / MANAGE CLOSELY]
   │  • Unit TIK Kampus                         │  • Petugas Satpam (Admin Operasional)
   │  • Pimpinan / Komite Penjaminan Mutu       │  • Koordinator Keamanan Kampus
   │                                            │
───┼────────────────────────────────────────────┼────────────────────────────────────────────► Kepentingan (Interest) Tinggi
   │  [PANTAU / MONITOR]                        │  [INFORMASIKAN RUTIN / KEEP INFORMED]
   │  • Unit Kebersihan / Facility Care         │  • Mahasiswa
   │                                            │  • Tenaga Kependidikan (Tendik / Dosen)
   │                                            │
```

**Catatan Analisis:**  
Mahasiswa dan Tendik memiliki kepentingan paling tinggi terhadap keberadaan sistem, namun pengaruh formalnya terhadap keputusan teknis rendah. Oleh karena itu, aspirasi mereka digali secara mendalam melalui kuesioner dan observasi alur kebiasaan. Di sisi lain, Petugas Satpam berada pada kuadran **Kelola Erat** karena alur kerja (*workflow*) harian mereka sangat menentukan validitas data BAST dan keberhasilan operasional sistem.

---

## 4. Problem Statement

Rumusan masalah disusun mengacu pada template standar 4 bagian:

* **Masalah Kondisi Saat Ini:** Penanganan dan pencatatan barang hilang/temuan di lingkungan kampus dilakukan secara manual, tidak terkoordinasi, dan tersebar di media sosial non-resmi.
* **Berdampak Pada:** Civitas Akademika (Mahasiswa dan Tendik) serta Petugas Satpam Kampus.
* **Akibat Terukur:** Tingkat pengembalian barang (*recovery rate*) rendah (hanya $28\%$), maraknya risiko klaim fiktif, serta penumpukan barang tanpa status hukum yang jelas di pos pengamanan.
* **Solusi Berhasil Jika:** 
  1. Katalog barang tercecer dapat diakses secara *real-time* dari ponsel pintar civitas ($100\%$ terintegrasi ke Pos Satpam).
  2. Bebas dari klaim salah sasaran dengan tingkat validasi BAST Digital $100\%$.
  3. Ketersediaan informasi lokasi fisik loker pos satpam terpantau akurat, meningkatkan *recovery rate* hingga $\ge 75\%$.

---

## 5. Arsitektur dan Karakteristik Sistem

### 5.1 Arsitektur Sistem Terpisah (Client-Server Architecture)

Sistem Informasi Lost & Found (`lostnfound`) menggunakan pendekatan arsitektur terpisah (*decoupled client-server architecture*) dengan spesifikasi tumpukan teknologi terpadu:

```
┌──────────────────────────────────────────────┐       ┌──────────────────────────────────────────────┐
│        KLIEN MOBILE (Civitas App)            │       │         KLIEN WEB (Admin Satpam)             │
│   React Native (Android & iOS via Expo)      │       │     React + Vite + Tailwind CSS Engine      │
└──────────────────────┬───────────────────────┘       └──────────────────────┬───────────────────────┘
                       │                                                      │
                       │ REST API (HTTPS JSON) & WebSocket (WSS)              │ REST API (HTTPS Admin)
                       ▼                                                      ▼
┌─────────────────────────────────────────────────────────────────────────────────────────────────────┐
│                               BACKEND API LAYER (ElysiaJS Server)                                   │
│            • Runtime Engine: Bun v1.1+                       • Port: 5000                           │
│            • Validasi Skema: TypeBox Runtime Check           • Autentikasi: JWT Bearer Token        │
│            • Realtime: Native WebSocket Handler (elysia.ws)  • Security: CORS, Helmet, Rate Limiter │
└──────────────────────┬──────────────────────────────────────────────────────┬───────────────────────┘
                       │                                                      │
                       │ Driver PostgreSQL Native                             │ S3 Protocol (Presigned URLs)
                       ▼                                                      ▼
┌──────────────────────────────────────────────┐       ┌──────────────────────────────────────────────┐
│          DATABASE NEON POSTGRESQL            │       │        CLOUD OBJECT STORAGE (S3)             │
│   Serverless Pooling, ACID Full Compliance   │       │   • Bucket Publik: Foto Barang               │
│   Tables: profiles, items, posts, claims, chat│       │   • Bucket Privat: Foto BAST & KTM           │
└──────────────────────────────────────────────┘       └──────────────────────────────────────────────┘
```

### 5.2 Karakteristik Khusus Sistem Berbasis Jaringan

1. **Client-Server Terpisah:** Aplikasi Mobile (React Native) dan Web Dashboard (React Vite) berkomunikasi sepenuhnya dengan peladen backend (ElysiaJS) melalui protokol REST API (HTTPS) dan WebSocket Secure (WSS). Peladen tidak menyajikan halaman tampilan untuk mobile.
2. **Tanpa Sesi (Stateless Architecture):** Setiap permintaan HTTP wajib menyertakan token otentikasi `Bearer JWT` pada header `Authorization`. Peladen tidak menyimpan state sesi pengguna di memori internal.
3. **Validasi Skema End-to-End dengan TypeBox:** Seluruh payload JSON, query params, dan URL path divalidasi secara ketat pada runtime backend untuk mencegah serangan *injection* dan menjamin keamanan tipe data.
4. **Penanganan Konektivitas Seluler yang Fluktuatif:** Klien mobile React Native memiliki mekanisme *network state detector* dan *graceful error messaging* saat koneksi seluler di basemen gedung terputus.
5. **Transisi Real-time & Konkurensi:** Komunikasi obrolan (*live chat*) dan perubahan status barang (misal dari `stored_at_security` menjadi `in_claim_process`) disiarkan secara instan menggunakan kanal WebSocket native Bun/ElysiaJS.

---

## 6. Kebutuhan Pengguna (User Requirements)

Proses pengumpulan kebutuhan dilakukan menggunakan kombinasi teknik elisitasi: **Wawancara Mendalam** (dengan Petugas Satpam & Koordinator Security), **Kuesioner Daring** (ke 120 Mahasiswa/Tendik), dan **Observasi Langsung** (pada alur serah terima barang di Pos 1 dan Pos 2 Kampus).

### 6.1 Hasil Elisitasi per Stakeholder

| Kode | Stakeholder | Kebutuhan Pengguna (Hasil Elisitasi) | Teknik Elisitasi |
| :--- | :--- | :--- | :--- |
| **UP-01** | Mahasiswa | Ingin melaporkan barang hilang atau temuan langsung dari ponsel pintar dengan mengunggah foto dan lokasi kampus. | Kuesioner & Observasi |
| **UP-02** | Mahasiswa | Ingin melihat feed barang tercecer yang dapat difilter berdasarkan status (termasuk yang sudah ada di Pos Satpam). | Kuesioner |
| **UP-03** | Mahasiswa | Ingin berkomunikasi secara langsung (*in-app chat*) tanpa membagikan nomor telepon pribadi ke publik. | Kuesioner |
| **UP-04** | Tendik / Dosen | Ingin kepastian bahwa barang temuan berharga tersimpan aman di Pos Satpam resmi kampus. | Wawancara |
| **UP-05** | Petugas Satpam | Ingin mencatat titipan fisik barang temuan dari penemu secara digital (*security intake*) dan menetapkan nomor rak/loker pos. | Wawancara & Observasi |
| **UP-06** | Petugas Satpam | Ingin melakukan wawancara uji bukti kepemilikan dan mengisi formulir Berita Acara Serah Terima (BAST) Digital dengan cepat. | Wawancara & Observasi |
| **UP-07** | Petugas Satpam | Ingin memotret identitas pengambil (KTM) dan foto serah terima fisik langsung menggunakan webcam perangkat pos. | Wawancara |
| **UP-08** | Koordinator Security| Ingin melihat statistik bulanan tingkat pengembalian barang dan peta lokasi gedung paling sering terjadi kehilangan (*hotspot*). | Wawancara |

---

## 7. Kebutuhan Fungsional (Functional Requirements)

Kebutuhan fungsional mendefinisikan perilaku spesifik yang wajib dilakukan oleh sistem. Pengelompokan prioritas menggunakan metode **MoSCoW** (*Must have, Should have, Could have, Won't have*).

| Kode KF | Pernyataan Kebutuhan Fungsional | Pengguna | Prioritas (MoSCoW) |
| :--- | :--- | :--- | :---: |
| **KF-01** | Sistem harus menyediakan fitur registrasi dan login menggunakan email kampus, nomor identitas (NIM/NIP), serta enkripsi kata sandi. | Seluruh Pengguna | **Must Have** |
| **KF-02** | Sistem harus memvalidasi otorisasi berbasis peran (RBAC Guard) untuk membatasi akses fitur Admin Satpam (`admin_satpam`). | Sistem Backend | **Must Have** |
| **KF-03** | Sistem harus memungkinkan civitas menerbitkan laporan barang hilang (*lost*) dan temuan (*found*) dilengkapi foto, deskripsi, dan lokasi gedung. | Mahasiswa, Tendik | **Must Have** |
| **KF-04** | Sistem harus menyediakan fitur pencarian teks instan dan penyaringan katalog barang berdasarkan status (`active`, `stored_at_security`, `resolved`), kategori, dan lokasi. | Seluruh Pengguna | **Must Have** |
| **KF-05** | Sistem harus menyediakan antarmuka pencatatan barang fisik masuk (*security intake*) bagi Satpam untuk mengalokasikan Pos Jaga dan nomor loker/rak penyimpanan. | Petugas Satpam | **Must Have** |
| **KF-06** | Sistem harus menyediakan fitur formulir BAST Digital untuk mencatat data penerima, deskripsi uji bukti kepemilikan, serta unggah foto KTM dan foto penyerahan. | Petugas Satpam | **Must Have** |
| **KF-07** | Sistem harus secara otomatis mengubah status barang menjadi `resolved` dan mengunci laporan serta ruang chat terkait saat BAST Digital divalidasi. | Sistem Backend | **Must Have** |
| **KF-08** | Sistem harus menyediakan layanan percakapan langsung (*real-time chat*) dua arah berbasis WebSocket antara pelapor, pemohon, dan satpam. | Mahasiswa, Tendik, Satpam | **Must Have** |
| **KF-09** | Sistem harus dapat mengekspor lembar dokumen BAST Digital resmi ke dalam format file cetak **PDF**. | Petugas Satpam | **Should Have** |
| **KF-10** | Sistem harus menyajikan visualisasi statistik KPI (total barang masuk, *recovery rate*) dan peta area rawan kehilangan (*hotspot analysis*) pada Dashboard Web. | Koordinator Security, Satpam | **Should Have** |
| **KF-11** | Sistem dapat merekomendasikan daftar barang temuan sejenis yang cocok berdasarkan kesamaan deskripsi dan lokasi penemuan. | Mahasiswa, Tendik | **Could Have** |

---

## 8. Kebutuhan Non-Fungsional (Non-Functional Requirements)

Kebutuhan non-fungsional mengacu pada standar kualitas produk **ISO/IEC 25010:2023** dan wajib dirumuskan secara presisi serta terukur:

| Kode KNF | Karakteristik ISO 25010 | Spesifikasi Kebutuhan Terukur (Measurable Requirement) |
| :--- | :--- | :--- |
| **KNF-01** | **Efisiensi Kinerja** (*Performance Efficiency*) | Endpoint API pencarian barang (`GET /api/items`) harus memberikan respons $\le 150\text{ ms}$ pada beban 500 permintaan konkuren bersamaan menggunakan runtime Bun dan Neon Postgres connection pooler. |
| **KNF-02** | **Efisiensi Kinerja** (*Performance Efficiency*) | Latensi pengiriman dan penerimaan pesan instan pada kanal WebSocket (`/ws/chat`) tidak boleh melebihi $300\text{ ms}$ dalam kondisi jaringan seluler normal. |
| **KNF-03** | **Keamanan** (*Security & Data Privacy*) | Seluruh saluran komunikasi wajib menggunakan enkripsi SSL/TLS 1.3 (HTTPS & WSS). Berkas foto identitas (KTM) disimpan pada bucket privat S3 dan hanya dapat diakses melalui *Presigned URL* berdurasi terbatas (maksimal 15 menit). |
| **KNF-04** | **Keamanan** (*Security & Auditability*) | Setiap transaksi penerbitan BAST Digital bersifat *immutable* (tidak dapat diubah/dihapus) dan mencatat log audit yang merekam timestamp presisi serta NIK Petugas Satpam penanggung jawab. |
| **KNF-05** | **Keandalan** (*Reliability*) | Layanan basis data Neon PostgreSQL dan Backend Server harus menjaga ketersediaan (*availability SLA*) minimal $99.5\%$ per bulan. Aplikasi mobile harus menampilkan pesan galat yang ramah saat koneksi terputus tanpa mengalami *crash*. |
| **KNF-06** | **Kapabilitas Interaksi** (*Usability*) | Petugas Satpam di pos penjagaan harus dapat menyelesaikan seluruh alur *security intake* barang masuk dan validasi BAST Digital dalam maksimal **3 langkah interaksi (clicks)** pada antarmuka web. |
| **KNF-07** | **Kompatibilitas** (*Compatibility*) | Dashboard Web Admin wajib berjalan responsif tanpa cacat tampilan pada layar PC Pos (1366x768) dan Tablet (10 inci). Aplikasi Mobile wajib berjalan stabil pada Android versi 10.0+ dan iOS 15.0+. |

---

## 9. Ruang Lingkup Sistem

### 9.1 Dalam Scope (In-Scope)
1. Pengembangan **Aplikasi Mobile (React Native)** untuk civitas akademika (Mahasiswa & Tendik) yang mendukung pendaftaran akun, pembuatan laporan *Lost/Found*, katalog feed barang, dan *live chat*.
2. Pengembangan **Dashboard Web Admin (React + Vite + Tailwind CSS)** untuk Petugas Satpam yang mencakup modul *Intake* barang fisik, inventaris loker pos, validasi klaim BAST Digital, cetak PDF, dan analitik *hotspot*.
3. Pengembangan **Backend REST API & WebSocket (ElysiaJS / Bun)** dan skema basis data relasional **Neon Serverless PostgreSQL**.
4. Pengelolaan media penyimpanan foto barang (bucket publik) dan foto identitas/BAST (bucket privat S3 *presigned URL*).
5. Lingkup wilayah operasional terbatas pada kawasan Lingkungan Kampus Terpadu Universitas.

### 9.2 Luar Scope (Out-of-Scope)
1. Integrasi otomatisasi pintu loker fisik berbasis IoT (*smart locker lock*).
2. Sistem transaksi pembayaran denda atau biaya penyimpanan barang secara online.
3. Fitur pengiriman fisik barang ke luar area kampus menggunakan kurir ekspedisi pihak ketiga.
4. Integrasi SSO (*Single Sign-On*) OAuth2 Kampus (direncanakan pada Fase 2).

### 9.3 Asumsi Pengembangan
1. Setiap Pos Satpam yang ditunjuk telah memiliki minimal 1 unit perangkat komputer desktop atau tablet yang terhubung ke jaringan internet kampus dan dilengkapi *webcam*.
2. Seluruh mahasiswa dan tendik yang menggunakan aplikasi memiliki nomor identitas resmi (NIM/NIP) yang valid.

### 9.4 Batasan Sistem (Constraints)
1. **Waktu Pengembangan:** Harus selesai dikembangkan dan diuji dalam waktu 1 semester berjalan.
2. **Komposisi Tim:** 4 orang pengembang (UI/UX, Web Dev, Backend Engine, Mobile Dev).
3. **Versi Perangkat Lunak:** Bun Runtime v1.1+, React Native Expo SDK 51+, Neon PostgreSQL v16.

---

## 10. User Story dan Spesifikasi Use Case

### 10.1 Daftar User Story Utama

| ID Story | User Story (Format Standar) | Kriteria Penerimaan (*Acceptance Criteria* / Given-When-Then) |
| :--- | :--- | :--- |
| **US-01** | **Sebagai** Mahasiswa,  <br>**Saya ingin** melaporkan barang temuan dengan foto dan lokasi gedung kampus via aplikasi mobile,  <br>**Agar** pemilik sah barang tersebut dapat menyadarinya. | **Given:** Pengguna telah masuk ke aplikasi mobile. <br>**When:** Pengguna mengunggah foto barang, memilih tipe 'Found', menginput lokasi "Gedung Lab Terpadu", dan menekan 'Kirim'. <br>**Then:** Sistem menyimpan laporan berstatus `active`, menerbitkan kode tiket, dan menampilkan konfirmasi sukses dalam waktu $\le 2\text{ detik}$. |
| **US-02** | **Sebagai** Mahasiswa yang kehilangan barang,  <br>**Saya ingin** melihat status lokasi penyimpanan barang temuan di Pos Satpam,  <br>**Agar** saya tahu ke pos mana saya harus mendatangi langsung. | **Given:** Laporan barang temuan telah fisik diserahkan ke satpam. <br>**When:** Mahasiswa membuka detail barang di aplikasi. <br>**Then:** Aplikasi menampilkan badge hijau *"Disimpan di Pos 1 - Gerbang Utama (Loker A-03)"* beserta nomor kontak pos jaga. |
| **US-03** | **Sebagai** Petugas Satpam,  <br>**Saya ingin** mencatat penerimaan fisik barang temuan di pos jaga via Dashboard Web,  <br>**Agar** status barang di aplikasi otomatis berubah menjadi tersimpan di pos. | **Given:** Satpam menerima titipan fisik barang dari penemu di pos jaga. <br>**When:** Satpam memasukkan kode tiket barang pada menu Intake, memilih Pos Jaga, menginput nomor loker "Loker-B2", dan klik 'Konfirmasi'. <br>**Then:** Sistem memperbarui status barang menjadi `stored_at_security` dan mengirimkan notifikasi ke pelapor. |
| **US-04** | **Sebagai** Petugas Satpam,  <br>**Saya ingin** menerbitkan formulir BAST Digital lengkap dengan foto identitas pemohon (KTM),  <br>**Agar** proses penyerahan barang memiliki bukti hukum yang sah dan akuntabel. | **Given:** Pemohon berhasil melewati tes pengujian kunci/ciri barang di pos. <br>**When:** Satpam mengisi data pemohon, memotret KTM via webcam, memotret momen penyerahan, dan menekan 'Validasi BAST'. <br>**Then:** Sistem mengubah status barang menjadi `resolved`, menyimpan rekaman BAST, dan menghasilkan file PDF yang siap dicetak. |

---

### 10.2 Use Case Diagram

Diagram Use Case berikut memvisualisasikan interaksi aktor pengguna (Civitas Akademika) dan aktor admin (Petugas Satpam) terhadap batasan sistem Lost & Found:

```mermaid
flowchart LR
    subgraph Aktor System
        C(("Civitas Akademika<br>(Mahasiswa / Tendik)"))
        S(("Petugas Satpam<br>(Admin Operasional)"))
    end

    subgraph Lost and Found System Boundary
        UC_AUTH["UC-01: Autentikasi & Akun"]
        UC_REPORT["UC-02: Buat Laporan Barang (Lost/Found)"]
        UC_SEARCH["UC-03: Cari & Filter Feed Barang"]
        UC_CHAT["UC-04: Live Chat Koordinasi"]
        UC_INTAKE["UC-05: Intake Inventaris Pos Satpam"]
        UC_BAST["UC-06: Validasi Klaim & Terbitkan BAST Digital"]
        UC_PDF["UC-07: Ekspor & Cetak PDF BAST"]
        UC_DASH["UC-08: Monitoring KPI & Hotspot Kampus"]
    end

    C --> UC_AUTH
    C --> UC_REPORT
    C --> UC_SEARCH
    C --> UC_CHAT

    S --> UC_AUTH
    S --> UC_SEARCH
    S --> UC_CHAT
    S --> UC_INTAKE
    S --> UC_BAST
    S --> UC_PDF
    S --> UC_DASH

    UC_BAST ..->|"includes"| UC_INTAKE
```

---

### 10.3 Spesifikasi Detail Use Case

#### 1. Spesifikasi Use Case UC-05: Intake Inventaris Pos Satpam

| Atribut Use Case | Detail Spesifikasi |
| :--- | :--- |
| **ID / Nama Use Case** | **UC-05: Intake Inventaris Pos Satpam** |
| **Aktor Utama** | Petugas Satpam (Admin Operasional) |
| **Deskripsi Singkat** | Proses pencatatan penerimaan fisik barang temuan yang dibawakan oleh penemu ke pos pengamanan kampus, mencakup alokasi lokasi pos dan nomor rak/loker fisik. |
| **Prakondisi** | Petugas Satpam telah login ke Dashboard Web Admin dengan akun peran `admin_satpam`. Barang fisik sudah ada di meja pos jaga. |
| **Pemicu (*Trigger*)** | Penemu menyerahkan fisik barang ke Pos Satpam dan menunjukkan kode tiket dari aplikasi mobile. |
| **Alur Utama (*Main Flow*)** | 1. Satpam membuka menu **Penerimaan Fisik (Intake)** di Dashboard Web. <br>2. Satpam menginput kode tiket laporan barang atau mencari judul barang. <br>3. Sistem menampilkan pratinjau data laporan awal dari penemu. <br>4. Satpam memilih nama Pos Satpam penjaga, memasukkan kode nomor loker/rak (misal: *Loker-A12*), dan mengisi catatan kondisi fisik barang. <br>5. Satpam menekan tombol **"Konfirmasi Penerimaan Fisik"**. <br>6. Backend API memperbarui status barang menjadi `stored_at_security`, merekam `security_received_at` dan `security_received_by`. <br>7. Sistem memperbarui antarmuka web dan menyiarkan perubahan status ke klien mobile. |
| **Alur Alternatif (*Alternative Flow*)** | **4a. Laporan Belum Dibuat Penemu:** Satpam memilih opsi *"Input Laporan Baru atas Nama Penemu"*, memasukkan data barang, lalu melanjutkan ke langkah 5. |
| **Alur Pengecualian (*Exception Flow*)** | **2a. Kode Tiket Tidak Ditemukan:** Sistem menampilkan pesan *"Kode Tiket Tidak Valid"*. Satpam melakukan pencarian manual berdasarkan kata kunci nama barang. |
| **Pascakondisi** | Status barang berubah menjadi `stored_at_security`. Lokasi loker tersimpan di database Neon Postgres. Laporan muncul di feed publik dengan badge terverifikasi pos. |
| **Kebutuhan Terkait** | KF-05, KNF-01, KNF-06, US-03. |

---

#### 2. Spesifikasi Use Case UC-06: Validasi Klaim & Terbitkan BAST Digital

| Atribut Use Case | Detail Spesifikasi |
| :--- | :--- |
| **ID / Nama Use Case** | **UC-06: Validasi Klaim & Terbitkan BAST Digital** |
| **Aktor Utama** | Petugas Satpam (Admin Operasional); Pendukung: Pemohon (Pemilik Sah) |
| **Deskripsi Singkat** | Proses pengujian bukti kepemilikan sah barang, pencatatan identitas penerima, dokumentasi foto KTM dan penyerahan fisik, serta penerbitan Berita Acara Serah Terima (BAST) Digital. |
| **Prakondisi** | Barang tercecer tersimpan di pos satpam (`stored_at_security`). Pemohon mendatangi pos dengan membawa bukti identitas (KTM/NIP). |
| **Pemicu (*Trigger*)** | Satpam menekan tombol **"Validasi Serah Terima (BAST)"** pada detail barang di Dashboard Web. |
| **Alur Utama (*Main Flow*)** | 1. Satpam menguji bukti kepemilikan pemohon (misal: meminta buka kunci PIN HP, atau menyebutkan isi rahasia dompet). <br>2. Setelah terbukti sah, Satpam mengisi form BAST Digital: Nama Penerima, NIM/NIP, Unit/Fakultas, No WA, dan Catatan Uji Bukti. <br>3. Satpam mengaktifkan kamera webcam web untuk memotret foto identitas (KTM) pemohon. <br>4. Satpam memotret foto dokumentasi serah terima fisik barang bersama pemohon. <br>5. Satpam menekan tombol **"Terbitkan BAST & Selesaikan (Mark Resolved)"**. <br>6. Backend menyimpan data ke tabel `claim_validations`, mengunggah foto ke S3 storage privat, dan mengubah status barang menjadi `resolved`. <br>7. Sistem menghasilkan nomor registrasi BAST resmi dan menampilkan tombol unduh PDF. |
| **Alur Pengecualian (*Exception Flow*)** | **1a. Pengujian Bukti Gagal / Klaim Ditolak:** Satpam menolak penyerahan, menekan tombol *"Tolak Klaim"*, dan sistem merekam indikasi klaim tak sah pada log audit. Status barang tetap `stored_at_security`. |
| **Pascakondisi** | Laporan barang berstatus `resolved`. Ruang chat terkait dikunci secara otomatis. Berkas BAST Digital tersimpan secara permanen. |
| **Kebutuhan Terkait** | KF-06, KF-07, KNF-03, KNF-04, US-04. |

---

## 11. Draf Endpoint REST API

Draf kontrak API berikut dirancang untuk mengeksekusi logika bisnis sistem pada peladen **ElysiaJS (Bun Runtime)** dan seluruhnya dapat ditelusuri balik ke Kebutuhan Fungsional (KF):

| HTTP Method | API Endpoint Path | Deskripsi Fungsi Operasional | Hak Akses Peran | Kode KF Terkait |
| :--- | :--- | :--- | :--- | :---: |
| `POST` | `/api/auth/register` | Mendaftarkan akun civitas akademika baru (Mahasiswa/Tendik). | Publik | KF-01 |
| `POST` | `/api/auth/login` | Otentikasi email & password, mengembalikan token JWT Bearer. | Publik | KF-01 |
| `GET` | `/api/items` | Mengambil katalog feed barang (parameter: `type`, `status`, `search`, `location`). | Wajib Token JWT | KF-04 |
| `GET` | `/api/items/:id` | Mengambil detail rinci barang beserta info pos penjaga dan loker. | Wajib Token JWT | KF-04 |
| `POST` | `/api/items` | Mempublikasikan laporan barang baru (*lost* atau *found*). | Wajib Token JWT | KF-03 |
| `PATCH` | `/api/security/intake/:id` | Mengonfirmasi penerimaan fisik barang di pos & menetapkan nomor loker. | Admin Satpam | KF-05 |
| `POST` | `/api/claims/validate` | Menginput formulir BAST Digital, memvalidasi klaim, & set status `resolved`. | Admin Satpam | KF-06, KF-07 |
| `GET` | `/api/claims/:id/export-pdf` | Menggenerasi dan mengunduh berkas PDF resmi lembar BAST Digital. | Admin Satpam | KF-09 |
| `GET` | `/api/admin/metrics` | Mengambil data KPI bulanan (*total items*, *recovery rate*, *pending claims*). | Admin Satpam | KF-10 |
| `WS` | `/ws/chat` | Channel WebSocket native untuk pertukaran pesan live chat antar-pengguna. | Wajib Token JWT | KF-08 |

---

## 12. Kriteria Keberhasilan dan Matriks Keterlacakan

### 12.1 Kriteria Keberhasilan Proyek (SMART Criteria)

* **S (Specific):** Sistem berhasil mengintegrasikan seluruh alur pelaporan barang tercecer civitas dengan pencatatan fisik di Pos Satpam melalui penerbitan BAST Digital secara terpusat.
* **M (Measurable):** 
  1. Tingkat pengembalian barang (*recovery rate*) meningkat dari $28\%$ menjadi minimal $\ge 75\%$.
  2. $100\%$ transaksi serah terima barang terbukti sah dan terdokumentasi dengan BAST Digital.
  3. Skor *System Usability Scale* (SUS) antarmuka web dan mobile mencapai nilai $\ge 75$ dari responden uji coba.
* **A (Achievable):** Target dapat dicapai dalam 1 semester dengan memanfaatkan tumpukan teknologi modern berkecepatan tinggi (Bun/ElysiaJS dan React Native).
* **R (Relevant):** Mengatasi secara langsung akar masalah penumpukan barang tak bertuan dan kerawanan klaim fiktif di lingkungan kampus.
* **T (Time-bound):** Aplikasi Mobile, Dashboard Web, dan REST API ter-deploy penuh di lingkungan pengujian kampus pada akhir minggu ke-14 semester.

---

### 12.2 Matriks Keterlacakan (Traceability Matrix)

Matriks keterlacakan ini memastikan bahwa setiap komponen teknis (Endpoint API, User Story, Kebutuhan KNF, Kebutuhan KF) dapat ditelusuri balik secara eksplisit ke Akar Masalah dan Kriteria Keberhasilan:

| Akar Masalah (Root Cause) | Stakeholder Terdampak | Kode Kebutuhan (KF / KNF) | User Story / Use Case | Draf Endpoint REST API | Kriteria Keberhasilan (SMART) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Informasi barang tersebar acak & lokasi fisik pos tidak diketahui. | Mahasiswa, Tendik | KF-03, KF-04, KNF-01 | US-01, US-02, UC-02, UC-03 | `POST /api/items`, `GET /api/items` | $\ge 75\%$ *recovery rate* & Skor SUS $\ge 75$. |
| Pencatatan titipan barang di Pos Satpam masih manual dan terisolasi. | Petugas Satpam | KF-05, KNF-06 | US-03, UC-05 | `PATCH /api/security/intake/:id` | $100\%$ barang temuan fisik terdata nomor lokernya. |
| Tidak ada mekanisme validasi bukti & timbul risiko klaim fiktif. | Petugas Satpam, Civitas | KF-06, KF-07, KNF-03, KNF-04 | US-04, UC-06 | `POST /api/claims/validate` | $0\%$ kasus klaim fiktif/salah sasaran. |
| Sulitnya koordinasi langsung antar pihak terkait secara aman. | Mahasiswa, Satpam | KF-08, KNF-02 | UC-04 | `WS /ws/chat` | Latensi chat $\le 300\text{ ms}$. |
| Dokumentasi penyerahan barang tidak memiliki kekuatan hukum/audit. | Koordinator Security, Pimpinan | KF-09, KF-10 | UC-07, UC-08 | `GET /api/claims/:id/export-pdf`, `GET /api/admin/metrics` | Dokumen BAST PDF tergenerasi $100\%$ terintegrasi. |

---

## 13. Daftar Pustaka dan Lampiran

### 13.1 Daftar Pustaka (Rujukan Standar)

1. **ISO/IEC/IEEE 29148:2018.** *Systems and software engineering — Life cycle processes — Requirements engineering.* International Organization for Standardization / IEEE.
2. **ISO/IEC 25010:2023.** *Systems and software engineering — Systems and software Quality Requirements and Evaluation (SQuaRE) — Product quality model.* ISO/IEC.
3. **Sommerville, I. (2016).** *Software Engineering* (10th ed.). Pearson Education.
4. **Cockburn, A. (2001).** *Writing Effective Use Cases.* Addison-Wesley Professional.
5. **Fielding, R. T. (2000).** *Architectural Styles and the Design of Network-based Software Architectures* (Doctoral dissertation). University of California, Irvine.

---

### 13.2 Lampiran Notulen Diskusi Tim

* **Tanggal Diskusi:** 29 Oktober 2026 (13:30 - 15:15 WIB)
* **Lokasi:** Ruang Diskusi Gedung Laboratorium Terpadu Kampus
* **Agenda:** Elisitasi Kebutuhan & Formulasi Cetak Biru Sistem Lost & Found (`lostnfound`)
* **Hasil Keputusan Utama:**
  1. Sepakat mengganti arsitektur *monolith* menjadi *decoupled client-server* dengan ElysiaJS (Bun) dan Neon Postgres untuk mengejar kriteria latensi KNF-01 ($\le 150\text{ ms}$).
  2. Menetapkan Pos Satpam Kampus sebagai satu-satunya otoritas yang berhak mengubah status barang menjadi `stored_at_security` dan `resolved` melalui penerbitan BAST Digital.
  3. Membagi pengerjaan menjadi 4 peran teknis utama: UI/UX (Dzakii), Frontend Web (Lu’luatina), Backend (Farrel), dan Mobile Client (Nabila).

---
*Laporan Analisis Kebutuhan Sistem ini disusun sebagai dokumen resmi pengesahan tahap awal perancangan Sistem Informasi Terpadu Lost & Found Kampus (`lostnfound`).*
