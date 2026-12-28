Method: dual-agent (A: design_review_live · B: detector_live)

# Talent Scout · Audit Swiss Paper

27 Desember 2026 · Chromium · origin/main 6c81c4c5 · 1440×900, 390×844, 320×568

**Keputusan yang disarankan** — Pertahankan Swiss Paper. Dahulukan keterbacaan dan navigasi replay, lalu kejelasan jalur dari skor ke bukti. Tunda penambahan gerak dekoratif sampai tiga perbaikan pertama lolos uji. Audit ini tidak mengubah implementasi.

## Apa yang sudah berhasil

Komposisi asimetris, Figtree, penjepit kertas, garis kuning dan skor 4/5 membuat hubungan jawaban dengan penilaian cepat terbaca. Layar pembuka di production sangat dekat dengan mockup. Perubahan paling terasa setelah pengunjung mulai berinteraksi.

Di detail kandidat, gelembung gelap memisahkan jawaban dari pertanyaan. Pada 390 dan 320 px, Scores → Jump to answer 1 memindahkan fokus ke jawaban yang disorot dan menyediakan Back to score. Pertahankan pola ini sebagai acuan untuk beranda.

## P1 · Perbaiki sebelum menambah animasi

**01 · Kontrol replay menutupi alasan koreksi.** Production, 320×568. Dari beranda tekan Replay the check. Teks penjelasan berada sekitar y=475–522, sedangkan tombol Play mulai di y=507 dan latar kontrol mulai lebih tinggi lagi. Baris yang menjelaskan percobaan ulang terpotong saat mendarat. Pengguna masih bisa menggulir. Pada 390×844 penjelasan terbaca.

Kurangi ruang vertikal di atas kartu pada layar pendek, sisakan ruang sesuai tinggi kontrol dan safe area. Jika tetap tidak muat, tempatkan kontrol dalam aliran halaman. Pertahankan ukuran target sentuh. Lulus bila alasan lengkap terbaca setelah lompat dan swipe tanpa tertimpa tombol. Uji juga zoom teks dan orientasi lanskap. Periksa src/lib/components/ReplayStage.svelte sekitar baris 288 dan 354.

**02 · All events menyembunyikan gambaran keseluruhan saat dibuka.** Production, event 10/15. Dialog membuka riwayat di posisi gulir 1060 px pada 390 dan 1305 px pada 320. Peta sepuluh langkah ada di atasnya. Pengguna yang mencari konteks justru melihat potongan log. Saat digulir ke atas, peta berbentuk tabel dua kolom tanpa jalur penghubung. Fokus otomatis pada event aktif menjelaskan perilaku ini.

Tampilkan peta ringkas pada pembukaan pertama di ponsel. Hubungkan langkah searah dan bedakan loop 07 → 06. Tambahkan tombol Current event untuk menuju baris aktif, atau gunakan tab Steps dan History dengan posisi terpisah. Pertahankan penanda aktif, navigasi keyboard, Escape dan fokus kembali. Lulus bila langkah aktif dan akses ke riwayat terlihat tanpa menggulir balik. Periksa ReplayEvents.svelte, atribut data-autofocus dan Dialog.svelte baris 27–29.

**03 · View the evidence menjanjikan bukti untuk seluruh skor.** Production, ketiga ukuran. Di bawah total tertimbang 3.9/5, tautan menuju #excerpt yang hanya menunjukkan contoh System design 4/5. Pada ponsel, angka dan konteks awal hilang setelah lompatan. Seseorang bisa mengira satu jawaban menjelaskan seluruh penilaian.

Ubah label menjadi “See the System design quote” dan tempatkan di dekat kriteria tersebut. Beri jalan kembali ke baris asal dan samakan gaya tautan Replay the check serta See the recruiter’s view dengan garis bawah tipis. Pertahankan wording tanpa panah turun. Lulus bila asal skor dan jalan kembali jelas dengan sentuhan maupun keyboard. Periksa landing/ScoreSheet.svelte baris 45–48, landing/Excerpt.svelte dan routes/+page.svelte baris 216.

## P2 · Perjelas keputusan pengguna

**04 · Replay dimulai dengan kegagalan tanpa orientasi.** Event 10/15 menampilkan 06 → 07 → 06, Mismatch, Retry 2 of 3 dan Play bersamaan. Ini contoh kontrol kualitas yang baik, tetapi pembaca baru perlu tahu mengapa skor kembali diperiksa. Tambahkan “The quote didn’t match. Watch the retry.” dan “Play retry” di keadaan awal. Bedakan nomor langkah dari urutan event. Pertahankan swipe, panah, Restart dan akses langsung ke seluruh event. Lulus bila pengguna bisa menjelaskan penyebab retry sebelum menekan Play.

**05 · Konteks kandidat hilang di Graph run.** Pada build lokal yang dibuka dari Graph run di review, ada breadcrumb Application review. Di 320 px judul, ID, token, biaya, waktu dan mode mengambil hampir seluruh layar sebelum kartu langkah terlihat. Di desktop bagian bawah graph juga keluar dari viewport awal. Mockup mengutamakan nama dan tombol kembali. Ringkas bagian atas menjadi tautan kembali, konteks pelamar jika tersedia dan status. Pindahkan metadata teknis ke Run details yang dapat dibuka. Jangan menebak nama bila data tidak tersedia. Uji tautan langsung dan navigasi dari review secara terpisah. Periksa routes/dashboard/(recruiter)/runs/[runId]/+page.svelte baris 191–250.

**06 · Demo meminta pengunjung menyalin kata sandi ke kolom di bawahnya.** Di modal publik production, “team password” menimbulkan kesan perlu akun tim. Gunakan “Use demo password” untuk mengisi secara eksplisit, pertahankan Sign in sebagai keputusan pengguna dan Copy sebagai opsi. Batasi pada mode demo publik. Pertahankan pengelolaan fokus dan akses login biasa. Untuk Try the demo, pertahankan kedua tombol primer. Di tujuan #demo bedakan “Review an interview” dan “Try an interview” agar peran terbaca.

**07 · Daftar Jobs belum mengarahkan ke pekerjaan yang menunggu.** Dalam fixture delapan pelamar, empat siap dinilai. Jumlah siap dinilai terlihat setelah masuk ke detail lowongan. Pada desktop Edit dan Copy link lebih mudah dikenali sebagai tindakan dibanding judul pekerjaan. Buat judul jelas sebagai tautan. Jika hitungan tersedia, jadikan Ready to review pintasan filter. Pertahankan akses ke All dan urutan yang dipilih. Jangan menghitung dari halaman data parsial.

**08 · Playback belum setara dengan rancangan percakapan.** Referensi Nina menawarkan Replay conversation. Build fixture Lina menyediakan Play per jawaban. Satu audio tersedia dan satu jawaban diketik. Bedakan ketersediaan data dari masalah tampilan. Untuk beberapa audio yang tersedia, tawarkan “Play recorded answers” dengan urutan pertanyaan, jeda dan penanda bagian teks. Uji satu, beberapa, dihapus dan campuran. Jangan menambahkan suara sintetis pada wawancara asli.

**09 · Formulir panjang memerlukan orientasi.** Di 390 px, halaman New job mencapai 2712 px, Edit 2572 px. Kriteria, deskripsi dan pengaturan suara berbagi satu alur panjang. Pertahankan fokus otomatis pada error pertama. Tambahkan ringkasan jumlah kriteria dan mode wawancara sebelum menyimpan. Pada aplikasi publik, pertahankan Show full description dan Go to application. Gabungkan pemberitahuan demo dengan pilihan CV contoh agar risiko memakai CV pribadi tetap jelas.

## P3 · Detail visual dan simulasi

**10 · Ritme tipografi.** Pada 390 px kata “voice.” berdiri sendiri di bagian Applicant pada beranda. Gunakan text-wrap: pretty atau jaga “chat or voice” bersama. Jangan memperkecil seluruh font. Periksa routes/+page.svelte sekitar baris 263.

**11 · Data uji memberikan sinyal yang bertentangan.** Di fixture Lina, jawaban 1 berlabel Spoken dan Insights menyebut jawaban 1 ditempel. Periksa src/lib/server/api/fixtures/index.ts baris 291 dan 398–402. Perbaiki contoh sebelum demo internal dan tambahkan fixture tujuh jawaban lisan. Temuan ini berlaku untuk fixture, belum terbukti pada data produksi. Pertahankan label bahwa advis tidak mengubah nilai.

## Alur pelamar

Peringatan mikrofon dan alternatif teks terlihat di aplikasi publik. Di simulasi, izin mikrofon yang gagal tetap membuka input teks. Instruksi menyatakan jawaban tidak bisa diedit setelah dikirim. Di layar pendek, pantau visibilitas timer dan Send answer saat papan ketik terbuka. Keadaan tautan salah, waktu habis, konfirmasi penerimaan dan wawancara selesai memiliki judul berbeda. Tambahkan tindakan pemulihan pada tautan salah jika tersedia kanal kontak yang valid. Jangan membuat tautan kontak fiktif.

## Elianiva · Gerak yang mendukung Swiss Paper

Di https://elianiva.com/ saya mengukur tiket Posts. Saat pointer masuk atau tautan mendapat fokus keyboard, elemen terangkat 6,375 px dan berputar 2° dalam 200 ms. Ketika preferensi pengurangan gerak aktif, properti transisi yang terukur tetap 0,2 s. Ambil gagasan respons fisik pada kertas dan sesuaikan intensitasnya.

**Pertama · Penanda bukti.** Setelah Jump to answer, gerakkan satu sapuan Lemon Zest selama 160–200 ms dari kiri ke kanan pada kutipan tujuan. Teks tetap terbaca sejak awal. Fokus dan Back to score tetap terlihat. Hindari animasi berulang pada semua highlight.

**Kedua · Kertas interaktif.** Uji pengangkatan 2–3 px dan rotasi maksimum 0,5° selama 150–180 ms hanya untuk potongan kertas yang benar-benar dapat dipilih. Terapkan juga pada focus-visible. Di layar sentuh gunakan perubahan bayangan saat ditekan. Jangan mengangkat kartu informasi statis, kolom input atau tombol keputusan.

**Ketiga · Jalur retry.** Saat replay bergerak 07 → 06, nyalakan hanya ruas yang dilalui dan perbarui label retry secara bersamaan. Pertahankan posisi node dan gunakan perubahan warna instan saat prefers-reduced-motion aktif. Jangan menyalin palet merah muda, dekorasi tiket, gerakan terus-menerus atau efek yang bersaing dengan skor. Ketiga durasi dan perilaku ini adalah usulan untuk diuji.

## Impeccable Critique · 28/40

Kekuatan produk ada pada kemampuan memeriksa alasan sebuah nilai. Pengunjung pertama melihat kutipan dan skor yang jelas, lalu harus mengurai nomor event dan langkah saat memeriksa kesalahan. Perekrut berpengalaman mendapat manfaat dari panel bukti dan filter. Pengguna ponsel dengan waktu terbatas paling terdampak oleh peta yang tersembunyi dan kontrol yang menutup kartu.

Nielsen, skala 0–4. Status 3 · bahasa dunia nyata 3 · kendali 3 · konsistensi 2 · pencegahan kesalahan 3 · pengenalan tanpa mengingat 2 · efisiensi 3 · kesederhanaan 3 · pemulihan 3 · bantuan 3. Beban utama ada pada sepuluh langkah, lima kontrol dan lima belas indikator yang hadir bersama. Tampilkan satu penjelasan utama untuk setiap perubahan.

## Impeccable Audit · 15/20

**Aksesibilitas 3/4.** axe-core 4.11.1 tidak melaporkan pelanggaran dalam 43 pemeriksaan dengan tag wcag2a, wcag2aa, wcag21aa, wcag22aa. Ini bukan sertifikasi WCAG. Escape mengembalikan fokus ke Sign in dan lompatan bukti memfokuskan jawaban. Perlu uji pembaca layar dan papan ketik perangkat fisik.

**Performa 3/4.** Pada satu pengambilan per ukuran di Chromium tanpa throttling, loadEventEnd beranda berkisar 451–487 ms. Transfer sumber daya yang tercatat sekitar 130–143 kB di luar dokumen. Angka laboratorium ini tidak mengukur Core Web Vitals lapangan.

**Tema 4/4.** Palet, bentuk, bobot huruf dan tekstur memberi kesinambungan yang kuat antara acuan dan implementasi di layar yang diperiksa. Pertahankan Obsidian untuk kontrol utama, ungu untuk aksen dan kuning untuk bukti atau keadaan aktif.

**Responsif 3/4.** Tidak ditemukan gulir horizontal halaman pada ukuran yang diuji. Masalah yang jelas berada pada tinggi efektif area baca. Simulasi Chromium tidak mencakup bilah Safari, keyboard virtual atau seluruh safe area perangkat fisik.

**Integritas implementasi 2/4.** Hero sangat dekat dengan acuan. Panel All events, konteks graph dan cakupan playback masih membutuhkan keputusan. Simpulan audit teknis berada di kategori baik, dengan tiga prioritas pengalaman pengguna. Tidak ada P0 yang terkonfirmasi. Skor adalah penilaian peninjau, bukan keluaran otomatis axe.

## Cakupan dan batas bukti

Production — https://talentscout.wijayasakti.workers.dev/ untuk beranda, replay contoh, Sign in dan formulir demo. Login demo berhasil. Daftar lowongan, detail lowongan dan halaman pembuatan dibuka hanya untuk pemeriksaan struktur dan lebar, tanpa menyimpan data pelamar production. Tidak ada lamaran, lowongan atau keputusan yang dikirim ke production.

Simulasi — arsip Git origin/main 6c81c4c5 dengan USE_MOCK=true. Screenshot dashboard, edit, detail kandidat, graph perekrut, sesi, validasi, pengiriman formulir, izin mikrofon dan keadaan akhir berasal dari fixture. Timeout memakai simulasi event dari tests/e2e/interview.mjs. Audio contoh sangat pendek. Rekaman penuh, SSE sungguhan, penghapusan audio dan status antarperangkat belum diverifikasi. Kesesuaian hash deployment dengan commit tidak diasumsikan.

Pembanding — docs/design-refs/swiss-paper dan DESIGN.md di commit audit. Jumlah event, nilai, nama dan isi berbeda sesuai fixture. Referensi desktop dan mobile berdiri sendiri. Tangkapan panjang bisa menggambarkan posisi sticky yang berbeda. Gunakan bukti viewport untuk menilai tumpang tindih.

Detektor Impeccable memeriksa sumber dan browser. Tidak ada pola yang ditandai di sumber. Detektor browser menemukan satu kata menyendiri pada 390 px. Skrip browser dimuat langsung di tab pengujian setelah pembatasan loopback. Pemeriksaan desain dan detektor dilakukan terpisah.

## Serah terima Claude Control Plane

Urutan usulan — 01 dan 02 dalam perubahan replay, 03 dan 04 untuk narasi bukti, 05 sampai 09 untuk pengalaman per peran, lalu detail visual. Perbaiki fixture 11 sebelum menilai alur lisan. Prioritaskan bukti dan kontrol yang tidak tertutup di atas animasi.

Uji ulang di tiga ukuran yang sama. Buka Replay the check → All events → pilih langkah 07 → swipe → tutup. Pastikan overview mudah dicapai dan pemilihan event mengembalikan pengguna ke kartu yang tepat. Uji dengan keyboard dan pengurangan gerak. Dari skor, buka bukti dan kembali ke baris asal. Lampirkan tangkapan sebelum dan sesudah per PR. Gunakan fixture untuk semua perubahan data. Codex meninjau hasil visual, Claude mengelola implementasi.
