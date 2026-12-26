import "dotenv/config";
import express from "express";
import cors from "cors";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { initDb, db, config } from "./db.js";

const PORT = Number(process.env.API_PORT || 3001);
const here = dirname(fileURLToPath(import.meta.url));
const app = express();
app.use(cors());
app.use(express.json({ limit: "2mb" }));

let dbStatus = { ok: false, pesan: "belum terhubung" };

const ALGO = new Set(["bfs", "dfs"]);
const SUMBER = new Set(["dataset", "osm"]);
const int = (v) => (v === null || v === undefined || v === "" ? null : Math.round(Number(v)));
const num = (v) => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
const str = (v, max = 255) => (v === null || v === undefined ? null : String(v).slice(0, max));

function wajibDb(req, res, next) {
    if (!dbStatus.ok) return res.status(503).json({ error: "Database tidak terhubung: " + dbStatus.pesan });
    next();
}

const ah = (fn) => (req, res) => fn(req, res).catch((e) => {
    console.error(e);
    res.status(500).json({ error: e.message });
});

/* ------------------------------------------------------------ status */
app.get("/api/health", (req, res) => {
    res.json({ api: true, db: dbStatus.ok, pesan: dbStatus.pesan, database: config.database });
});

/* ------------------------------------------------------------ percobaan */
app.get("/api/percobaan", wajibDb, ah(async (req, res) => {
    const limit = Math.min(int(req.query.limit) || 200, 1000);
    const where = [], args = [];
    if (ALGO.has(req.query.algoritma)) { where.push("algoritma = ?"); args.push(req.query.algoritma); }
    if (SUMBER.has(req.query.sumber)) { where.push("sumber_graf = ?"); args.push(req.query.sumber); }
    const sql = `SELECT * FROM percobaan ${where.length ? "WHERE " + where.join(" AND ") : ""}
                 ORDER BY id DESC LIMIT ${limit}`;
    const [rows] = await db().query(sql, args);
    res.json(rows);
}));

app.post("/api/percobaan", wajibDb, ah(async (req, res) => {
    const b = req.body || {};
    if (!ALGO.has(b.algoritma)) return res.status(400).json({ error: "algoritma harus 'bfs' atau 'dfs'" });
    const row = {
        algoritma: b.algoritma,
        sumber_graf: SUMBER.has(b.sumber_graf) ? b.sumber_graf : "dataset",
        simpul_awal: str(b.simpul_awal, 20), simpul_tujuan: str(b.simpul_tujuan, 20),
        jumlah_simpul: int(b.jumlah_simpul), jumlah_sisi: int(b.jumlah_sisi),
        ditemukan: b.ditemukan ? 1 : 0,
        simpul_dieksplorasi: int(b.simpul_dieksplorasi), simpul_visited: int(b.simpul_visited),
        iterasi: int(b.iterasi), backtrack: int(b.backtrack),
        frontier_maks: int(b.frontier_maks), entri_maks: int(b.entri_maks), memori_est_byte: int(b.memori_est_byte),
        jumlah_hop: int(b.jumlah_hop), simpul_jalur: int(b.simpul_jalur),
        panjang_jalur_m: num(b.panjang_jalur_m), panjang_optimal_m: num(b.panjang_optimal_m),
        rasio_optimal: num(b.rasio_optimal), waktu_ms: num(b.waktu_ms),
        jalur: JSON.stringify(Array.isArray(b.jalur) ? b.jalur.slice(0, 5000) : []),
        valid_acuan: b.valid_acuan === null || b.valid_acuan === undefined ? null : (b.valid_acuan ? 1 : 0),
        perangkat: str(b.perangkat), catatan: str(b.catatan),
    };
    for (const k of ["simpul_awal", "simpul_tujuan", "jumlah_simpul", "jumlah_sisi", "simpul_dieksplorasi",
        "simpul_visited", "iterasi", "backtrack", "frontier_maks", "entri_maks", "memori_est_byte"]) {
        if (row[k] === null || Number.isNaN(row[k])) return res.status(400).json({ error: `kolom ${k} wajib diisi` });
    }
    const [r] = await db().query("INSERT INTO percobaan SET ?", [row]);
    res.status(201).json({ id: r.insertId });
}));

app.delete("/api/percobaan/:id", wajibDb, ah(async (req, res) => {
    const [r] = await db().query("DELETE FROM percobaan WHERE id = ?", [int(req.params.id)]);
    res.json({ dihapus: r.affectedRows });
}));

app.delete("/api/percobaan", wajibDb, ah(async (req, res) => {
    if (req.query.konfirmasi !== "ya") return res.status(400).json({ error: "tambahkan ?konfirmasi=ya" });
    const [r] = await db().query("DELETE FROM percobaan");
    res.json({ dihapus: r.affectedRows });
}));

/* ------------------------------------------------------------ benchmark waktu */
app.get("/api/benchmark", wajibDb, ah(async (req, res) => {
    const [rows] = await db().query("SELECT * FROM benchmark ORDER BY id DESC LIMIT 200");
    res.json(rows);
}));

app.post("/api/benchmark", wajibDb, ah(async (req, res) => {
    const b = req.body || {};
    if (!ALGO.has(b.algoritma)) return res.status(400).json({ error: "algoritma harus 'bfs' atau 'dfs'" });
    if (!Array.isArray(b.data_ms) || !b.data_ms.length) return res.status(400).json({ error: "data_ms kosong" });
    const row = {
        algoritma: b.algoritma,
        sumber_graf: SUMBER.has(b.sumber_graf) ? b.sumber_graf : "dataset",
        simpul_awal: str(b.simpul_awal, 20), simpul_tujuan: str(b.simpul_tujuan, 20),
        jumlah_percobaan: int(b.jumlah_percobaan), eksekusi_per_percobaan: int(b.eksekusi_per_percobaan),
        pemanasan: int(b.pemanasan),
        rata2_ms: num(b.rata2_ms), median_ms: num(b.median_ms), sd_ms: num(b.sd_ms),
        min_ms: num(b.min_ms), max_ms: num(b.max_ms),
        data_ms: JSON.stringify(b.data_ms.map(Number).slice(0, 1000)),
        perangkat: str(b.perangkat),
    };
    const [r] = await db().query("INSERT INTO benchmark SET ?", [row]);
    res.status(201).json({ id: r.insertId });
}));

app.delete("/api/benchmark/:id", wajibDb, ah(async (req, res) => {
    const [r] = await db().query("DELETE FROM benchmark WHERE id = ?", [int(req.params.id)]);
    res.json({ dihapus: r.affectedRows });
}));

/* ------------------------------------------------------------ ringkasan */
app.get("/api/ringkasan", wajibDb, ah(async (req, res) => {
    const [per] = await db().query(`
        SELECT algoritma, COUNT(*) AS jumlah,
               AVG(simpul_dieksplorasi) AS rata2_dieksplorasi, AVG(frontier_maks) AS rata2_frontier,
               AVG(memori_est_byte) AS rata2_memori, AVG(jumlah_hop) AS rata2_hop,
               AVG(panjang_jalur_m) AS rata2_panjang, AVG(rasio_optimal) AS rata2_rasio,
               SUM(valid_acuan = 1) AS jumlah_valid
        FROM percobaan GROUP BY algoritma`);
    const [bm] = await db().query(`
        SELECT b.* FROM benchmark b
        JOIN (SELECT algoritma, MAX(id) AS id FROM benchmark GROUP BY algoritma) x ON x.id = b.id`);
    res.json({ percobaan: per, benchmark_terakhir: bm });
}));

/* ------------------------------------------------------------ ekspor CSV (untuk Excel / lampiran) */
function toCsv(rows) {
    if (!rows.length) return "";
    const cols = Object.keys(rows[0]);
    const esc = (v) => {
        if (v === null || v === undefined) return "";
        const s = typeof v === "object" ? JSON.stringify(v) : String(v);
        return /[";\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
    };
    // pemisah ';' agar langsung terbaca benar di Excel berlokal Indonesia
    return "﻿" + [cols.join(";"), ...rows.map((r) => cols.map((c) => esc(r[c])).join(";"))].join("\n");
}

app.get("/api/export/:tabel.csv", wajibDb, ah(async (req, res) => {
    const tabel = { percobaan: "percobaan", benchmark: "benchmark" }[req.params.tabel];
    if (!tabel) return res.status(404).end();
    const [rows] = await db().query(`SELECT * FROM ${tabel} ORDER BY id`);
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${tabel}.csv"`);
    res.send(toCsv(rows));
}));

/* ------------------------------------------------------------ build produksi (opsional) */
const dist = join(here, "..", "dist");
if (existsSync(dist)) {
    app.use(express.static(dist));
    app.get(/^\/(?!api\/).*/, (req, res) => res.sendFile(join(dist, "index.html")));
}

/* ------------------------------------------------------------ start */
app.listen(PORT, () => console.log(`API berjalan di http://localhost:${PORT}`));

async function hubungkan(percobaan = 1) {
    try {
        await initDb();
        dbStatus = { ok: true, pesan: `terhubung ke ${config.user}@${config.host}/${config.database}` };
        console.log("MySQL:", dbStatus.pesan);
    } catch (e) {
        dbStatus = { ok: false, pesan: e.code || e.message };
        console.error(`MySQL gagal (${dbStatus.pesan}). Mencoba lagi dalam 5 detik...`);
        if (percobaan === 1 && e.code === "ER_ACCESS_DENIED_ERROR")
            console.error("  -> Password MySQL ditolak. Buat file .env (salin dari .env.example), isi DB_PASSWORD\n" +
                "     sesuai password MySQL Anda, simpan, lalu jalankan ulang program.");
        if (percobaan === 1 && e.code === "ECONNREFUSED")
            console.error("  -> MySQL belum menyala. Buka Laragon/XAMPP lalu Start MySQL.");
        if (percobaan < 60) setTimeout(() => hubungkan(percobaan + 1), 5000);
    }
}
hubungkan();
