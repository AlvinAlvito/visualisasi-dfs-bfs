import { IconButton, Tooltip } from "@mui/material";
import { ChevronRightRounded, InsightsRounded, VerifiedRounded } from "@mui/icons-material";
import { ALGO, OPTIMAL } from "../config";
import { fmt, fmtBytes, fmtMs } from "../lib/format";

function Stat({ label, value, sub, strong }) {
    return (
        <div className={`stat ${strong ? "strong" : ""}`}>
            <small>{label}</small>
            <b>{value}</b>
            {sub && <em>{sub}</em>}
        </div>
    );
}

function AlgoCard({ algo, data, step, graph }) {
    const { tl, m, run } = data;
    const s = Math.min(step, tl.K);
    const done = step >= tl.K;
    const A = ALGO[algo];
    const fr = tl.frontier(s);
    const frSize = s === 0 ? 1 : tl.fsizeAt[s];
    const status = !done ? (step === 0 ? "Siap" : "Mencari…") : m.found ? "Tujuan ditemukan" : "Tidak ada jalur";
    const logs = [];
    for (let i = Math.max(0, Math.min(step, tl.total) - 3); i <= Math.min(step, tl.total); i++) logs.push({ i, t: tl.describe(i) });

    return (
        <div className="algo-card" style={{ "--c": A.hex }}>
            <div className="algo-head">
                <span className="badge">{A.nama}</span>
                <div>
                    <b>{A.lengkap}</b>
                    <small>{A.struktur}</small>
                </div>
                <span className={`state ${done ? (m.found ? "done" : "fail") : ""}`}>{status}</span>
            </div>

            <div className="stats">
                <Stat label="Simpul dieksplorasi" value={fmt(tl.exploredAt[s])} sub={`dari ${fmt(graph.n)} simpul`} strong />
                <Stat label={algo === "bfs" ? "Ukuran queue" : "Ukuran stack"} value={fmt(frSize)} sub={`maks ${fmt(tl.maxFAt[s])}`} />
                <Stat label="Estimasi memori" value={fmtBytes(tl.maxStoreAt[s] * 8)} sub="8 B × maks(Visited+Parent+Frontier)" />
                <Stat label={algo === "bfs" ? "Iterasi" : "Langkah · backtrack"} value={algo === "bfs" ? fmt(s) : `${fmt(s)} · ${fmt(tl.backAt[s])}`} />
            </div>

            {done && m.found && (
                <div className="result">
                    <Stat label="Jumlah hop" value={fmt(m.hop)} sub={`${fmt(m.simpul_jalur)} simpul jalur`} strong />
                    <Stat label="Panjang jalur" value={`${fmt(m.panjang_m, 2)} m`} sub={m.rasio_optimal ? `${fmt(m.rasio_optimal, 2)}% dari optimal` : null} strong />
                    <Stat label="Waktu eksekusi" value={fmtMs(m.waktu_ms)} sub="tanpa animasi" />
                    {m.valid_acuan !== null && (
                        <div className={`valid ${m.valid_acuan ? "ok" : "bad"}`}>
                            <VerifiedRounded fontSize="small" />
                            {m.valid_acuan ? "Identik dengan hasil BAB IV" : "Berbeda dari hasil BAB IV"}
                        </div>
                    )}
                </div>
            )}

            <div className="frontier">
                <small>{algo === "bfs" ? "Isi queue (depan →)" : "Isi stack (puncak →)"}</small>
                <div className="chips">
                    {fr.filter((i) => i >= 0).map((i, k) => <span key={k} className={k === 0 ? "first" : ""}>{graph.label[i]}</span>)}
                    {frSize > fr.length && <span className="more">+{fmt(frSize - fr.length)}</span>}
                    {!frSize && <span className="more">kosong</span>}
                </div>
            </div>

            <ol className="log">
                {logs.map((l) => <li key={l.i} className={l.i === Math.min(step, tl.total) ? "now" : ""}>{l.t}</li>)}
            </ol>
        </div>
    );
}

function FrontierChart({ runs, shown, step }) {
    const W = 300, H = 86, P = 4;
    const maxK = Math.max(...shown.map((a) => runs[a].tl.K));
    const maxY = Math.max(...shown.map((a) => Math.max(...runs[a].tl.fsizeAt))) || 1;
    const x = (i) => P + (i / Math.max(maxK, 1)) * (W - 2 * P);
    const y = (v) => H - P - (v / maxY) * (H - 2 * P);
    return (
        <div className="chart">
            <div className="chart-head"><InsightsRounded fontSize="small" /> Ukuran frontier per langkah</div>
            <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
                {[0.5, 1].map((f) => <line key={f} x1={P} x2={W - P} y1={y(maxY * f)} y2={y(maxY * f)} className="grid" />)}
                {shown.map((a) => {
                    const tl = runs[a].tl;
                    const n = Math.min(step, tl.K);
                    const pts = Array.from({ length: n + 1 }, (_, i) => `${x(i)},${y(tl.fsizeAt[i])}`).join(" ");
                    return <polyline key={a} points={pts} fill="none" stroke={ALGO[a].hex} strokeWidth="2" vectorEffect="non-scaling-stroke" />;
                })}
            </svg>
            <div className="chart-legend">
                {shown.map((a) => <span key={a} style={{ "--c": ALGO[a].hex }}><i />{ALGO[a].nama} maks {fmt(runs[a].tl.maxFAt[Math.min(step, runs[a].tl.K)])}</span>)}
                <span className="axis">sumbu Y maks {fmt(maxY)}</span>
            </div>
        </div>
    );
}

export default function MetricsPanel({ open, setOpen, runs, shown, step, graph }) {
    if (!open) {
        return (
            <div className="panel-tab right">
                <Tooltip title="Buka panel metrik" placement="left">
                    <IconButton onClick={() => setOpen(true)}><InsightsRounded /></IconButton>
                </Tooltip>
            </div>
        );
    }
    return (
        <aside className="panel right glass">
            <header className="panel-head">
                <h2>Metrik Efisiensi</h2>
                <IconButton size="small" onClick={() => setOpen(false)}><ChevronRightRounded /></IconButton>
            </header>
            {!runs ? (
                <div className="empty">
                    <p>Tekan <b>Jalankan</b> untuk menghitung BFS dan DFS.</p>
                    <ul>
                        <li><b style={{ color: ALGO.bfs.hex }}>BFS</b> menelusuri graf <i>melebar</i> per level memakai <i>queue</i>.</li>
                        <li><b style={{ color: ALGO.dfs.hex }}>DFS</b> menelusuri graf <i>mendalam</i> memakai <i>stack</i> dan <i>backtracking</i>.</li>
                        <li>Tetangga diproses berurutan menaik menurut nomor label (V2 &lt; V10), sama seperti BAB III.</li>
                        <li><b style={{ color: OPTIMAL.hex }}>Dijkstra</b> hanya dipakai sebagai acuan panjang jalur optimal.</li>
                    </ul>
                </div>
            ) : (
                <div className="cards">
                    {shown.map((a) => <AlgoCard key={a} algo={a} data={runs[a]} step={step} graph={graph} />)}
                    <FrontierChart runs={runs} shown={shown} step={step} />
                    {runs.dijkstra?.found && (
                        <p className="foot">Acuan optimal (Dijkstra): <b>{fmt(runs.dijkstra.panjang_m, 2)} m</b> · {fmt(runs.dijkstra.path.length)} simpul</p>
                    )}
                </div>
            )}
        </aside>
    );
}
