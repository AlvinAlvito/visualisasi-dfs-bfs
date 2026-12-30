import { useEffect, useMemo, useState } from "react";
import {
    Drawer, Tabs, Tab, Button, IconButton, LinearProgress, Dialog, DialogTitle, DialogContent,
    DialogActions, TextField, ToggleButton, ToggleButtonGroup,
} from "@mui/material";
import {
    CloseRounded, DeleteOutlineRounded, DownloadRounded, RefreshRounded, TimerRounded,
    ContentCopyRounded, CheckCircleRounded, CancelRounded, DeleteSweepRounded,
} from "@mui/icons-material";
import { api } from "../services/api";
import { ALGO } from "../config";
import { bfs, dfs, benchmark, dijkstra, withPathMetrics, stats } from "../lib/search";
import { fmt, fmtBytes, fmtMs, fmtTanggal, perangkat } from "../lib/format";
import GrafikBab4 from "./GrafikBab4";

const FN = { bfs, dfs };
const Chip = ({ a }) => <span className="algo-chip" style={{ "--c": ALGO[a]?.hex }}>{ALGO[a]?.nama ?? a}</span>;

/* =========================================================== Riwayat */
function Riwayat({ refreshKey, health, say }) {
    const [rows, setRows] = useState([]);
    const [filter, setFilter] = useState("semua");
    const [busy, setBusy] = useState(false);
    const [confirm, setConfirm] = useState(false);

    const load = () => {
        if (!health.db) return;
        setBusy(true);
        api.listPercobaan(filter === "semua" ? "?limit=500" : `?limit=500&algoritma=${filter}`)
            .then(setRows).catch((e) => say(e.message, "error")).finally(() => setBusy(false));
    };
    useEffect(load, [refreshKey, filter, health.db]); // eslint-disable-line

    const ring = useMemo(() => {
        const out = {};
        for (const a of ["bfs", "dfs"]) {
            const r = rows.filter((x) => x.algoritma === a);
            const avg = (k) => (r.length ? r.reduce((s, x) => s + Number(x[k] ?? 0), 0) / r.length : null);
            out[a] = { n: r.length, exp: avg("simpul_dieksplorasi"), f: avg("frontier_maks"), mem: avg("memori_est_byte"), hop: avg("jumlah_hop"), len: avg("panjang_jalur_m") };
        }
        return out;
    }, [rows]);

    async function hapus(id) {
        await api.hapusPercobaan(id).catch((e) => say(e.message, "error"));
        load();
    }
    async function hapusSemua() {
        setConfirm(false);
        const r = await api.hapusSemuaPercobaan().catch((e) => say(e.message, "error"));
        if (r) say(`${r.dihapus} baris dihapus`, "success");
        load();
    }

    if (!health.db) return <Offline health={health} />;
    return (
        <div className="tab-body">
            <div className="summary">
                {["bfs", "dfs"].map((a) => (
                    <div key={a} className="sum-card" style={{ "--c": ALGO[a].hex }}>
                        <Chip a={a} /> <b>{fmt(ring[a].n)}</b> percobaan
                        <small>rata-rata eksplorasi {fmt(ring[a].exp, 1)} · frontier {fmt(ring[a].f, 1)} · hop {fmt(ring[a].hop, 1)} · {fmt(ring[a].len, 1)} m</small>
                    </div>
                ))}
            </div>
            <div className="toolbar">
                <ToggleButtonGroup size="small" exclusive value={filter} onChange={(_, v) => v && setFilter(v)}>
                    <ToggleButton value="semua">Semua</ToggleButton>
                    <ToggleButton value="bfs">BFS</ToggleButton>
                    <ToggleButton value="dfs">DFS</ToggleButton>
                </ToggleButtonGroup>
                <span className="grow" />
                <Button size="small" startIcon={<RefreshRounded />} onClick={load}>Muat ulang</Button>
                <Button size="small" startIcon={<DownloadRounded />} href={api.exportUrl("percobaan")}>Ekspor CSV</Button>
                <Button size="small" color="error" startIcon={<DeleteSweepRounded />} onClick={() => setConfirm(true)} disabled={!rows.length}>Hapus semua</Button>
            </div>
            {busy && <LinearProgress />}
            <div className="table-wrap">
                <table className="data">
                    <thead>
                        <tr>
                            <th>#</th><th>Waktu</th><th>Algo</th><th>Rute</th><th>Graf</th><th>Eksplorasi</th>
                            <th>Frontier maks</th><th>Memori</th><th>Hop</th><th>Panjang (m)</th><th>% optimal</th><th>Waktu</th><th>BAB IV</th><th />
                        </tr>
                    </thead>
                    <tbody>
                        {rows.map((r) => (
                            <tr key={r.id}>
                                <td>{r.id}</td>
                                <td className="muted">{fmtTanggal(r.dibuat_pada)}</td>
                                <td><Chip a={r.algoritma} /></td>
                                <td>{r.simpul_awal} → {r.simpul_tujuan}</td>
                                <td className="muted">{r.sumber_graf === "dataset" ? "Dataset" : "OSM"} · {fmt(r.jumlah_simpul)}</td>
                                <td className="num">{fmt(r.simpul_dieksplorasi)}</td>
                                <td className="num">{fmt(r.frontier_maks)}</td>
                                <td className="num">{fmtBytes(r.memori_est_byte)}</td>
                                <td className="num">{fmt(r.jumlah_hop)}</td>
                                <td className="num">{fmt(r.panjang_jalur_m, 2)}</td>
                                <td className="num">{r.rasio_optimal ? `${fmt(r.rasio_optimal, 2)}%` : "–"}</td>
                                <td className="num">{fmtMs(r.waktu_ms)}</td>
                                <td>{r.valid_acuan === null ? <span className="muted">–</span> : r.valid_acuan ? <CheckCircleRounded className="ok" fontSize="small" /> : <CancelRounded className="bad" fontSize="small" />}</td>
                                <td><IconButton size="small" onClick={() => hapus(r.id)}><DeleteOutlineRounded fontSize="small" /></IconButton></td>
                            </tr>
                        ))}
                        {!rows.length && !busy && <tr><td colSpan={14} className="empty-row">Belum ada data. Jalankan pencarian dengan opsi “Simpan hasil ke database” aktif.</td></tr>}
                    </tbody>
                </table>
            </div>
            <Dialog open={confirm} onClose={() => setConfirm(false)}>
                <DialogTitle>Hapus semua riwayat percobaan?</DialogTitle>
                <DialogContent>Seluruh baris pada tabel <code>percobaan</code> akan dihapus permanen. Ekspor CSV terlebih dahulu bila diperlukan.</DialogContent>
                <DialogActions>
                    <Button onClick={() => setConfirm(false)}>Batal</Button>
                    <Button color="error" variant="contained" onClick={hapusSemua}>Hapus</Button>
                </DialogActions>
            </Dialog>
        </div>
    );
}

/* =========================================================== Uji waktu */
function MiniLines({ series }) {
    const W = 640, H = 150, P = 44;
    const all = series.flatMap((s) => s.data);
    if (!all.length) return null;
    const maxY = Math.max(...all) * 1.15, n = Math.max(...series.map((s) => s.data.length));
    const x = (i) => P + (i / Math.max(n - 1, 1)) * (W - 2 * P);
    const y = (v) => H - P - (v / maxY) * (H - 2 * P);
    return (
        <svg viewBox={`0 0 ${W} ${H}`} className="mini-lines">
            {[0, 0.5, 1].map((f) => (
                <g key={f}>
                    <line x1={P} x2={W - P} y1={y(maxY * f)} y2={y(maxY * f)} className="grid" />
                    <text x={P - 4} y={y(maxY * f) + 4} textAnchor="end">{fmt(maxY * f, 3)}</text>
                </g>
            ))}
            {series.map((s) => (
                <g key={s.a}>
                    <polyline points={s.data.map((v, i) => `${x(i)},${y(v)}`).join(" ")} fill="none" stroke={ALGO[s.a].hex} strokeWidth="2" />
                    {s.data.map((v, i) => <circle key={i} cx={x(i)} cy={y(v)} r="3" fill={ALGO[s.a].hex} stroke="#11142a" />)}
                </g>
            ))}
            <text x={W / 2} y={H - 4} textAnchor="middle">percobaan ke-1 … {n} (ms per eksekusi)</text>
        </svg>
    );
}

function UjiWaktu({ graph, start, goal, mode, health, say, refreshKey }) {
    const [cfg, setCfg] = useState({ trials: 30, inner: 1000, warmup: 5 });
    const [prog, setProg] = useState(null);
    const [hasil, setHasil] = useState(null);
    const [rows, setRows] = useState([]);
    const ready = graph && start >= 0 && goal >= 0;

    const load = () => { if (health.db) api.listBenchmark().then(setRows).catch(() => {}); };
    useEffect(() => { load(); }, [health.db, refreshKey]); // eslint-disable-line

    async function jalankan() {
        if (!ready) return say("Tentukan titik awal & tujuan terlebih dahulu.", "warning");
        const out = {};
        const totalWork = 2 * (cfg.trials + 1);
        let done = 0;
        for (const a of ["bfs", "dfs"]) {
            setProg({ a, p: (done / totalWork) * 100 });
            await new Promise((r) => setTimeout(r, 30));
            // pemanasan
            for (let w = 0; w < cfg.warmup; w++) for (let j = 0; j < cfg.inner; j++) FN[a](graph, start, goal);
            done++;
            const data = [];
            for (let i = 0; i < cfg.trials; i++) {
                const r = benchmark(FN[a], graph, start, goal, { trials: 1, inner: cfg.inner, warmup: 0 });
                data.push(r.data[0]);
                done++;
                setProg({ a, p: (done / totalWork) * 100, i: i + 1 });
                await new Promise((r2) => setTimeout(r2, 0)); // beri kesempatan UI menggambar ulang
            }
            out[a] = { data, ...stats(data) };
        }
        setProg(null);
        setHasil(out);
        if (!health.db) return say("Uji selesai, tetapi tidak disimpan (database tidak terhubung).", "warning");
        try {
            for (const a of ["bfs", "dfs"]) {
                const r = out[a];
                await api.simpanBenchmark({
                    algoritma: a, sumber_graf: mode, simpul_awal: graph.label[start], simpul_tujuan: graph.label[goal],
                    jumlah_percobaan: cfg.trials, eksekusi_per_percobaan: cfg.inner, pemanasan: cfg.warmup,
                    rata2_ms: r.rata2, median_ms: r.median, sd_ms: r.sd, min_ms: r.min, max_ms: r.max,
                    data_ms: r.data, perangkat: perangkat(),
                });
            }
            say("Hasil uji waktu tersimpan ke MySQL.", "success");
            load();
        } catch (e) { say(e.message, "error"); }
    }

    const sel = hasil ? (100 * (hasil.dfs.rata2 - hasil.bfs.rata2)) / hasil.bfs.rata2 : null;
    return (
        <div className="tab-body">
            <p className="intro">
                Mengukur waktu eksekusi <b>tanpa animasi</b> (mode hitung) dengan <code>performance.now()</code>: {cfg.warmup} kali pemanasan,
                lalu {cfg.trials} percobaan; setiap percobaan adalah rata-rata dari {fmt(cfg.inner)} eksekusi — sama dengan metode BAB IV.
                Rute: <b>{ready ? `${graph.label[start]} → ${graph.label[goal]}` : "belum ditentukan"}</b> ({mode === "dataset" ? "dataset penelitian" : "peta bebas OSM"}).
            </p>
            <div className="toolbar">
                <TextField size="small" type="number" label="Percobaan" value={cfg.trials} onChange={(e) => setCfg({ ...cfg, trials: Math.max(2, Number(e.target.value)) })} sx={{ width: 110 }} />
                <TextField size="small" type="number" label="Eksekusi/percobaan" value={cfg.inner} onChange={(e) => setCfg({ ...cfg, inner: Math.max(1, Number(e.target.value)) })} sx={{ width: 160 }} />
                <TextField size="small" type="number" label="Pemanasan" value={cfg.warmup} onChange={(e) => setCfg({ ...cfg, warmup: Math.max(0, Number(e.target.value)) })} sx={{ width: 110 }} />
                <span className="grow" />
                <Button variant="contained" disableElevation startIcon={<TimerRounded />} onClick={jalankan} disabled={!!prog || !ready}>Jalankan uji waktu</Button>
            </div>
            {prog && (<div className="progress"><LinearProgress variant="determinate" value={prog.p} /><small>Menguji {ALGO[prog.a].nama}{prog.i ? ` · percobaan ${prog.i}/${cfg.trials}` : " · pemanasan"}</small></div>)}
            {hasil && (
                <>
                    <table className="data compact">
                        <thead><tr><th>Statistik (ms)</th><th>BFS</th><th>DFS</th></tr></thead>
                        <tbody>
                            {[["Rata-rata", "rata2"], ["Median", "median"], ["Simpangan baku", "sd"], ["Minimum", "min"], ["Maksimum", "max"]].map(([l, k]) => (
                                <tr key={k}><td>{l}</td><td className="num">{fmt(hasil.bfs[k], 4)}</td><td className="num">{fmt(hasil.dfs[k], 4)}</td></tr>
                            ))}
                            <tr><td>Δ% (DFS terhadap BFS)</td><td colSpan={2} className="num">{sel > 0 ? "+" : ""}{fmt(sel, 2)}%</td></tr>
                        </tbody>
                    </table>
                    <MiniLines series={[{ a: "bfs", data: hasil.bfs.data }, { a: "dfs", data: hasil.dfs.data }]} />
                </>
            )}
            <h3>Riwayat uji waktu (MySQL)</h3>
            <div className="table-wrap">
                <table className="data">
                    <thead><tr><th>#</th><th>Waktu</th><th>Algo</th><th>Rute</th><th>n × eksekusi</th><th>Rata-rata</th><th>Median</th><th>SD</th><th>Perangkat</th><th /></tr></thead>
                    <tbody>
                        {rows.map((r) => (
                            <tr key={r.id}>
                                <td>{r.id}</td><td className="muted">{fmtTanggal(r.dibuat_pada)}</td><td><Chip a={r.algoritma} /></td>
                                <td>{r.simpul_awal} → {r.simpul_tujuan}</td><td className="num">{r.jumlah_percobaan} × {fmt(r.eksekusi_per_percobaan)}</td>
                                <td className="num">{fmt(r.rata2_ms, 4)}</td><td className="num">{fmt(r.median_ms, 4)}</td><td className="num">{fmt(r.sd_ms, 4)}</td>
                                <td className="muted">{r.perangkat}</td>
                                <td><IconButton size="small" onClick={() => api.hapusBenchmark(r.id).then(load)}><DeleteOutlineRounded fontSize="small" /></IconButton></td>
                            </tr>
                        ))}
                        {!rows.length && <tr><td colSpan={10} className="empty-row">{health.db ? "Belum ada uji waktu tersimpan." : "Database tidak terhubung."}</td></tr>}
                    </tbody>
                </table>
            </div>
            <Button size="small" startIcon={<DownloadRounded />} href={api.exportUrl("benchmark")} disabled={!health.db}>Ekspor CSV uji waktu</Button>
        </div>
    );
}

/* =========================================================== Validasi BAB IV (Tabel 4.18) */
function Validasi({ dataset, reference, health, say, refreshKey }) {
    const [bm, setBm] = useState({});
    useEffect(() => {
        if (!health.db || !reference) return;
        api.listBenchmark().then((rows) => {
            const last = {};
            for (const r of rows) {
                if (r.sumber_graf === "dataset" && r.simpul_awal === reference.start && r.simpul_tujuan === reference.goal && !last[r.algoritma]) last[r.algoritma] = r;
            }
            setBm(last);
        }).catch(() => {});
    }, [health.db, reference, refreshKey]);

    const web = useMemo(() => {
        if (!dataset || !reference) return null;
        const s = dataset.idOf(reference.start), t = dataset.idOf(reference.goal);
        const dj = dijkstra(dataset, s, t);
        return { bfs: withPathMetrics(dataset, bfs(dataset, s, t), dj.panjang_m), dfs: withPathMetrics(dataset, dfs(dataset, s, t), dj.panjang_m) };
    }, [dataset, reference]);
    if (!web) return <div className="tab-body">Memuat…</div>;

    const R = reference;
    const baris = [
        ["Simpul dieksplorasi", "explored", (v) => fmt(v)],
        ["Frontier maksimum", "max_frontier", (v) => fmt(v)],
        ["Jumlah hop", "hop", (v) => fmt(v)],
        ["Panjang jalur (m)", "panjang_m", (v) => fmt(v, 2)],
        ["Estimasi memori (byte)", "memori_est_byte", (v) => fmt(v)],
    ];
    const rows = baris.map(([lab, k, f]) => {
        const ok = web.bfs[k] === R.bfs[k] && web.dfs[k] === R.dfs[k];
        return { lab, cells: [f(R.bfs[k]), f(web.bfs[k]), f(R.dfs[k]), f(web.dfs[k])], ok };
    });
    const sameRoute = JSON.stringify(web.bfs.jalur) === JSON.stringify(R.bfs.path) && JSON.stringify(web.dfs.jalur) === JSON.stringify(R.dfs.path);
    rows.push({ lab: "Urutan jalur", cells: ["acuan", sameRoute ? "sama" : "beda", "acuan", sameRoute ? "sama" : "beda"], ok: sameRoute });
    rows.push({
        lab: "Waktu rata-rata (ms)",
        cells: [fmt(R.bfs.waktu_ms.rata2, 4) + "*", bm.bfs ? fmt(bm.bfs.rata2_ms, 4) : "jalankan uji", fmt(R.dfs.waktu_ms.rata2, 4) + "*", bm.dfs ? fmt(bm.dfs.rata2_ms, 4) : "jalankan uji"],
        ok: null,
    });
    const status = (ok) => (ok === null ? "Lingkungan berbeda" : ok ? "Identik" : "Berbeda");

    function salin() {
        const head = ["Parameter", "BFS Acuan", "BFS Web", "DFS Acuan", "DFS Web", "Status"];
        const tsv = [head, ...rows.map((r) => [r.lab, ...r.cells, status(r.ok)])].map((x) => x.join("\t")).join("\n");
        navigator.clipboard.writeText(tsv).then(() => say("Tabel disalin. Tempel (Ctrl+V) ke Word pada Tabel 4.18.", "success"));
    }

    return (
        <div className="tab-body">
            <p className="intro">
                Validasi sistem web terhadap implementasi acuan BAB IV untuk skenario <b>{R.start} → {R.goal}</b> pada dataset penelitian.
                Parameter deterministik harus <b>identik</b>; waktu eksekusi berbeda karena lingkungan berbeda (Python vs browser).
            </p>
            <table className="data validation">
                <thead><tr><th>Parameter</th><th>BFS Acuan</th><th>BFS Web</th><th>DFS Acuan</th><th>DFS Web</th><th>Status</th></tr></thead>
                <tbody>
                    {rows.map((r) => (
                        <tr key={r.lab}>
                            <td>{r.lab}</td>{r.cells.map((c, i) => <td key={i} className="num">{c}</td>)}
                            <td className={r.ok === null ? "muted" : r.ok ? "ok" : "bad"}>{r.ok === null ? "–" : r.ok ? "✓ Identik" : "✗ Berbeda"}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
            <p className="note">* Waktu acuan diukur dengan Python (perf_counter_ns). Waktu web diambil dari uji waktu terakhir di tab “Uji Waktu” untuk rute {R.start} → {R.goal}.</p>
            <Button variant="outlined" startIcon={<ContentCopyRounded />} onClick={salin}>Salin tabel untuk Word (Tabel 4.18)</Button>
        </div>
    );
}

function Offline({ health }) {
    return (
        <div className="tab-body offline">
            <h3>Database belum terhubung</h3>
            <p>Status: {health.pesan || "backend belum berjalan"}</p>
            <p>Riwayat ini dibaca dari MySQL, jadi baru tampil setelah database tersambung. Tab <b>Uji Waktu</b>,
                <b> Validasi BAB IV</b>, dan <b>Grafik BAB IV</b> tetap bisa dibuka tanpa database.</p>
            <ol>
                <li>Pastikan MySQL (Laragon/XAMPP) sudah <b>Start</b>.</li>
                <li>Jalankan <code>npm run dev</code> (frontend + backend sekaligus) di folder program.</li>
                <li>Bila status menulis <code>ER_ACCESS_DENIED_ERROR</code>, isi <code>DB_PASSWORD</code> di berkas <code>.env</code> sesuai password MySQL.</li>
            </ol>
        </div>
    );
}

export default function DataDrawer({ open, onClose, refreshKey, health, dataset, reference, graph, start, goal, mode, say, tabAwal = 0 }) {
    const [tab, setTab] = useState(tabAwal);
    return (
        <Drawer anchor="right" open={open} onClose={onClose} PaperProps={{ className: "data-drawer" }}>
            <header className="drawer-head">
                <div>
                    <h2>Data &amp; Pengujian</h2>
                    <small>Tersimpan di MySQL · database <code>skripsi_bfs_dfs</code></small>
                </div>
                <IconButton onClick={onClose}><CloseRounded /></IconButton>
            </header>
            <Tabs value={tab} onChange={(_, v) => setTab(v)} variant="fullWidth">
                <Tab label="Riwayat Percobaan" />
                <Tab label="Uji Waktu" />
                <Tab label="Validasi BAB IV" />
                <Tab label="Grafik BAB IV" />
            </Tabs>
            {tab === 0 && <Riwayat refreshKey={refreshKey} health={health} say={say} />}
            {tab === 1 && <UjiWaktu graph={graph} start={start} goal={goal} mode={mode} health={health} say={say} refreshKey={refreshKey} />}
            {tab === 2 && <Validasi dataset={dataset} reference={reference} health={health} say={say} refreshKey={refreshKey} />}
            {tab === 3 && <GrafikBab4 dataset={dataset} reference={reference} />}
        </Drawer>
    );
}
