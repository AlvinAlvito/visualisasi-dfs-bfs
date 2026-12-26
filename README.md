# Visualisasi BFS & DFS pada OpenStreetMap

Sistem web untuk memvisualisasikan dan membandingkan efisiensi **Breadth First Search (BFS)** dan
**Depth First Search (DFS)** dalam pencarian rute pada graf jalan OpenStreetMap
(Kec. Medan Baru, Kota Medan — 171 simpul, 223 sisi), dilengkapi backend **Express + MySQL**
untuk menyimpan hasil pengujian.

> Dikembangkan dari program skripsi Paris Alvito ([AlvinAlvito/Pathfinding](https://github.com/AlvinAlvito/Pathfinding)),
> yang berbasis proyek open-source *honzaap/Pathfinding* (lisensi MIT). Algoritma A*/Greedy/Dijkstra
> diganti dengan BFS & DFS, antarmuka dirancang ulang, dan ditambah backend + database.

## Cara menjalankan
1. Start **MySQL** di Laragon. File `.env` dibuat otomatis dari `.env.example` oleh `jalankan.bat`;
   isi `DB_PASSWORD` sesuai MySQL Anda (Laragon bawaan: kosong).
2. Klik dua kali **`jalankan.bat`**, atau di terminal:
   ```
   npm install      # sekali saja
   npm run dev      # backend (port 3001) + frontend (port 5173) sekaligus
   ```
3. Browser terbuka di **http://localhost:5173**. Database `skripsi_bfs_dfs` dan tabelnya dibuat otomatis.

## Fitur
| Fitur | Keterangan |
|---|---|
| Dataset penelitian | Graf identik dengan BAB IV (V105 → V58), sumber Alvito & Ikhsan (2025) |
| Peta bebas (OSM) | Klik di mana saja → jalan diambil langsung dari Overpass API, radius 0,3–2,5 km |
| Mode Bandingkan | BFS dan DFS tampil berdampingan (atas–bawah) dengan langkah yang sinkron |
| Animasi langkah | Putar / jeda / maju / mundur / geser timeline; kecepatan 1–200 langkah/detik |
| Metrik live | Simpul dieksplorasi, ukuran & maksimum queue/stack, estimasi memori, hop, panjang jalur, % dari optimal, waktu |
| Isi frontier & log | Isi queue/stack dan penjelasan setiap iterasi dalam bahasa Indonesia |
| Jalur optimal | Dijkstra sebagai acuan panjang jalur (hijau) |
| Database | Setiap pencarian otomatis tersimpan; riwayat, filter, hapus, ekspor CSV (Excel) |
| Uji waktu | 30 percobaan × 1.000 eksekusi tanpa animasi (metode BAB IV), tersimpan ke MySQL |
| Validasi BAB IV | Tabel 4.18 otomatis: hasil web vs implementasi acuan Python + tombol salin ke Word |

Pintasan keyboard: `Spasi` putar/jeda · `←/→` langkah · `R` reset · `L` label simpul.
Klik kiri = titik awal (atau sesuai tombol yang aktif) · klik kanan = titik tujuan.

## Aturan algoritma (sama dengan BAB III/IV)
- Graf tak berarah; keputusan BFS/DFS **tidak** memakai bobot (jarak hanya untuk evaluasi).
- Tetangga diurutkan menaik berdasarkan nomor label (V2 < V10 < V100).
- BFS: queue FIFO, ditandai saat masuk queue, uji tujuan saat *dequeue*.
- DFS: stack = jalur aktif, maju ke tetangga terkecil yang belum dikunjungi, *backtracking* jika buntu.
- Estimasi memori: `M_est = 8 byte × maks(|Visited| + |Parent| + |Frontier|)`.

Verifikasi: `npm run test:algo` → membandingkan hasil JavaScript dengan implementasi acuan Python
(semua parameter harus **IDENTIK**).

## Struktur
```
program/
├─ server/            backend Express + MySQL
│  ├─ index.js        REST API (/api/percobaan, /api/benchmark, /api/ringkasan, /api/export/*.csv)
│  ├─ db.js           koneksi + pembuatan database/tabel otomatis
│  ├─ schema.sql      skema tabel `percobaan` dan `benchmark`
│  └─ test-algoritma.js
├─ src/
│  ├─ lib/search.js   BFS, DFS, Dijkstra, metrik, benchmark (murni JS)
│  ├─ lib/graph.js    pembentukan graf dari dataset / Overpass
│  ├─ lib/timeline.js data per-langkah untuk animasi
│  └─ components/     App, MapCanvas, ControlPanel, MetricsPanel, DataDrawer, Legend
├─ public/data/       graph.json (dataset) & reference.json (hasil acuan BAB IV)
├─ .env               kredensial MySQL
└─ jalankan.bat
```

## API
| Metode | Endpoint | Fungsi |
|---|---|---|
| GET | `/api/health` | status API & database |
| GET/POST | `/api/percobaan` | daftar / simpan hasil pencarian (`?algoritma=bfs&limit=100`) |
| DELETE | `/api/percobaan/:id` | hapus satu baris (`/api/percobaan?konfirmasi=ya` = semua) |
| GET/POST | `/api/benchmark` | daftar / simpan hasil uji waktu |
| GET | `/api/ringkasan` | rata-rata per algoritma + uji waktu terakhir |
| GET | `/api/export/percobaan.csv` · `/api/export/benchmark.csv` | ekspor CSV (pemisah `;`) |

Build produksi (satu port): `npm run build` lalu `npm run server` → http://localhost:3001
