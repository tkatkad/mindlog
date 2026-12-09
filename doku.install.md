# Panduan Instalasi & Deploy — Mind Log

Panduan ini disusun khusus agar mudah diikuti langkah demi langkah—baik oleh developer maupun pengguna umum tanpa latar belakang DevOps. Anda bebas memilih cara deploy yang paling sesuai dengan kebutuhan Anda: **100% gratis tanpa database (Mode A)** atau **memakai database Cloudflare D1 untuk statistik crawler (Mode B)**.

---

## Langkah Persiapan: Fork atau Gunakan Sebagai Template di GitHub

Jika Anda menggunakan repositori milik orang lain, klik **Fork** seperti biasa:
1. Buka halaman repositori **Mind Log** di GitHub dan pastikan Anda sudah login ke akun GitHub Anda.
2. Klik tombol **Fork** di pojok kanan atas halaman repositori.
3. Biarkan nama repositori tetap `mind-log` (atau ubah sesuai keinginan Anda, misalnya `catatan-pribadi`), lalu klik **Create fork**.
4. Sekarang Anda memiliki salinan penuh aplikasi di akun GitHub Anda sendiri (`https://github.com/USERNAME_ANDA/mind-log`).

### Bagaimana Jika Anda Pemilik Repo Open-Source Sekaligus Pengguna Pribadi?

Di GitHub, Anda **tidak bisa me-*fork* repo milik akun sendiri**, dan hasil *fork* dari repo *Public* **tidak dapat diubah menjadi *Private***. Gunakan salah satu dari **2 metode aman** berikut agar kode tetap bisa dibagikan gratis (*open-source*) tanpa membocorkan catatan pribadi atau *draft* Anda:

#### Metode 1 — Fitur "Template Repository" (Untuk Mode A: GitHub Repo Only)
1. **Repo 1 (Open Source / Public):** Unggah kode aplikasi bersih (tanpa catatan pribadi Anda), lalu buka **Settings** repositori di GitHub → centang **Template repository**. Repo ini bebas di-*fork* atau dipakai oleh publik secara gratis.
2. **Repo 2 (Pribadi Anda):** Pada halaman Repo 1, klik tombol hijau **"Use this template"** → **Create a new repository** (misalnya `catatan-saya`).
3. Jika Anda men-deploy Repo 2 melalui **Cloudflare Pages** (gratis), Anda boleh menyetel Repo 2 sebagai **Private**—sehingga file `.md`, *draft*, dan riwayat tulisan tetap tersembunyi di akun pribadi, sementara websitenya tetap dapat diakses publik. *(Catatan: GitHub Pages pada akun gratis mewajibkan repositori berstatus Public).*

#### Metode 2 — 1 Repo Public + Database Privat (Untuk Mode B: Cloudflare D1 + Worker)
1. Anda **cukup memiliki 1 repositori Public** berisi kode aplikasi frontend.
2. Seluruh catatan publik, *draft*, gambar WebP, dan blok gembok terenkripsi disimpan di database **Cloudflare D1** milik Anda (bukan di file `.md` repositori GitHub).
3. Siapa pun yang me-*fork* repositori GitHub Anda hanya menerima kerangka kode aplikasinya saja—tanpa menyentuh data pribadi di D1 Anda.

> **Keamanan Blok Gembok (`:::locked:::`) & Kredensial:**
> - Blok tergembok dienkripsi di browser dengan **AES-GCM 256-bit + PBKDF2 210.000 iterasi** (`ENC_V1:...`) sehingga tetap **tidak dapat dibuka oleh siapa pun tanpa password gembok Anda**, meskipun kode aplikasi dibagikan secara publik.
> - Gunakan password gembok yang kuat & unik (minimal 12+ karakter) dan hapus/ubah catatan contoh awal yang memakai password demo `rahasia123`.
> - **Jangan pernah** menuliskan **GitHub PAT**, **`ADMIN_SECRET`**, atau **password gembok** di dalam file `public/config.js` sebelum di-*commit* ke GitHub.

---

## Opsi 1: Deploy Gratis Tanpa Domain & Tanpa Database (Mode A)

Pada opsi ini, semua catatan dan gambar Anda disimpan sebagai file Markdown & WebP langsung di repositori GitHub Anda sendiri. **Biaya: Rp 0 / Gratis.**

### Bagian A: Membuat GitHub Fine-Grained Personal Access Token (PAT)

Token ini digunakan agar Anda bisa login ke **Editor Room** di website dan menulis/menyimpan catatan langsung ke repositori GitHub Anda.

1. Di GitHub, klik foto profil Anda di pojok kanan atas → pilih **Settings**.
2. Gulir ke paling bawah di menu sebelah kiri → klik **Developer settings**.
3. Pilih **Personal access tokens** → **Fine-grained tokens** → klik **Generate new token**.
4. Isi formulir sebagai berikut:
   - **Token name:** `Mind Log Admin`
   - **Expiration:** Pilih masa berlaku (misalnya `90 days` atau `No expiration` sesuai kenyamanan).
   - **Repository access:** Pilih **Only select repositories**, lalu pilih repositori hasil fork Anda (`mind-log`).
   - **Permissions** → buka bagian **Repository permissions** → cari **Contents** → ubah menjadi **Read and write**.
5. Klik **Generate token** di bagian bawah.
6. **Penting:** Segera salin token yang muncul (biasanya diawali `github_pat_...`) dan simpan di tempat aman (seperti Password Manager). GitHub tidak akan menampilkan token itu lagi setelah halaman ditutup.

### Bagian B: Mengisi `public/config.js`

1. Buka repositori hasil fork Anda di GitHub.
2. Klik file `public/config.js`, lalu klik ikon pensil (**Edit this file**).
3. Sesuaikan bagian berikut (Anda juga bisa mengganti judul `"Mind Log"`, memilih palet warna, dan mengatur jumlah catatan per halaman):

```javascript
window.DEVLOG_CONFIG = {
  storageMode: "github",
  site: {
    title: "Mind Log", // Bebas diganti nama brand pribadi Anda
    description: "Catatan teknis dan dokumentasi pribadi.",
    author: "Budi Santoso",
    baseUrl: "", // Biarkan kosong agar mendeteksi domain otomatis
    language: "id-ID", // "id-ID" (Bahasa Indonesia Default) atau "en-US" (English)
    palette: "professional", // Pilihan: professional, geeky, macho, feminist, modern, youthful, atau edisi Iron Maiden
    paletteMode: "light",    // "light" = dasar putih/terang, "dark" = dasar gelap
    logoStyle: "auto",       // "auto" | "modern-tech" | "terminal-badge" | "saas-gradient" | "editorial-minimalist"
    logoSlogan: "",          // Slogan opsional di bawah logo (kosongkan agar header ringkas)
    showHeroKicker: true,    // true = tampilkan baris info kecil di atas judul beranda, false = sembunyikan
    heroKicker: "",          // Teks kustom baris info di atas judul beranda (kosongkan "" untuk teks otomatis)
    notesPerPage: 5,         // Jumlah catatan per halaman di beranda (paginasi)
    footerCopyright: "Pak Proyek",     // Teks copyright footer (tahun otomatis)
    footerWhatsapp: "+628986886061",   // Nomor WhatsApp untuk tautan wa.me di footer
  },
  github: {
    owner: "USERNAME_GITHUB_ANDA", // Contoh: "budi-dev"
    repo: "mind-log",              // Nama repo hasil fork Anda
    branch: "main",
    notesPath: "content/notes",
    imagesPath: "content/images",
  },
  d1: {
    workerUrl: "",
  },
  admin: {
    passwordHash: "",
  },
};
```

4. Klik **Commit changes...** untuk menyimpan.

### Bagian C1: Deploy ke GitHub Pages (`username.github.io/mind-log`)

1. Di halaman repositori GitHub Anda, klik tab **Settings** → pilih menu **Pages** di sebelah kiri.
2. Pada bagian **Build and deployment** → **Source**, ubah dari *Deploy from a branch* menjadi **GitHub Actions**.
3. File workflow otomatis sudah tersedia di `.github/workflows/deploy.yml`. Setiap kali Anda melakukan *commit* ke branch `main` (atau menjalankan tab **Actions** → **Run workflow**), GitHub akan otomatis membangun aplikasi dan menerbitkannya.
4. Setelah proses selesai (sekitar 1–2 menit), alamat website Anda akan muncul di tab **Settings → Pages** (contoh: `https://budi-dev.github.io/mind-log/`).

### Bagian C2: Alternatif Deploy ke Cloudflare Pages (`proyek.pages.dev`)

Jika Anda lebih suka performa CDN Cloudflare secara gratis:
1. Daftar/login ke [dash.cloudflare.com](https://dash.cloudflare.com/).
2. Masuk ke menu **Workers & Pages** → klik **Create** → pilih tab **Pages** → **Connect to Git**.
3. Hubungkan akun GitHub Anda dan pilih repositori `mind-log`.
4. Isi pengaturan build:
   - **Framework preset:** `Vite` (atau `None`)
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
5. Klik **Save and Deploy**. Dalam 1–2 menit, situs Anda aktif di alamat `https://mind-log.pages.dev`.

---

## Opsi 2: Menghubungkan Domain Sendiri (Custom Domain Cloudflare DNS)

Jika Anda sudah memiliki domain (misalnya `catatanbudi.com`):

1. Pastikan domain Anda sudah diarahkan nameserver-nya ke akun Cloudflare Anda (menu **Websites** → **Add a site** di Cloudflare).
2. Buka proyek Anda di **Cloudflare Pages** (dari Langkah C2 di atas).
3. Masuk ke tab **Custom domains** → klik **Set up a custom domain**.
4. Ketik domain atau subdomain Anda (misalnya `notes.catatanbudi.com` atau `catatanbudi.com`).
5. Cloudflare akan otomatis menambahkan catatan DNS CNAME dan sertifikat HTTPS (SSL) gratis.
6. *(Opsional)* Buka `public/config.js` di GitHub jika ingin menuliskan `baseUrl: "https://notes.catatanbudi.com"` secara eksplisit, atau biarkan `""` agar otomatis terdeteksi.

---

## Opsi 3: Opsional Upgrade ke Cloudflare D1 + Worker (Mode B)

Pilih opsi ini jika Anda ingin:
- Menyimpan catatan dan gambar terkompresi (WebP Base64) di database **Cloudflare D1** tanpa memenuhi riwayat commit GitHub.
- Mendapatkan **statistik pengunjung manusia & bot crawler (Googlebot, Bingbot, Yandex, GPTBot)** secara langsung di **Editor Room**.
- Menghasilkan `/sitemap.xml` dan `/robots.txt` secara dinamis dari database.

### Langkah 1: Membuat Database D1 dan Menjalankan `schema.sql`

**Cara Termudah via Cloudflare Dashboard (Tanpa Terminal):**
1. Login ke Cloudflare Dashboard → pilih menu **Storage & Databases** → **D1 SQL Database**.
2. Klik **Create** → beri nama `mindlog-db` → klik **Create**.
3. Buka database `mindlog-db` yang baru dibuat → klik tab **Console**.
4. Buka file `schema.sql` dari repositori Anda, salin seluruh isinya, tempel ke kotak **Console**, lalu klik **Execute**.
5. Pastikan muncul empat tabel: `notes`, `images`, `page_views`, dan `auth_rate_limits` (untuk proteksi brute force Editor Room).

### Langkah 2: Deploy `worker.js`

1. Masuk ke menu **Workers & Pages** → klik **Create** → **Create Worker**.
2. Beri nama misalnya `mindlog-api` → klik **Deploy**.
3. Setelah dibuat, klik **Edit code**.
4. Hapus kode contoh bawaan, lalu salin seluruh isi file `worker.js` dari repositori Anda dan tempelkan ke editor Worker tersebut → klik **Deploy** di pojok kanan atas.

### Langkah 3: Menghubungkan Database D1 dan Password Admin ke Worker

1. Masih di halaman Worker `mindlog-api`, buka tab **Settings** → **Bindings** → klik **Add** → pilih **D1 database**:
   - **Variable name:** `DB` *(wajib persis huruf besar `DB`)*
   - **D1 database:** pilih `mindlog-db`
   - Klik **Save**.
2. Buka bagian **Variables and Secrets** di tab **Settings** → klik **Add**:
   - Tambahkan Secret bernama **`ADMIN_SECRET`** (pilih tipe *Secret* agar tersembunyi), lalu isi dengan token/password acak panjang **minimal 32 karakter** agar tahan serangan brute force.
   - *(Sangat Disarankan untuk Keamanan)* Tambahkan Variable bernama **`ALLOWED_ORIGIN`** berisi alamat website frontend Anda (misal `https://notes.catatanbudi.com`). Worker otomatis memblokir request API dari domain lain (`403 Forbidden`), membatasi percobaan login gagal hingga 5x per 5 menit (`429 Too Many Requests` selama 15 menit), dan mencegah banjir tulis D1.
3. Catat alamat URL Worker Anda (contoh: `https://mindlog-api.namaanda.workers.dev`).

### Langkah 4: Aktifkan Mode B di `public/config.js`

Edit file `public/config.js` di repositori GitHub Anda:

```javascript
window.DEVLOG_CONFIG = {
  storageMode: "d1",
  // ... bagian site tetap sama ...
  d1: {
    workerUrl: "https://mindlog-api.namaanda.workers.dev",
  },
};
```

Commit perubahan tersebut; website Anda otomatis terhubung ke Cloudflare D1!

---

## Cara Mengganti Bahasa, Nama Situs, Palet Warna, Paginasi & Password

### 1. Bahasa Website, Nama Situs, Gaya Logo CSS, Palet Warna, & Paginasi
1. Login ke **Editor Room** → buka tab **Tampilan & Config**. Gunakan **menu shortcut di bagian paling atas maupun paling bawah** halaman untuk melompat cepat ke bagian konfigurasi mana pun (*Palet Warna, Bahasa & Mode, Brand & Logo, Hero & Footer, Repo & Password,* atau *Salin config.js*) tanpa perlu scroll bolak-balik.
2. Pada bagian **Bahasa Website**, pilih **Bahasa Indonesia (Default)** (`id-ID`) atau **English (Global)** (`en-US`). Pengaturan ini langsung diterapkan ke tag teknis `<html lang>`, `<link rel="alternate" hreflang="id|en">` + `x-default`, `og:locale`, skema **JSON-LD (`inLanguage`)**, seluruh navigasi/antarmuka pembaca, banner cookie, serta ke-5 halaman syarat Google AdSense (*About, Privacy Policy, Terms & Conditions, Disclaimer, Contact*). Teks boilerplate default akan otomatis menyesuaikan tanpa menimpa teks kustom yang sudah Anda ubah.
3. Pada bagian **Pilihan Palet Warna Adaptif**, tersedia 13 tema dan di **masing-masing kartu palet** tersedia tombol **BG Putih** dan **BG Gelap** agar Anda bebas memilih latar putih bersih maupun latar gelap untuk palet mana pun:
   - **Palet Karakter Umum:** *Profesional (Cobalt & Slate)*, *Geeky (Terminal Emerald)*, *Macho (Carbon & Rust)*, *Editorial Plum (Feminist / Rosewood)*, *Modern (Obsidian Indigo)*, dan *Youthful (Sunlit Teal)*.
   - **Edisi Sampul Album Iron Maiden:** *Somewhere in Time* (`somewhere-in-time`), *Seventh Son of a Seventh Son* (`seventh-son`), *Powerslave* (`powerslave`), *Live After Death* (`live-after-death`), *The Trooper* (`the-trooper`), *The Final Frontier* (`final-frontier`), dan *Dance of Death* (`dance-of-death`).
4. Atur 3 elemen utama Hero Beranda sekaligus branding header: **Judul Situs** (`site.title`, tampil sebagai judul besar beranda & logo header), **Deskripsi Situs** (`site.description`, subjudul di bawah judul beranda & deskripsi SEO), **Tampilkan Baris Info Hero** (`site.showHeroKicker`, untuk menampilkan atau menyembunyikan teks status kecil di atas judul beranda), **Teks Kustom Baris Info Hero** (`site.heroKicker`, kosongkan untuk teks otomatis atau isi sesuai kebutuhan), **Mode Gaya Logo Header (CSS Murni)** (*Auto Mengikuti Tema Palet* atau kunci manual), serta **Slogan Logo** (`site.logoSlogan`)—setiap perubahan langsung terlihat secara *live*.
5. Sesuaikan juga **Catatan per Halaman** (`3`, `5`, `8`, `10`, atau `15`), **Footer Copyright** (bawaan `Pak Proyek` + tahun berjalan otomatis), serta **Nomor WhatsApp / Link `wa.me`** (bawaan `+628986886061`, tampil di footer sebagai **ikon WhatsApp yang dapat diklik saja** dan otomatis dipakai sebagai nomor kontak default di halaman AdSense & Legal), lalu klik **Simpan Pengaturan**. *(Pada tampilan seluler, tombol dan panel **hamburger menu** otomatis mengikuti palet yang aktif dengan warna latar berlawanan—gelap saat halaman berlatar putih, atau putih saat halaman berlatar gelap. Halaman depan dibuat ringkas—form pencarian langsung tanpa filter gembok atau deretan hashtag, dan tiap item artikel hanya menampilkan judul serta ringkasan; seluruh hashtag tetap dapat dicari via `#namatag` atau menu **Arsip Tag**.)*
6. Untuk menerapkan permanen ke seluruh pengunjung lain, salin isi kotak `public/config.js` di bagian bawah halaman tersebut ke file `public/config.js` di repositori GitHub Anda.

### 2. Password Login Editor Room & Mitigasi Serangan
- **Mode A (GitHub PAT):** Gunakan **GitHub Fine-Grained PAT** khusus 1 repositori; buat token baru di GitHub Settings jika ingin mengganti token lama.
- **Passphrase Lokal (`config.js`):** Dihash dengan **PBKDF2 210.000 iterasi** (min. 8 karakter) serta dilindungi *lockout* progresif setelah 3x gagal. Ubah di menu **Tampilan & Config** → **Ubah Password Editor Room Lokal** → salin hasil `config.js` terbaru ke repositori.
- **Mode B (Cloudflare D1):** Ubah nilai Secret `ADMIN_SECRET` (disarankan >= 32 karakter acak) di **Cloudflare Dashboard → Worker → Settings → Variables and Secrets**. Untuk proteksi berlapis dari DDoS & bot login, aktifkan juga **Cloudflare WAF Rate Limiting** atau **Cloudflare Access** di domain Anda.

### 3. Password Gembok Enkripsi (`:::locked:::`)
- Setiap blok terenkripsi bisa memakai password yang sama ataupun berbeda-beda (ditentukan saat Anda menekan tombol **"Kunci Bagian (Gembok)"** di Editor).
- Karena enkripsi terjadi 100% di browser menggunakan **AES-GCM 256-bit**, **tidak ada fitur "Lupa Password"** untuk blok terenkripsi. Untuk mengganti password blok: buka blok dengan password lama → salin isinya → buat blok gembok baru dengan password baru → simpan catatan.

---

## Persiapan & Pengajuan Google AdSense

**Mind Log** sudah dilengkapi seluruh halaman wajib (*Tentang Kami, Kebijakan Privasi, Syarat & Ketentuan, Disclaimer, Kontak*), banner pemberitahuan cookie, serta generator `ads.txt`. Ikuti langkah berikut sebelum mendaftar di [adsense.google.com](https://adsense.google.com):

1. **Gunakan Domain Kustom (`.com`, `.id`, `.dev`, dll.)**: Pasang domain sendiri melalui **Opsi 2** di atas agar URL memenuhi syarat TLD Google AdSense.
2. **Lengkapi Identitas Legal di Editor Room**:
   - Masuk ke **Editor Room** → buka tab **AdSense & Legal**.
   - Sebagian besar isian (*Tentang Kami*, *Kebijakan Privasi*, *Syarat & Ketentuan*, *Disclaimer*, *Kontak*) sudah otomatis terisi dari nama situs, penulis, dan nomor WhatsApp footer Anda (`footerWhatsapp` / default `+628986886061` otomatis menjadi **Nomor Telepon / WhatsApp Resmi** jika tidak diisi khusus).
   - **Wajib ganti Email Kontak Resmi** dengan email aktif yang benar-benar Anda kelola (dan sesuaikan nomor WhatsApp bila perlu), lalu klik **Simpan Pengaturan AdSense**.
   - Untuk menyimpan permanen ke repo, salin cuplikan `public/config.js` di tab **Tampilan & Config** ke repositori GitHub Anda.
3. **Pastikan Artikel Publik Memadai**: Tulis dan terbitkan minimal **12–15 catatan berstatus Published** yang orisinal dengan konten publik (>= 300 kata per artikel di luar blok gembok) serta hindari halaman kosong. Cek indikator real-time di bagian atas tab **AdSense & Legal**.
4. **Pasang Publisher ID (`ca-pub-...`) & `ads.txt`**:
   - Setelah mendaftar di dashboard AdSense, salin ID penayang Anda (`ca-pub-XXXXXXXXXXXXXXXX`) ke kolom **Publisher ID** di tab **AdSense & Legal**.
   - Centang opsi **Aktifkan injeksi skrip verifikasi Google AdSense**, simpan, lalu klik **Unduh ads.txt** atau **Commit ke GitHub** (Mode A) agar file dapat diakses di `https://domainanda.com/ads.txt`. *(Jika memakai Mode B Cloudflare Worker, Anda juga dapat mengisi variable `ADSENSE_PUBLISHER_ID` di Cloudflare Dashboard.)*
5. **Ajukan Review di AdSense**: Pastikan `sitemap.xml` (dapat diperiksa melalui tautan **Sitemap & JSON-LD** di bagian bawah halaman/footer bersama **Panduan Deploy**) sudah dikirim ke Google Search Console dan seluruh tautan footer dapat diakses publik tanpa error. Setiap halaman publik juga sudah dilengkapi ikon bagikan cepat ke **WhatsApp, Telegram, X, Instagram, dan Facebook**.

---

## Troubleshooting Error Umum

| Masalah / Pesan Error | Penyebab Umum | Solusi |
| :--- | :--- | :--- |
| **"GitHub Personal Access Token tidak valid"** | Token salah ketik, kedaluwarsa, atau belum diberi izin *Contents: Read and Write*. | Buat ulang Fine-Grained PAT dan pastikan repository target & izin `Contents: Read and Write` sudah dipilih. |
| **Halaman `404` saat refresh URL catatan di GitHub Pages** | GitHub Pages secara bawaan hanya melayani halaman statis. | Pastikan file `public/404.html` ikut ter-build ke `dist/404.html` dan jangan menghapus skrip redirect di `index.html`. |
| **"Token Admin Worker ditolak oleh server Cloudflare"** | Nilai `ADMIN_SECRET` di Cloudflare Worker belum disetel atau berbeda dengan yang diketik. | Periksa kembali `Settings → Variables and Secrets` pada Worker Anda dan pastikan nama variabelnya persis `ADMIN_SECRET`. |
| **Error CORS saat mengakses Mode B (D1)** | `workerUrl` di `config.js` salah atau `ALLOWED_ORIGIN` tidak cocok dengan domain frontend. | Pastikan URL Worker diawali `https://` tanpa garis miring `/` di akhir, dan nilai `ALLOWED_ORIGIN` sama persis dengan domain situs (atau `*` saat pengujian). |
| **Gambar gagal disimpan ke D1 ("melewati batas aman")** | Gambar asli terlalu besar atau dimensi ekstrem. | Kompresor WebP otomatis mengecilkan gambar hingga `< 450 KB`. Jika masih terlalu besar, potong (*crop*) gambar terlebih dahulu sebelum diunggah. |
| **"Password salah atau data telah dimodifikasi" saat membuka gembok** | Password tidak cocok dengan password saat blok dikunci (huruf besar/kecil berpengaruh). | Periksa kembali Caps Lock dan pastikan tidak ada spasi berlebih di awal/akhir password. |
