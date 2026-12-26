# Rubik Lab 3D

Simulator Rubik 3×3 berbasis web, menggunakan Canvas 2D untuk memproyeksikan model kubus tiga dimensi. Tidak membutuhkan framework, CDN, atau backend.

## Jalankan

Buka `index.html` atau gunakan Python:
```sh
python3 -m http.server 8000
```
Kemudian buka http://localhost:8000.

## Interaksi

- Geser keping (mouse atau sentuhan) untuk memutar baris/lapisan.
- Geser ruang kosong, atau pilih mode Putar tampilan, untuk melihat kubus dari sudut lain.
- Gunakan tombol notasi U, D, R, L, F, B; keyboard juga mendukung Shift untuk invers.
- Acak, undo, dan selesaikan kembali melalui invers riwayat.
- Panduan metode pemula dengan demonstrasi rumus.

Fitur Selesaikan membalik riwayat gerakan pada simulator, bukan solver untuk memasukkan konfigurasi kubus fisik.

## Tes

```sh
node test.cjs
```
