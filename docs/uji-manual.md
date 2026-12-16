# Uji manual Ketik Efek

Daftar periksa untuk menguji panel di Premiere Pro 2019 (13.1.x) Windows.
Isi kolom **Hasil** dengan ✓ atau ✗, dan tulis apa yang terlihat di **Catatan**.
Bila ✗, salin isi pesan status panel apa adanya.

## 0. Persiapan

| # | Langkah | Hasil | Catatan |
|---|---------|-------|---------|
| 0.1 | Unduh artifact `ketik-efek` dari run CI terakhir (tab Actions), ekstrak, klik dua kali `pasang.bat`. | | |
| 0.2 | Tutup lalu buka Premiere. Menu **Window → Extensions → Ketik Efek** ada dan panel tampil (tidak putih berkedip). | | |
| 0.3 | Buka proyek uji yang **sudah disimpan** (teks dan freeze butuh folder proyek). Sequence 1080×1920, 24 fps. | | |
| 0.4 | Di ⚙, tekan **Cek kemampuan**. Hasil tersimpan; kirim isinya. | | |
| 0.5 | Tambahkan Lumetri Color ke satu klip lewat Effects panel. Pilih klip itu, di ⚙ tekan **Lihat komponen**. Kirim isinya (nama properti Lumetri, urutan "Amount"). | | |
| 0.6 | Taruh klip gambar di V2, atur Opacity → Blend Mode ke **Overlay** secara manual. Pilih, tekan **Lihat komponen**. Catat angka Blend Mode. Ulangi dengan **Screen**. | | |
| 0.7 | Isi angka dari 0.6 ke ⚙ → "Indeks blend Overlay" / "Indeks blend Screen", lalu **Simpan**. | | |
| 0.8 | Di ⚙ pilih **File debu** dan **File grain** (video stok overlay). Simpan. | | |
| 0.9 | Pasang font Cormorant Garamond dan Inter. ⚙ tidak lagi menampilkan peringatan font. | | |

## 1. Efek

Untuk tiap baris: pilih klip (atau taruh playhead) seperti kolom **Siapkan**, ketik isi kolom **Ketik**, tekan Enter.
Lalu geser slider yang disebut, tekan Ctrl+Z sebanyak yang ditulis di status, dan coba kasus galat.

| # | Efek | Siapkan | Ketik | Harapan | Slider / tombol | Kasus galat | Hasil | Catatan |
|---|------|---------|-------|---------|-----------------|-------------|-------|---------|
| 1 | Warna Hangat-Redup | Pilih 1 klip video | `hangat` | Lumetri ditambah; gambar lebih hangat dan sedikit gelap | Intensitas 0 → netral, 100 → penuh | Tanpa klip dipilih → pesan "pilih klip" | | |
| 2 | Grain | Pilih 1 klip | `grain` | Noise muncul halus | Noise naik → bintik makin kasar; mode Overlay → klip grain di track atas | Mode Overlay tanpa File grain → pesan minta file | | |
| 3 | Overlay debu | Pilih 1 klip | `debu` | Klip debu di track kosong di atas, sepanjang klip, blend sesuai ⚙ | Opacity 60 | Tanpa File debu → pesan minta file | | |
| 4 | Bisukan audio | Pilih klip yang punya audio tertaut | `mute` | Level audio klip itu jadi sangat pelan/bisu | — | Klip tanpa audio → pesan jelas | | |
| 5 | Zoom pelan | Pilih 1 klip | `zoom in` | Scale naik pelan 100 → 104 sepanjang klip | Arah keluar → 104 → 100 | — | | |
| 6 | Zoom ke titik | Pilih 1 klip | `zoom ke` | Zoom menuju titik yang dipilih di grid | Titik kanan-atas → zoom ke kanan-atas tanpa tepi hitam | — | | |
| 7 | Ken Burns | Pilih gambar diam | `ken burns` | Zoom + geser pelan ke kanan | Arah atas, jarak 10 | — | | |
| 8 | Perlambat | Pilih 1 klip video | `slow motion` | Kecepatan 80 %, klip memanjang | Tombol 60/70 | Pilih gambar diam → dilewati dengan pesan | | |
| 9 | Guncangan | Playhead di tengah klip | `shake` | Guncangan singkat (6 frame), berakhir di tengah | Amplitudo 30 | Playhead di luar klip → pesan | | |
| 10 | Kilat putih | Playhead dekat potongan dua klip | `flash` | Transisi Dip to White 4 frame di potongan | — | Playhead jauh (>1 dtk) dari potongan → pesan | | |
| 11 | Dissolve | Playhead dekat potongan | `dissolve` | Cross Dissolve 12 frame | — | Sama seperti 10 | | |
| 12 | Fade ke hitam | Playhead dekat akhir klip terakhir | `fade` | Dip to Black 1 dtk | — | — | | |
| 13 | Blur bertahap | Pilih 1 klip | `blur` | Gaussian Blur naik 0 → 15 dalam 1 dtk terakhir | Akhir 40 | — | | |
| 14 | Kurangi saturasi | Pilih 1 klip | `pudar` | Warna pudar (Saturation 70) | Nilai 0 → hitam putih | — | | |
| 15 | Vignette | Pilih 1 klip | `vignette` | Tepi gelap | Nilai -4 → lebih gelap | — | | |
| 16 | Teks dramatis | Playhead di titik kutipan | `kutipan`, ketik kalimat, Enter | PNG teks di track kosong teratas, muncul pelan, sedikit membesar | — | Proyek belum disimpan → pesan simpan proyek | | |
| 17 | Kartu bab | Playhead di awal bab | `bab`, isi judul | Kartu dengan teks kecil + judul; debu di atasnya | — | Track kosong kurang → "(debu dilewati…)" | | |
| 18 | Freeze + nama | Playhead pada wajah tokoh | `freeze`, isi nama | Frame dibekukan 3 dtk + nama di kiri bawah | — | Playhead di luar klip → pesan | | |

## 2. Umum

| # | Langkah | Hasil | Catatan |
|---|---------|-------|---------|
| 2.1 | Ketik salah ketik (`slow motoin`, `vignete`) → efek benar tetap muncul paling atas. | | |
| 2.2 | Ctrl+Shift+Space memindahkan kursor ke kotak cari. | | |
| 2.3 | ⚙ → **Ekspor**, ubah satu nilai, **Impor** → nilai kembali. | | |
| 2.4 | Satu Ctrl+Z × N (sesuai status) mengembalikan klip ke keadaan awal. | | |
| 2.5 | Terapkan efek ke 3 klip sekaligus → status menyebut "3 klip". | | |

## 3. Yang perlu dikirim balik

- Isi hasil **Cek kemampuan** dan **Lihat komponen** (0.4–0.6).
- Baris yang ✗ beserta pesan status.
- Nilai Hangat-Redup yang menurut Anda paling mirip (⚙ → Lumetri), kalau bawaan belum pas.
