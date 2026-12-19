# BucketSpace — Next.js untuk Vercel

## Cara menggunakan
1. Ekstrak ZIP ini.
2. Salin folder `app` ke dalam folder project Next.js kamu (`bucket-storage`), lalu pilih **Replace** jika diminta.
3. Pastikan `package.json` project tetap menggunakan script Next.js bawaan create-next-app.
4. Jalankan `npm run dev` untuk mencoba aplikasi.
5. Push project ke GitHub, lalu import repository tersebut di Vercel.

## Fitur
- Lima bucket sesuai ketentuan UAS.
- Struktur folder awal pada setiap bucket.
- Membuat folder dan bucket tambahan.
- Upload melalui tombol atau drag-and-drop.
- Format PDF, DOCX, XLSX, JPG.
- Pencarian nama file/folder.
- Unduh dan hapus file.
- Hapus bucket beserta file di dalamnya.

## Catatan penyimpanan
Aplikasi ini menyimpan file di IndexedDB browser. Data hanya tersedia pada browser/perangkat yang mengunggahnya dan dapat hilang jika data situs/browser dihapus. Vercel hanya meng-host aplikasi; versi ini bukan object storage cloud bersama. Jangan gunakan untuk dokumen pribadi atau data sensitif.
