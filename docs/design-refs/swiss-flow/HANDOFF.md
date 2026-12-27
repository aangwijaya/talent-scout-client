# Talent Scout · Handoff Swiss Paper Flow

> Salinan repo dari handoff pemilik produk. Hanya tautannya yang disesuaikan. Galeri PNG dan PDF audit tidak ikut, karena keempat HTML menampilkan keadaan yang sama. Issue GitHub menentukan ruang lingkup tiap paket.

**Untuk Claude Control Plane dan verifier desain** · 27 Desember 2026 · Client SvelteKit

Pemilik produk telah memilih homepage Obsidian Ticket untuk desktop, Underline dengan Compact Cards untuk mobile, dan Swiss Paper Flow untuk halaman berikutnya. Simpan versi sebelumnya. Implementasikan pengalaman ini pada aplikasi yang ada. Dokumen ini adalah brief implementasi dan verifikasi. Belum ada perubahan production dari handoff ini.

## Mulai di sini

1. Buka acuan HTML di tabel bawah di browser. Klik gambar atau nama perangkat untuk mencoba interaksi. Jika browser memblokir file lokal, sajikan folder mockup melalui server statis lokal.
2. Baca [audit lengkap](AUDIT.md). Audit 27 Desember memakai Chromium dan snapshot `origin/main 6c81c4c5` untuk fixture. Hash deployment saat itu tidak diverifikasi. Ulangi reproduksi di main terbaru dan catat SHA. Bila sudah benar, tambahkan bukti regresi tanpa mengganti implementasi yang berfungsi.
3. Control Plane menyiapkan issue sesuai paket kerja di bawah. Sertakan tautan acuan, ID audit, kriteria lulus dan perintah uji pada setiap issue. Pastikan worker dan verifier mendapat salinan referensi yang sama di worktree atau artefak yang bisa diakses. Jangan mengandalkan path Windows, file lokal yang belum dilacak Git, atau ingatan percakapan.
4. Terapkan melalui komponen, token dan route produk yang sudah ada. Pertahankan API, otorisasi, sesi, penilaian, streaming, validasi dan alur data. Gunakan mode demo atau fixture untuk aksi yang mengubah data. Jangan memindahkan HTML statis, iframe simulasi, hash routing, audio sintetis atau kredensial mockup ke aplikasi.

**Urutan keputusan** — Perilaku produk dan keselamatan data tetap berlaku. Gunakan keputusan desain terbaru di bawah untuk tampilan, audit untuk masalah yang harus diselesaikan dan DESIGN.md untuk detail yang belum ditetapkan. Catat penyimpangan beserta alasannya. Sesuaikan DESIGN.md di PR implementasi bila aturan lamanya bertentangan. Tidak perlu merombak identitas.

## Acuan visual yang disetujui

| Area | Desktop | Mobile |
|---|---|---|
| Homepage | [Obsidian Ticket](desktop.html) | [Underline dan Compact Cards](mobile.html) |
| Jobs | [Daftar](desktop-pages.html#jobs) | [Daftar](mobile-pages.html#jobs) |
| Review suara | [Nina Park](desktop-pages.html#review/5/0) | [Nina Park](mobile-pages.html#review/5/0) |
| Graph run | [Replay](desktop-pages.html#run/5/0) | [Replay](mobile-pages.html#run/5/0) |
| Pelamar | [Formulir](desktop-pages.html#apply/0) | [Formulir](mobile-pages.html#apply/0) |

Semua acuan berada di folder yang sama dengan dokumen ini. Gunakan fragmen berikut pada `desktop-pages.html` atau `mobile-pages.html` untuk menguji kondisi lain. Angka menunjuk data contoh lokal.

| Kelompok | Fragmen mockup |
|---|---|
| Akses dan lowongan | `#login`, `#jobs`, `#new`, `#edit/0` |
| Daftar pelamar | `#job/0` untuk banyak status, `#job/5` untuk wawancara lisan |
| Review dan bukti | `#review/0/0` untuk Maya, `#review/5/0` untuk Nina, `#run/5/0` untuk graph |
| Alur pelamar | `#apply/0`, `#received/0`, `#intro/0`, `#chat/0`, `#timeout/0`, `#done/0` |

### Aturan bersama

- Pertahankan komposisi asimetris, Figtree, tekstur kertas halus, garis pemisah, bayangan lembut, penjepit pada lembar tertentu dan sorotan Lemon pada bukti. Gunakan Obsidian `#121217` untuk teks dan aksi primer, Paper `#ffffff`, Fog `#f7f7f8`, Lemon `#ffc233`, Royal Violet `#5423e7` untuk aksen. Tiket memakai lilac `#eedaff`, blush `#ffdff6` dan kuning `#ffe398`. Pastikan kontras status aktif, termasuk teks putih pada tiket Obsidian.
- Desktop memakai tiket berlekuk dan perforasi. Sign in mengikuti gerak tiket lain, naik sekitar 4 px dan berputar maksimal 1,8° selama sekitar 200 ms. Terapkan respons setara pada fokus keyboard dengan indikator fokus yang tidak terpotong. Ponsel mendapat umpan balik saat ditekan. Hormati reduced motion, pertahankan status dan fokus tanpa gerakan.
- Mobile homepage menempatkan logo dan Sign in bergaris bawah di baris pertama dengan target minimal 44 × 44 px. Di bawahnya ada tiga tiket Review, How it works, Code. Header aplikasi boleh memakai Menu sesuai galeri. Jangan memaksakan tiga tiket homepage pada semua halaman.
- Pertahankan dua aksi primer di homepage. Try the demo tetap pil hitam. Try the demo, Replay the check dan See the recruiter’s view hanya teks tanpa panah turun. Ratakan ikon dan label pada tombol lain. Aksi tambah pekerjaan bertuliskan Create, judul halaman boleh tetap New job.
- Satu aplikasi responsif. HTML desktop dan mobile adalah dua acuan. Lebar maksimum kanvas preview ponsel tidak menjadi batas produk. Uji juga lebar menengah, judul panjang, data kosong dan loading.

## Paket issue dan kriteria penerimaan

### SP-01 · Replay dan All events · P1 · audit 01, 02, 04

Mulai dari `ReplayStage.svelte`, `ReplayEvents.svelte` dan pengelolaan fokus `Dialog.svelte`. Pertahankan layout graph desktop. Periksa dampak komponen bersama pada homepage dan Graph run.

- [ ] Pada 320 × 568, buka Replay the check. Alasan mismatch terbaca penuh setelah lompat dan swipe, kontrol tidak menindih kartu. Sisakan ruang kontrol dan safe area atau taruh dalam alur normal. Ukuran target sentuh tetap nyaman.
- [ ] Contoh mulai di event 10 dari 15, langkah 07. Jelaskan mismatch sebelum Play retry. Bedakan nomor event dari nomor langkah. Tampilkan tiga langkah di ponsel, dukung swipe, tombol maju/mundur, keyboard, pause, restart dan replay selesai. Uji semua 15 event.
- [ ] All events membuka peta dari atas tanpa fokus otomatis menggulir ke log. Desktop memakai Steps dan History, mobile memakai sheet dengan peta 10 langkah, filter langkah dan riwayat lengkap. Tunjukkan arah 05 → 03 serta retry 07 → 06. Aktifkan hanya jalur yang sedang dilalui.
- [ ] Pilih 07, buka event koreksi, pastikan kartu dan status berubah dengan tepat. Buka kembali, tutup melalui Escape dan tombol tutup. Fokus kembali ke pemicu atau kontrol replay yang relevan. Jumlah dan loop di atas hanya berlaku untuk contoh homepage.

### SP-02 · Homepage, bukti dan akses demo · P1/P2/P3 · audit 03, 06, 10

Periksa `src/routes/+page.svelte`, `landing/ScoreSheet.svelte`, `landing/Excerpt.svelte` dan modal sign in.

- [ ] Tautan See quote berada di baris System design 4/5 dan memiliki nama aksesibel yang menyebut kriterianya. Total 3.9/5 tidak menyiratkan satu kutipan menjelaskan seluruh skor. Aktivasi memindahkan fokus ke kutipan, sorotan singkat tidak menghalangi teks, Back to System design mengembalikan fokus ke baris asal.
- [ ] Sign in membuka modal. Hanya demo publik menampilkan password contoh, Copy dan Use demo password. Pengisian memerlukan tindakan eksplisit, submit tetap terpisah. Uji tampil/sembunyi password, salah input, Escape, fokus kembali dan login biasa tanpa kredensial demo.
- [ ] Di tujuan Try the demo, pisahkan Review an interview dan Try an interview. Mobile menggunakan dua kartu penuh yang bisa diketuk, deskripsi lebar penuh dan aksi bergaris bawah di bawahnya. Satu target semantik per kartu. Pastikan Sign in membuka modal dan Start application menuju lamaran yang benar.
- [ ] Periksa pemenggalan “chat or voice” pada 390 px dan teks besar tanpa mengecilkan font global.

### SP-03 · Dashboard dan editor pekerjaan · P2 · audit 07, 09

- [ ] Judul lowongan jelas dapat dibuka. Filter All, Open dan Closed menampilkan hitungan dan status aktif. Daftar panjang status memakai warna lebih tenang. Uji Copy link, Edit, Create, filter, sort, kembali dari review, lowongan ditutup dan hasil kosong.
- [ ] Jika API menyediakan hitungan lengkap Ready to review, sediakan pintasan filter. Jangan menghitung dari halaman parsial. Bila data tidak tersedia, catat dependensi di issue dan pertahankan jalur ke daftar lengkap.
- [ ] New dan Edit memperlihatkan jumlah kriteria dan mode wawancara sebelum menyimpan. Fokus ke kesalahan pertama. Uji tambah/hapus kriteria, bobot, perubahan yang belum disimpan, batal dan simpan di fixture. Dock mobile tidak menutupi input terakhir.

### SP-04 · Review, audio dan Graph run · P2/P3 · audit 05, 08, 11

- [ ] Perbaiki terlebih dahulu kontradiksi fixture Lina antara label Spoken dan teks tentang paste di `src/lib/server/api/fixtures/index.ts`. Tambahkan kasus tujuh jawaban lisan. Jangan mengubah hasil penilaian produksi demi menyamai contoh Nina.
- [ ] Pisahkan chat pewawancara dan kandidat dengan label, posisi dan bubble kontras. Tampilkan CV yang tersedia, status, jumlah pertanyaan, durasi, biaya, skor tertimbang, rincian kriteria dan kutipan sesuai data. Uji Jump to answer dan Back to score, termasuk saat tab atau panel berubah.
- [ ] Mobile menggunakan Transcript, Scores, Insights. Answer authenticity dan Spoken English bersifat advisory. Jangan mengubah skor atau keputusan. Cek label data tidak tersedia, teks saja, audio dihapus dan campuran.
- [ ] Replay conversation di mockup memakai audio contoh. Di produk, gunakan Play recorded answers bila hanya rekaman pelamar tersedia. Sediakan jeda, urutan, progres dan penanda teks aktif. Uji satu dan beberapa rekaman, kegagalan muat dan pindah halaman. Hentikan audio ketika meninggalkan review.
- [ ] Di `routes/dashboard/(recruiter)/runs/[runId]/+page.svelte`, prioritaskan kembali ke review, nama jika tersedia dan status. ID, token, biaya dan waktu tetap dapat dibuka melalui Run details. Uji deep link tanpa nama dan jalur dari review. Terapkan hasil SP-01 pada run sungguhan.

### SP-05 · Lamaran dan wawancara · P2 · audit 09 dan alur pelamar

- [ ] Langkah Application → Interview link → Interview sesuai keadaan sesi. Pertahankan Show full description dan Go to application. Tempatkan peringatan demo di dekat pilihan CV contoh. Validasi tipe, ukuran, input wajib dan status gagal.
- [ ] Uji diterima, mulai, lanjutkan, timer, jawaban dikirim, waktu habis, pemulihan yang tersedia, selesai dan tautan tidak valid. Jangan menawarkan pemulihan yang backend tidak dukung. Pastikan timer dan Send answer dapat dijangkau saat keyboard virtual terbuka.
- [ ] Pertahankan izin mikrofon, alternatif teks bila izin ditolak, penjelasan jawaban final dan status streaming. Mockup chat teks tidak mewakili seluruh perilaku wawancara suara.

## Verifikasi independen dan serah balik

Jalankan SP-01 dan bagian bukti SP-02 terlebih dahulu. Kerjakan fixture SP-04 sebelum memverifikasi audio. Koordinasikan perubahan komponen bersama agar PR tidak saling menimpa. Tempatkan animasi setelah navigasi, kontras dan fokus lolos. Gunakan Impeccable untuk polish dan critique sesuai konteks proyek.

| Pemeriksaan | Bukti yang diminta dari worker dan verifier |
|---|---|
| Build | Periksa script pada branch target. Jalankan `pnpm check`, `pnpm lint`, `pnpm test`, `pnpm build` dan Playwright `pnpm test:e2e` dengan konfigurasi fixture proyek. Catat hasil dan hambatan. |
| Tampilan | Screenshot sebelum dan sesudah pada 1440 × 900, 390 × 844 dan 320 × 568. Gunakan screenshot viewport untuk kontrol sticky. Periksa juga 360, 430, lebar tablet, lanskap dan zoom teks 200%. |
| Interaksi | Rekaman singkat atau urutan screenshot replay, sheet, kutipan dan kembali, login demo, review suara serta alur lamaran. Uji sentuhan, keyboard, fokus terlihat, Escape, reduced motion dan axe. |
| Data | Gunakan fixture untuk lamaran, keputusan, penyimpanan pekerjaan dan audio. Jangan kirim data pribadi atau rahasia dalam bukti. Bedakan pemeriksaan simulasi, perangkat fisik dan production read-only. |
| Keputusan | Verifier dengan model berbeda dari implementer mengulangi langkah kritis pada SHA hasil PR. Laporkan per ID audit dengan status lulus, gagal, terblokir atau tidak berlaku, alasan dan tautan bukti. Kembalikan ke Codex untuk review visual dengan SHA, URL preview dan selisih terhadap galeri. |

**Batas bukti saat handoff** — Mockup lokal telah diuji di Chromium untuk alur utama, termasuk login demo, replay audio contoh, kutipan dan lamaran sampai selesai. Audit lama tidak membuktikan keadaan main terkini. Hitungan siap ditinjau, metadata run, ringkasan editor, data suara nyata, SSE, perilaku keyboard perangkat fisik dan mode non-demo harus diverifikasi di aplikasi. Jangan tutup temuan berdasarkan screenshot mockup saja.
