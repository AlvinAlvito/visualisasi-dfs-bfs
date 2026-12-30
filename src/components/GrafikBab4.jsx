import { useMemo, useRef } from "react";
import { Button } from "@mui/material";
import { DownloadRounded, CheckCircleRounded, CancelRounded } from "@mui/icons-material";
import { ALGO } from "../config";
import { bfs, dfs, dijkstra, withPathMetrics } from "../lib/search";
import { buildTimeline } from "../lib/timeline";
import { fmt } from "../lib/format";

/*
 * Tab "Grafik BAB IV": menggambar ulang grafik BAB IV langsung di browser.
 * - Frontier, perbandingan parameter, dan 20 pasangan uji DIHITUNG ULANG dengan BFS/DFS/Dijkstra milik sistem web
 *   (src/lib/search.js), lalu dicocokkan dengan hasil implementasi acuan Python.
 * - Waktu eksekusi 30 percobaan adalah DATA hasil pengukuran Python (reference.json), karena waktu bergantung pada
 *   lingkungan; pengukuran ulang di browser ada di tab "Uji Waktu".
 * Grafik digambar di atas latar putih agar dapat diunduh (PNG) dan dipakai di naskah.
 */

const WARNA = { bfs: ALGO.bfs.hex, dfs: ALGO.dfs.hex, opt: "#1f9d6f", teks: "#1d2433", redup: "#6b7280", grid: "#e5e7eb" };
const FONT = "Segoe UI, Arial, sans-serif";

/** Skala sumbu "rapi": langkah 1/2/2,5/5 × 10^k, mulai dari 0 */
function skala(max, n = 5) {
    if (!(max > 0)) return { top: 1, list: [0, 1], dec: 0 };
    const raw = max / n, p = 10 ** Math.floor(Math.log10(raw));
    const step = [1, 2, 2.5, 5, 10].map((m) => m * p).find((v) => v >= raw);
    const top = Math.ceil(max / step - 1e-9) * step;
    const list = [];
    for (let k = 0; k * step <= top + step / 1e6; k++) list.push(k * step);
    const dec = Math.max(0, -Math.floor(Math.log10(step) + 1e-9) + (String(step / p).includes(".") ? 1 : 0));
    return { top, list, dec };
}

/** Bingkai gambar + tombol unduh PNG (resolusi 2×, latar putih) */
function Gambar({ judul, file, catatan, children }) {
    const ref = useRef(null);
    function unduh() {
        const svg = ref.current?.querySelector("svg");
        if (!svg) return;
        const vb = svg.viewBox.baseVal, z = 2.5;
        const src = new XMLSerializer().serializeToString(svg);
        const img = new Image();
        img.onload = () => {
            const c = document.createElement("canvas");
            c.width = vb.width * z; c.height = vb.height * z;
            const ctx = c.getContext("2d");
            ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
            ctx.drawImage(img, 0, 0, c.width, c.height);
            c.toBlob((b) => {
                const a = document.createElement("a");
                a.href = URL.createObjectURL(b); a.download = `${file}.png`; a.click();
                setTimeout(() => URL.revokeObjectURL(a.href), 1000);
            });
        };
        img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(src);
    }
    return (
        <section className="fig-card">
            <header>
                <b>{judul}</b>
                <Button size="small" startIcon={<DownloadRounded />} onClick={unduh}>Unduh PNG</Button>
            </header>
            <div className="paper" ref={ref}>{children}</div>
            {catatan && <p className="note">{catatan}</p>}
        </section>
    );
}

const Svg = ({ W, H, children }) => (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${W} ${H}`} fontFamily={FONT} fontSize="12" fill={WARNA.teks}>
        <rect width={W} height={H} fill="#fff" />
        {children}
    </svg>
);

/** Grafik garis: series = [{ nama, warna, data, titik }] dengan x = x0 + indeks */
function Garis({ series, x0 = 0, xLabel, yLabel, catatanAkhir = true }) {
    const W = 760, H = 330, P = { l: 66, r: 20, t: 34, b: 48 };
    const n = Math.max(...series.map((s) => s.data.length));
    const ys = skala(Math.max(...series.flatMap((s) => s.data)) * 1.05);
    const xs = skala(x0 + n - 1, 6);
    const x = (v) => P.l + (v / xs.top) * (W - P.l - P.r);
    const y = (v) => H - P.b - (v / ys.top) * (H - P.t - P.b);
    return (
        <Svg W={W} H={H}>
            {ys.list.map((v) => (
                <g key={v}>
                    <line x1={P.l} x2={W - P.r} y1={y(v)} y2={y(v)} stroke={WARNA.grid} />
                    <text x={P.l - 8} y={y(v) + 4} textAnchor="end" fill={WARNA.redup}>{fmt(v, ys.dec)}</text>
                </g>
            ))}
            {xs.list.map((v) => <text key={v} x={x(v)} y={H - P.b + 18} textAnchor="middle" fill={WARNA.redup}>{fmt(v)}</text>)}
            <line x1={P.l} x2={W - P.r} y1={y(0)} y2={y(0)} stroke="#9ca3af" />
            <text x={(P.l + W - P.r) / 2} y={H - 8} textAnchor="middle">{xLabel}</text>
            <text transform={`translate(16 ${(P.t + H - P.b) / 2}) rotate(-90)`} textAnchor="middle">{yLabel}</text>
            {series.map((s) => (
                <g key={s.nama}>
                    <polyline points={s.data.map((v, i) => `${x(x0 + i)},${y(v)}`).join(" ")} fill="none" stroke={s.warna} strokeWidth="2.2" />
                    {s.titik && s.data.map((v, i) => <circle key={i} cx={x(x0 + i)} cy={y(v)} r="3.2" fill={s.warna} stroke="#fff" />)}
                    {catatanAkhir && (() => {
                        const m = Math.max(...s.data), i = s.data.indexOf(m);
                        return s.labelMaks ? <text x={x(x0 + i)} y={y(m) - 8} textAnchor="middle" fill={s.warna} fontWeight="700">{s.labelMaks(m)}</text> : null;
                    })()}
                </g>
            ))}
            {series.map((s, k) => (
                <g key={s.nama} transform={`translate(${P.l + 16} ${P.t - 14 + k * 18})`}>
                    <line x1="0" x2="22" y1="0" y2="0" stroke={s.warna} strokeWidth="2.5" />
                    {s.titik && <circle cx="11" cy="0" r="3.2" fill={s.warna} />}
                    <text x="30" y="4">{s.nama}</text>
                </g>
            ))}
        </Svg>
    );
}

/** Enam panel batang BFS vs DFS, satu skala per panel */
function Batang({ panel }) {
    const W = 780, H = 470, kol = 3, pw = W / kol, ph = (H - 10) / 2;
    return (
        <Svg W={W} H={H}>
            {panel.map((p, k) => {
                const ox = (k % kol) * pw, oy = Math.floor(k / kol) * ph + 6;
                const s = skala(Math.max(p.bfs, p.dfs) * 1.12, 4);
                const L = ox + 52, R = ox + pw - 14, T = oy + 30, B = oy + ph - 34;
                const y = (v) => B - (v / s.top) * (B - T);
                const bw = (R - L) * 0.28;
                return (
                    <g key={p.judul}>
                        <text x={(L + R) / 2} y={oy + 14} textAnchor="middle" fontWeight="700">{p.judul}</text>
                        {s.list.map((v) => (
                            <g key={v}>
                                <line x1={L} x2={R} y1={y(v)} y2={y(v)} stroke={WARNA.grid} />
                                <text x={L - 6} y={y(v) + 4} textAnchor="end" fontSize="10" fill={WARNA.redup}>{fmt(v, s.dec)}</text>
                            </g>
                        ))}
                        {["bfs", "dfs"].map((a, i) => {
                            const cx = L + (R - L) * (i ? 0.72 : 0.28);
                            return (
                                <g key={a}>
                                    <rect x={cx - bw / 2} y={y(p[a])} width={bw} height={B - y(p[a])} fill={WARNA[a]} rx="2" />
                                    <text x={cx} y={y(p[a]) - 6} textAnchor="middle" fontWeight="700">{fmt(p[a], p.dec)}</text>
                                    <text x={cx} y={B + 16} textAnchor="middle" fill={WARNA.redup}>{ALGO[a].nama}</text>
                                </g>
                            );
                        })}
                        <line x1={L} x2={R} y1={B} y2={B} stroke="#9ca3af" />
                    </g>
                );
            })}
        </Svg>
    );
}

/** Plot titik panjang jalur 20 pasangan */
function TitikPasangan({ rows }) {
    const rowH = 19, P = { l: 128, r: 24, t: 40, b: 50 };
    const W = 780, H = P.t + rows.length * rowH + P.b;
    const s = skala(Math.max(...rows.flatMap((r) => [r.bfs_m, r.dfs_m, r.dijkstra_m])) * 1.03, 8);
    const x = (v) => P.l + (v / s.top) * (W - P.l - P.r);
    const yr = (i) => P.t + i * rowH + rowH / 2;
    const leg = [["DFS", "dfs"], ["BFS", "bfs"], ["Dijkstra (optimal)", "opt"]];
    return (
        <Svg W={W} H={H}>
            {s.list.map((v) => (
                <g key={v}>
                    <line x1={x(v)} x2={x(v)} y1={P.t - 4} y2={H - P.b} stroke={WARNA.grid} />
                    <text x={x(v)} y={H - P.b + 18} textAnchor="middle" fill={WARNA.redup}>{fmt(v)}</text>
                </g>
            ))}
            <text x={(P.l + W - P.r) / 2} y={H - 10} textAnchor="middle">Panjang jalur (meter)</text>
            {rows.map((r, i) => (
                <g key={r.no}>
                    <text x={P.l - 8} y={yr(i) + 4} textAnchor="end" fontSize="11">{`P${String(r.no).padStart(2, "0")} ${r.awal}–${r.tujuan}`}</text>
                    <line x1={x(Math.min(r.bfs_m, r.dfs_m, r.dijkstra_m))} x2={x(Math.max(r.bfs_m, r.dfs_m))} y1={yr(i)} y2={yr(i)} stroke="#d1d5db" strokeDasharray="2 3" />
                    <circle cx={x(r.dfs_m)} cy={yr(i)} r="4.2" fill={WARNA.dfs} />
                    <circle cx={x(r.bfs_m)} cy={yr(i)} r="6" fill="none" stroke={WARNA.bfs} strokeWidth="2.4" />
                    <path d={`M${x(r.dijkstra_m)} ${yr(i) - 4}l4 4l-4 4l-4 -4z`} fill={WARNA.opt} />
                </g>
            ))}
            {leg.map(([nama, k], i) => (
                <g key={k} transform={`translate(${P.l + 10 + i * 130} 18)`}>
                    {k === "dfs" && <circle cx="0" cy="0" r="4.2" fill={WARNA.dfs} />}
                    {k === "bfs" && <circle cx="0" cy="0" r="6" fill="none" stroke={WARNA.bfs} strokeWidth="2.4" />}
                    {k === "opt" && <path d="M0 -4l4 4l-4 4l-4 -4z" fill={WARNA.opt} />}
                    <text x="12" y="4">{nama}</text>
                </g>
            ))}
        </Svg>
    );
}

const Cek = ({ ok }) => (ok ? <CheckCircleRounded className="ok" fontSize="small" /> : <CancelRounded className="bad" fontSize="small" />);
const sama = (a, b) => Math.abs(Number(a) - Number(b)) < 0.006;

export default function GrafikBab4({ dataset, reference }) {
    const hasil = useMemo(() => {
        if (!dataset || !reference) return null;
        const g = dataset;
        const s = g.idOf(reference.start), t = g.idOf(reference.goal);
        const dj = dijkstra(g, s, t);
        const rb = bfs(g, s, t, true), rd = dfs(g, s, t, true);
        const utama = { bfs: withPathMetrics(g, rb, dj.panjang_m), dfs: withPathMetrics(g, rd, dj.panjang_m) };
        const frontier = { bfs: Array.from(buildTimeline(g, rb).fsizeAt), dfs: Array.from(buildTimeline(g, rd).fsizeAt) };

        const pasangan = (reference.pasangan_uji || []).map((p) => {
            const a = g.idOf(p.awal), b = g.idOf(p.tujuan);
            const d = dijkstra(g, a, b);
            const B = withPathMetrics(g, bfs(g, a, b)), D = withPathMetrics(g, dfs(g, a, b));
            const web = {
                no: p.no, awal: p.awal, tujuan: p.tujuan,
                bfs_explored: B.explored, dfs_explored: D.explored, bfs_frontier: B.max_frontier, dfs_frontier: D.max_frontier,
                bfs_hop: B.hop, dfs_hop: D.hop, bfs_m: B.panjang_m, dfs_m: D.panjang_m, dijkstra_m: d.panjang_m,
            };
            const kunci = Object.keys(web).filter((k) => !["no", "awal", "tujuan"].includes(k));
            return { ...web, ok: kunci.every((k) => sama(web[k], p[k])) };
        });
        return { utama, frontier, pasangan };
    }, [dataset, reference]);

    if (!hasil) return <div className="tab-body">Memuat…</div>;
    const { utama, frontier, pasangan } = hasil;
    const R = reference, wp = R.waktu_python;
    const semuaOk = pasangan.every((p) => p.ok);

    const panel = [
        { judul: "Simpul dieksplorasi", bfs: utama.bfs.explored, dfs: utama.dfs.explored, dec: 0 },
        { judul: "Frontier maksimum", bfs: utama.bfs.max_frontier, dfs: utama.dfs.max_frontier, dec: 0 },
        { judul: "Estimasi memori (byte)", bfs: utama.bfs.memori_est_byte, dfs: utama.dfs.memori_est_byte, dec: 0 },
        { judul: "Jumlah hop jalur", bfs: utama.bfs.hop, dfs: utama.dfs.hop, dec: 0 },
        { judul: "Panjang jalur (m)", bfs: utama.bfs.panjang_m, dfs: utama.dfs.panjang_m, dec: 2 },
        { judul: "Waktu rata-rata (ms)*", bfs: R.bfs.waktu_ms.rata2, dfs: R.dfs.waktu_ms.rata2, dec: 4 },
    ];

    return (
        <div className="tab-body grafik">
            <p className="intro">
                Grafik BAB IV yang digambar ulang oleh sistem web untuk skenario <b>{R.start} → {R.goal}</b>. Frontier, perbandingan parameter,
                dan 20 pasangan uji <b>dihitung ulang di browser</b> memakai BFS, DFS, dan Dijkstra milik sistem ini, lalu dicocokkan dengan
                hasil implementasi acuan Python. Setiap grafik dapat diunduh sebagai PNG.
            </p>

            {wp && (
                <Gambar judul="Waktu eksekusi BFS dan DFS pada 30 percobaan (Gambar 4.4)" file="waktu-30-percobaan-python"
                    catatan={<>Data hasil pengukuran implementasi acuan <b>Python</b> (perf_counter_ns, 5 pemanasan, 30 percobaan × 1.000 eksekusi), sama dengan Tabel 4.9:
                        rata-rata BFS {fmt(R.bfs.waktu_ms.rata2, 4)} ms dan DFS {fmt(R.dfs.waktu_ms.rata2, 4)} ms. Waktu tidak dihitung ulang di sini karena bergantung
                        pada bahasa dan mesin; pengukuran di browser (JavaScript) dilakukan di tab <b>Uji Waktu</b> dan hasilnya memang berbeda (subbab 4.6.7 dan 4.7.4).</>}>
                    <Garis x0={1} xLabel="Percobaan ke-" yLabel="Waktu per eksekusi (ms)"
                        series={[{ nama: "BFS", warna: WARNA.bfs, data: wp.bfs, titik: true }, { nama: "DFS", warna: WARNA.dfs, data: wp.dfs, titik: true }]}
                        catatanAkhir={false} />
                </Gambar>
            )}

            <Gambar judul="Perubahan ukuran frontier (queue dan stack) pada setiap iterasi (Gambar 4.5)" file="frontier-per-iterasi"
                catatan={<>Dihitung ulang di browser. Maksimum queue BFS = <b>{fmt(utama.bfs.max_frontier)}</b> (acuan {fmt(R.bfs.max_frontier)}),
                    maksimum stack DFS = <b>{fmt(utama.dfs.max_frontier)}</b> (acuan {fmt(R.dfs.max_frontier)}).
                    Grafik yang sama tampil bertahap saat animasi berjalan, di panel <b>Metrik Efisiensi</b> sebelah kanan.</>}>
                <Garis xLabel="Iterasi / langkah" yLabel="Jumlah simpul di frontier"
                    series={[
                        { nama: "BFS - ukuran queue", warna: WARNA.bfs, data: frontier.bfs, labelMaks: (m) => `BFS (queue), maks ${m}` },
                        { nama: "DFS - ukuran stack", warna: WARNA.dfs, data: frontier.dfs, labelMaks: (m) => `DFS (stack), maks ${m}` },
                    ]} />
            </Gambar>

            <Gambar judul="Perbandingan parameter efisiensi BFS dan DFS (Gambar 4.7)" file="perbandingan-parameter"
                catatan={<>Lima panel pertama dihitung ulang di browser. * Waktu rata-rata diambil dari pengukuran Python (Tabel 4.9), sama seperti di naskah.</>}>
                <Batang panel={panel} />
            </Gambar>

            {pasangan.length > 0 && (
                <>
                    <Gambar judul="Panjang jalur BFS, DFS, dan Dijkstra pada 20 pasangan uji (Gambar 4.8)" file="pasangan-uji-20"
                        catatan={<>Dua puluh pasangan yang sama dengan Tabel 4.13 (dipilih acak dengan seed 2026). Semua panjang jalur dihitung ulang di browser.</>}>
                        <TitikPasangan rows={pasangan} />
                    </Gambar>
                    <h3>Data 20 pasangan uji (Tabel 4.13), hasil hitung sistem web</h3>
                    <div className="table-wrap">
                        <table className="data">
                            <thead>
                                <tr>
                                    <th>No</th><th>Awal → Tujuan</th><th>Eksplorasi BFS</th><th>Eksplorasi DFS</th><th>Hop BFS</th><th>Hop DFS</th>
                                    <th>BFS (m)</th><th>DFS (m)</th><th>Dijkstra (m)</th><th>Sama dgn acuan</th>
                                </tr>
                            </thead>
                            <tbody>
                                {pasangan.map((p) => (
                                    <tr key={p.no}>
                                        <td>P{String(p.no).padStart(2, "0")}</td><td>{p.awal} → {p.tujuan}</td>
                                        <td className="num">{fmt(p.bfs_explored)}</td><td className="num">{fmt(p.dfs_explored)}</td>
                                        <td className="num">{fmt(p.bfs_hop)}</td><td className="num">{fmt(p.dfs_hop)}</td>
                                        <td className="num">{fmt(p.bfs_m, 2)}</td><td className="num">{fmt(p.dfs_m, 2)}</td><td className="num">{fmt(p.dijkstra_m, 2)}</td>
                                        <td><Cek ok={p.ok} /></td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    <p className="note">{semuaOk ? "Seluruh 20 pasangan identik dengan hasil implementasi acuan Python." : "Ada pasangan yang berbeda dari hasil acuan Python."}</p>
                </>
            )}
        </div>
    );
}
