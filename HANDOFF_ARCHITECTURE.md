# DigO Studio — Architecture & Handoff Blueprint (v1.0)

> Dokumen audit arsitektur sebelum tahap pembuatan kode. Dirancang untuk **mobile-first cloud workflow** (HP + GitHub + Vercel/Cloudflare Pages) agar hemat penyimpanan, hemat kuota token vibecoding, dan tetap siap dipakai sebagai *asset factory* tunggal untuk **Game 3D Web** sekaligus **Animasi Shorts/Reels**.

## 1. Keputusan Terkunci (Planning Lock)

| Aspek | Keputusan | Catatan Teknis |
| :--- | :--- | :--- |
| **Tujuan Utama (`1.C`)** | Game 3D Web + Animasi Shorts/Reels | 1 rig & 1 JSON manifest melayani kedua pipeline |
| **Bentuk Render (`2.C`)** | Dual-mode: `3D`, `2D kertas`, `Keduanya` | Single source of truth: mode `2D kertas` di-capture/flatten dari rig 3D |
| **Generator (`3.A`)** | 100% Rule-Based Tag Matcher offline | 0 biaya API/token, deterministik, anti-collision |
| **Target Ekspor (`4.A, C, D`)** | `JSON manifest`, `GLB/GLTF`, `Skill Contract` | Tidak mengunci ke PNG sprite sheet di v1.0 |
| **Tech Stack (`5.A`)** | Vite + React + TypeScript + Three.js + Tailwind | Modular kecil per file, siap PWA/offline |
| **Workflow (`5`)** | Mobile (HP) + layanan cloud gratis | GitHub repo → Vercel/Cloudflare Pages preview; Codespaces bila perlu edit ringan |
| **Scope v1.0 (`6.B`)** | Penuh (10 slot, 12 ekspresi, 12 pose, 15 preset) | Ditambah 4 `Bahan 3D`, 3 `Outline 3D`, 6 `Warna panggung`, 6 sudut kamera |
| **Nama Brand (`7`)** | **DigO Studio** | Tema visual cozy, hangat, ramah (sedang dikunci ciri khas finalnya) |

---

## 2. Arsitektur 2-Lapis (Solusi Kritis agar `.glb` Tidak Rusak)

Kesalahan paling sering di Three.js adalah mencampur custom GLSL shader (`stiker` putih / toon kustom) langsung ke mesh yang mau diekspor dengan `GLTFExporter`. Hasilnya, file `.glb` kehilangan efek atau warnanya error.

**DigO Studio wajib memisahkan 2 lapis:**

1. **Lapis Inti (`GLTF-Safe Core`)**
   - Semua geometri memakai `MeshStandardMaterial` standar dengan parameter `roughness`, `metalness`, `color`, dan tekstur prosedural ringan (`CanvasTexture`).
   - Mapping **4 `Bahan 3D`** agar tetap GLTF-safe:
     - `Kain`: `roughness: 0.92`, `metalness: 0.0`, subtle weave micro-texture.
     - `Lempung`: `roughness: 0.80`, `metalness: 0.0`, sedikit tonal warmth.
     - `Vinil`: `roughness: 0.28`, `metalness: 0.05`, kesan mainan kolektor.
     - `Kartun`: `roughness: 1.0`, `metalness: 0.0`, flat palette + stepped lighting fallback.
2. **Lapis Panggung (`Studio-Only FX`)**
   - Mode `Outline 3D`: `Stiker` (white die-cut halo), `Per bagian` (dark/colored inverted-hull thin edge), atau `Tanpa`.
   - Bayangan kontak (*contact shadow* oval di lantai) + warna latar panggung (`Kuning`, `Langit`, `Daun`, `Jambu`, `Pasir`, `Malam`).
   - **Rule**: Saat ekspor `.glb`, hanya **Lapis Inti** + `AnimationClip` yang masuk ke file. Lapis Panggung otomatis dilepas sementara saat serialisasi.

---

## 3. Single-Source Rig & Dual-Mode (`3D` ↔ `2D kertas`)

Tidak ada dua set aset terpisah. Semua 10 slot pakaian memakai **Hierarchical Pivot Rig**:

```text
Root (THREE.Group)
├── PelvisPivot
│   ├── TorsoPivot      ──► socket_baju, socket_luaran, socket_leher, socket_tas
│   │   ├── HeadPivot   ──► socket_wajah (alis/mata 2D decal), socket_topi, socket_kacamata, socket_masker
│   │   ├── ArmLPivot   ──► socket_hand_l (optional prop)
│   │   └── ArmRPivot   ──► socket_hand_r (socket_benda utama)
│   ├── LegLPivot       ──► socket_bawahan_l, socket_sepatu_l
│   └── LegRPivot       ──► socket_bawahan_r, socket_sepatu_r
```

- **Mode `3D`**: render rig langsung dengan orbit/preset kamera (`Depan`, `Serong`, `Samping`, `Belakang`, `Atas`, `Wajah`).
- **Mode `2D kertas`**: rig yang sama dirender lewat **OrthographicCamera** ke `WebGLRenderTarget` → ditempel ke plane *billboard* (yaw-only saat di scene 3D supaya tidak miring aneh) dengan border kertas putih. Setiap kali warna/baju/pose berubah, snapshot diperbarui otomatis (throttled agar hemat baterai HP).
- **Mode `Keduanya`**: tampilkan panel `2D kertas` di kiri dan `3D` live di kanan pada satu panggung untuk inspeksi konsistensi.

---

## 4. Engine `Buat dari kata` (3-Layer Anti-Collision Solver)

Supaya tidak terjadi bug seperti `tentara` → *hussar + loreng TNI + 2 senapan + sneakers*, solver berjalan deterministik 3 tahap:

1. **Normalizer & Sinonim (`synonyms.ts`)**
   - Lowercase, strip tanda baca, pecah token, lalu petakan ke kata kanonik (contoh: `prajurit`, `tni`, `militer`, `abdi negara` → `tentara`; `pocong`, `hantu lompat`, `poci` → `poci`; `menteri`, `bupati`, `walikota`, `pejabat` → `pejabat`).
2. **Archetype First + Skor Prioritas**
   - Pilih **1 archetype dasar** dengan skor kecocokan tertinggi untuk mengunci fondasi pakaian (atasan, bawahan, sepatu, topi).
   - Token tambahan (contoh: `"kacamata hitam"`, `"marah"`, `"pegang hp"`) baru diterapkan di atas archetype sebagai *modifier* dengan prioritas lebih tinggi.
3. **Rule Eksklusi & Slot Lock (`excludesTags`)**
   - Setiap item mendeklarasikan `slot`, `tags[]`, `priority`, dan `excludesTags[]`.
   - Contoh aturan:
     - `senapan_serbu` **excludes** `senapan_laras_panjang` di slot `benda`.
     - `kostum_poci` **locks** `bawahan` & `sepatu` agar tidak tertimpa celana/sneakers.
     - `peci_hitam` **excludes** `helm_damkar` & `topi_petualang`.
   - Solver menghasilkan **`DigOSolverTrace`** (daftar item yang dipasang + alasan item yang dilewati) agar mudah diaudit di tab `Periksa`.

---

## 5. Daftar 15 Preset Karakter Awal (`DigO Studio` v1.0)

| # | Preset ID | Nama | Archetype / Kategori | Slot Khas Utama |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `warga_kampung` | Warga Kampung | Everyday | Kaos polos, sarung/celana santai, sandal jepit |
| 2 | `pelajar_sd` | Pelajar SD | Sekolah | Kemeja putih, celana/rok merah, topi merah, tas punggung, buku |
| 3 | `pelajar_smp` | Pelajar SMP | Sekolah | Kemeja putih, celana/rok biru navy, dasi, tas sekolah |
| 4 | `santri` | Santri / Peci | Religi & Everyday | Baju koko/lengan panjang, sarung kotak, peci hitam |
| 5 | `ojol` | Driver Ojol | Profesi | Jaket hijau reflektif, helm, masker, tas/HP |
| 6 | `damkar` | Petugas Damkar | Profesi | Helm kuning/merah, seragam pelindung garis reflektif, selang/HT |
| 7 | `tni` | Prajurit TNI | Profesi | Baret/topi loreng, seragam/rompi tempur, boot, hormat militer |
| 8 | `polisi` | Polisi | Profesi | Topi pet/polisi, kemeja dinas, sabuk, peluit/HT |
| 9 | `penjual_bakso` | Penjual Bakso | Profesi & Komedi | Kaos + celemek, topi santai/handuk leher, mangkuk/sendok |
| 10 | `kakek_nenek` | Kakek / Tetangga Senior | Keluarga | Kemeja/batik hangat, kacamata baca, peci/sanggul, tongkat |
| 11 | `streamer` | Streamer / Gamer | Modern | Hoodie, headphone/kacamata, mic/controller |
| 12 | `pak_rt` | Pak RT / Ronda | Everyday & Horor | Kemeja batik/jaket ronda, peci, senter/kentongan |
| 13 | `pejabat` | **Pejabat** *(baru)* | Publik & Satir | Jas rapi/beskap dinas, dasi/pin dada, kacamata, map/tas kulit, pose pidato |
| 14 | `petualang` | **Petualang** *(baru)* | Game & Fantasi | Rompi lapangan/jaket outdoor, topi rimba/explorer, ransel besar, boot, kompas/tongkat |
| 15 | `poci` | **Poci** *(baru)* | Horor Cozy / Lokal | Kain kafan stylized lembut (ikat kepala + kaki terkunci), ekspresi kaget/mengantuk/senang, pose `hop_poci` |

> **Catatan desain `Poci`**: tetap mempertahankan proporsi chibi cozy + mata lengkung khas DigO Studio sehingga aman untuk konten komedi maupun horor ringan (*cozy spooky*).

---

## 6. Opsi Ciri Khas Visual `DigO Studio` (Agar Beda dari `jadibelajar.io`)

Supaya tetap *cozy* tapi punya tanda tangan visual sendiri (dipilih sebelum coding UI):
1. **Proporsi & Siluet "DigO Squircle"**: kepala bukan bulat sempurna, melainkan *soft squircle* (sedikit kotak membulat lembut) + pipi merona tipis opsional.
2. **Signature Mata "Spark/Bean"**: bukan cuma garis lengkung `^^` polos, tapi ada 2–3 varian dasar (garis lengkung cozy, *bean eyes* kecil glossy, atau *half-lid* ekspresif) yang tetap 100% ringan.
3. **Palet Brand UI "Cozy Apricot & Sage"**: alih-alih kuning mencolok `jadibelajar.io`, DigO Studio memakai krem hangat (`#FAF6EE`) + aksen *soft terracotta/apricot* (`#E87A4A`) + *deep cocoa* (`#2D2520`) untuk tombol utama + *sage* untuk badge status OK.
4. **Badge Sudut & Watermark Preset**: ikon kecil huruf `D` berbentuk kapsul stiker lembut di pojok *card* export & manifest metadata.

---

## 7. Mobile-First UX & Budget Performa HP

### Layout Adaptif
- **HP Portrait (`< 768px`)**:
  - Atas (~42% tinggi layar): `StageCanvas` (sentuh putar kamera, cubit zoom, pill kecil `Depan` / `Serong` / `Wajah` / `Tampilan`).
  - Tengah: bar 6 tab (`Tokoh`, `Baju`, `Gerak`, `Wajah`, `Berkas`, `Periksa`) dengan ikon jelas + label ringkas.
  - Bawah (~50% tinggi layar, panel geser): kontrol sentuh minimal `44×44px`, grid 3 kolom, palet warna besar.
- **Tablet / Desktop (`>= 768px`)**:
  - 3 kolom ala studio: `StageCanvas` | `Rail Tab` vertikal | `InspectorPanel`.

### Budget WebGL Default (`Mutu gambar: Otomatis`)
- `devicePixelRatio`: cap maks **`1.5`** di mobile (`2.0` di desktop).
- `Hemat`: matikan antialias berat, shadow blob statis, `dpr: 1.0`.
- `Otomatis`: antialias aktif, contact shadow halus, `dpr <= 1.5`.
- `Tinggi`: `dpr <= 2.0`, shadow map 1024px (disarankan desktop/tablet).
- Target ukuran build awal JS tanpa library besar berlebihan: modular & tree-shaken (`three/examples/jsm/exporters/GLTFExporter.js` di-*dynamic import* hanya saat tombol export `.glb` diklik!).

---

## 8. Struktur Repo Modular (Siap GitHub + Cloudflare Pages / Vercel)

```text
digo-studio/
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
├── tailwind.config.ts
├── HANDOFF_ARCHITECTURE.md
└── src/
    ├── types/
    │   ├── character.ts          # Schema karakter aktif, 10 slot, warna
    │   ├── catalog.ts            # Schema item katalog, socket, excludesTags
    │   └── skillContract.ts      # Kontrak tag & timeline animasi AI (v1.0.0)
    ├── data/
    │   ├── items/                # 1 file per kategori (baju, luaran, topi, dll.)
    │   ├── presets.ts            # 15 preset termasuk Pejabat, Petualang, Poci
    │   ├── expressions.ts        # 12 ekspresi minimalis
    │   ├── poses.ts              # 12 pose & loop animation clip
    │   └── synonyms.ts           # Kamus kata kunci Bahasa Indonesia
    ├── engine/
    │   ├── rigBuilder.ts         # Pivot rig & 10 attachment socket
    │   ├── materials.ts          # Kain / Lempung / Vinil / Kartun (GLTF-safe)
    │   ├── outlinePass.ts        # Stiker / Per bagian / Tanpa (Studio-only)
    │   ├── paper2d.ts            # RenderTarget capture → mode 2D kertas
    │   ├── solver.ts             # 3-layer rule-based "Buat dari kata"
    │   └── validator.ts          # QA checks untuk tab "Periksa"
    ├── exporters/
    │   ├── jsonExporter.ts       # Download/copy JSON manifest
    │   ├── glbExporter.ts        # Dynamic-import GLTFExporter + AnimationClip
    │   └── skillExporter.ts      # Export DigOSkillSceneContract (.json/.md)
    ├── components/
    │   ├── StageCanvas.tsx       # Three.js viewport + 6 preset kamera
    │   ├── DisplayPopover.tsx    # Bentuk, Warna panggung, Bahan, Outline, Mutu
    │   ├── InspectorPanel.tsx    # 6 tab kontrol
    │   └── MobileSheet.tsx       # Drawer bottom-sheet untuk layar HP
    └── App.tsx
```

---

## 9. Checklist QA Tab `Periksa` & Risiko

Tab `Periksa` di dalam `DigO Studio` wajib memvalidasi:
- **Slot Conflict**: 2 item aktif memiliki `excludesTags` yang saling bertabrakan.
- **Locked Slot Violation**: item lain masuk ke slot yang sedang dikunci (mis. `poci` terkunci di `bawahan`/`sepatu`).
- **Missing Socket / Fallback**: item menunjuk socket yang tidak ada di rig.
- **GLB Readiness**: peringatan jika ada material/tekstur yang tidak didukung `GLTFExporter`.
- **Skill Contract Sync**: memverifikasi seluruh `presetId`, `pose`, dan `expression` yang dipanggil di kontrak adegan benar-benar terdaftar.

---

## 10. Roadmap Pembuatan Bertahap (Hemat Kuota Token)

1. **Fase 1 — Core Skeleton + Viewer HP**: setup Vite/React/TS/Tailwind, `rigBuilder.ts`, `materials.ts`, `StageCanvas.tsx`, `DisplayPopover.tsx`, dan 1 preset jalan (`warga_kampung`) + `npm run build` hijau.
2. **Fase 2 — Katalog Penuh v1.0**: 10 slot item modular, 12 ekspresi, 12 pose, 15 preset (termasuk `pejabat`, `petualang`, `poci`), dan `outlinePass.ts` + `paper2d.ts`.
3. **Fase 3 — Otak Pintar**: `solver.ts` (`Buat dari kata` 3-layer) + `validator.ts` (tab `Periksa`) + `Undo/Redo` & `LocalStorage` simpan karakter.
4. **Fase 4 — Export Pipeline**: `jsonExporter.ts`, `glbExporter.ts` (dengan *dynamic import*), dan `skillExporter.ts` (menghasilkan kontrak sesuai `skillContract.ts`).
5. **Cloud Workflow HP**: push repo ke GitHub → sambungkan ke Vercel atau Cloudflare Pages (gratis, auto-deploy) → uji langsung di browser HP & laptop.
