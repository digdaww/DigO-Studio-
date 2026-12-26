# DigO Studio — Fase 1 (Mobile Cloud Ready)

Cozy Character Factory modular untuk **Game 3D Web** & **Animasi Shorts/Reels**, dibuat dengan **Vite + React + TypeScript + Three.js + Tailwind**.

## Fitur Fase 1
- Siluet kepala **soft squircle** khas DigO + palet **Cozy Apricot**
- **4 preset hidup**: `Warga Kampung`, `Pejabat`, `Petualang`, dan `Poci`
- **Dual-Mode**: `3D`, `2D kertas` (auto-snapshot ortografis dari rig yang sama), dan `Keduanya`
- **4 Bahan 3D GLTF-safe** (`Kain`, `Lempung`, `Vinil`, `Kartun`) + **3 Outline** (`Stiker`, `Bagian`, `Tanpa`) + **6 Warna panggung**
- **12 ekspresi × 3 gaya mata** (`Arc ^^`, `Bean`, `Half-Lid`) + **12 pose prosedural** (termasuk `Lompat Poci`)
- Ekspor **JSON Manifest** & **`.GLB`** (via *dynamic import* `GLTFExporter`, outline Studio-Only otomatis dibersihkan)

## Cara Pasang & Deploy Gratis dari HP (5 Langkah)
1. **Ekstrak** file `digo-studio-fase1.zip` pakai aplikasi **ZArchiver**.
2. Buka **Chrome** → `github.com` (aktif mode Situs Desktop bila perlu) → buat repo kosong baru bernama **`digo-studio`**.
3. Upload seluruh isi folder `digo-studio` (tanpa `node_modules`) ke repo GitHub tersebut.
4. Buka **`vercel.com`** atau **`pages.cloudflare.com`** → login pakai akun GitHub → pilih repo `digo-studio` → klik **Deploy**.
5. Tunggu ~1 menit → buka URL live di HP & tes! Untuk revisi berikutnya, cukup edit/timpa 1–2 file yang berubah lewat **Acode** atau web GitHub.
