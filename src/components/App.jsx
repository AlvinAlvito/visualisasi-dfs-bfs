import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { WebMercatorViewport } from "@deck.gl/core";
import { ThemeProvider, createTheme } from "@mui/material/styles";
import CssBaseline from "@mui/material/CssBaseline";
import { Snackbar, Alert, CircularProgress } from "@mui/material";
import MapCanvas from "./MapCanvas";
import ControlPanel from "./ControlPanel";
import MetricsPanel from "./MetricsPanel";
import DataDrawer from "./DataDrawer";
import Legend from "./Legend";
import { fromDataset, haversine } from "../lib/graph";
import { bfs, dfs, dijkstra, withPathMetrics } from "../lib/search";
import { buildTimeline } from "../lib/timeline";
import { fetchGraphAround } from "../services/osm";
import { api } from "../services/api";
import { DATASET_VIEW } from "../config";
import { perangkat } from "../lib/format";

const theme = createTheme({
    palette: {
        mode: "dark",
        primary: { main: "#4c9bff" },
        secondary: { main: "#ff8a4c" },
        background: { default: "#070914", paper: "#11142a" },
    },
    shape: { borderRadius: 12 },
    typography: { fontFamily: "'Plus Jakarta Sans', 'Segoe UI', sans-serif", button: { textTransform: "none", fontWeight: 600 } },
});

const FN = { bfs, dfs };

/** Waktu satu eksekusi (ms) tanpa animasi: rata-rata dari banyak pengulangan selama +/-40 ms */
function quickTime(fn, g, s, t) {
    for (let i = 0; i < 20; i++) fn(g, s, t);
    let reps = 0;
    const t0 = performance.now();
    do { fn(g, s, t); reps++; } while (performance.now() - t0 < 40 && reps < 20000);
    return (performance.now() - t0) / reps;
}

function circle(lat, lon, km, n = 72) {
    const dx = km / (111.32 * Math.cos((lat * Math.PI) / 180)), dy = km / 110.574;
    return Array.from({ length: n + 1 }, (_, i) => {
        const a = (i / n) * 2 * Math.PI;
        return [lon + dx * Math.cos(a), lat + dy * Math.sin(a)];
    });
}

export default function App() {
    const [mode, setMode] = useState("dataset");
    const [dataset, setDataset] = useState(null);
    const [reference, setReference] = useState(null);
    const [graph, setGraph] = useState(null);
    const [start, setStart] = useState(-1);
    const [goal, setGoal] = useState(-1);
    const [view, setView] = useState("compare");
    const [runs, setRuns] = useState(null);
    const [step, setStep] = useState(0);
    const [playing, setPlaying] = useState(false);
    const [speed, setSpeed] = useState(10);
    const [opts, setOpts] = useState({ labels: false, optimal: false, autosave: true });
    const [clickTarget, setClickTarget] = useState("start");
    const [radiusKm, setRadiusKm] = useState(0.8);
    const [radiusPolygon, setRadiusPolygon] = useState(null);
    const [loading, setLoading] = useState(false);
    const [viewState, setViewState] = useState(DATASET_VIEW);
    const [health, setHealth] = useState({ api: false, db: false });
    const [snack, setSnack] = useState(null);
    const [drawer, setDrawer] = useState(false);
    const [refreshKey, setRefreshKey] = useState(0);
    const [panelOpen, setPanelOpen] = useState({ left: true, right: true });

    const say = (message, severity = "info") => setSnack({ message, severity, key: Date.now() });

    /* ---------------------------------------------------- ukuran area peta & zoom otomatis */
    const mapsRef = useRef(null);
    const [mapSize, setMapSize] = useState({ w: 800, h: 800 });
    useLayoutEffect(() => {
        const el = mapsRef.current;
        if (!el) return;
        const ro = new ResizeObserver(() => setMapSize({ w: el.clientWidth, h: el.clientHeight }));
        ro.observe(el);
        return () => ro.disconnect();
    }, []);

    /* ---------------------------------------------------- muat dataset & acuan */
    useEffect(() => {
        Promise.all([fetch("./data/graph.json").then((r) => r.json()), fetch("./data/reference.json").then((r) => r.json())])
            .then(([gj, ref]) => {
                const g = fromDataset(gj);
                setDataset(g); setGraph(g); setReference(ref);
                setStart(g.idOf(gj.start)); setGoal(g.idOf(gj.goal));
            })
            .catch((e) => say("Gagal memuat dataset: " + e.message, "error"));
    }, []);

    /* ---------------------------------------------------- status backend */
    useEffect(() => {
        const cek = () => api.health().then((h) => setHealth({ api: true, db: h.db, pesan: h.pesan }))
            .catch(() => setHealth({ api: false, db: false, pesan: "backend tidak berjalan" }));
        cek();
        const id = setInterval(cek, 8000);
        return () => clearInterval(id);
    }, []);

    const resetRun = useCallback(() => { setRuns(null); setStep(0); setPlaying(false); }, []);

    /* ---------------------------------------------------- mode */
    function changeMode(m) {
        if (m === mode) return;
        resetRun();
        setMode(m);
        setRadiusPolygon(null);
        if (m === "dataset" && dataset) {
            setGraph(dataset);
            setStart(dataset.idOf("V105")); setGoal(dataset.idOf("V58"));
            setViewState({ ...DATASET_VIEW });
            setClickTarget("start");
        } else {
            setGraph(null); setStart(-1); setGoal(-1);
            setClickTarget("start");
            setViewState((v) => ({ ...v, zoom: 14.5 }));
            say("Mode Peta Bebas: klik kiri di peta untuk memuat jalan OSM & menaruh titik awal.", "info");
        }
    }

    function resetDatasetPoints() {
        if (!dataset) return;
        resetRun();
        setStart(dataset.idOf("V105")); setGoal(dataset.idOf("V58"));
    }

    /* ---------------------------------------------------- klik peta */
    async function onMapClick(info, event) {
        if (!info?.coordinate || loading) return;
        if (playing) return;
        const [lon, lat] = info.coordinate;
        const right = event?.rightButton || event?.srcEvent?.button === 2;
        const target = right ? "goal" : clickTarget;

        if (mode === "osm" && target === "start") {
            setLoading(true);
            resetRun();
            try {
                const g = await fetchGraphAround(lat, lon, radiusKm);
                const s = g.nearest(lat, lon, g.largestComponent());
                setGraph(g); setStart(s); setGoal(-1);
                setRadiusPolygon(circle(lat, lon, radiusKm));
                setClickTarget("goal");
                say(`Graf OSM dimuat: ${g.n.toLocaleString("id-ID")} simpul, ${g.E.toLocaleString("id-ID")} sisi. Sekarang tentukan titik tujuan.`, "success");
            } catch (e) {
                say("Gagal mengambil data OSM: " + e.message, "error");
            } finally {
                setLoading(false);
            }
            return;
        }
        if (!graph) return;
        const allowed = target === "goal" && start >= 0 ? graph.component(start) : null;
        const i = graph.nearest(lat, lon, allowed);
        if (i < 0) return;
        const jarak = haversine(lat, lon, graph.lat[i], graph.lon[i]);
        if (jarak > (mode === "dataset" ? 120 : 250)) {
            say(mode === "dataset" ? "Klik lebih dekat ke jaringan jalan dataset." : "Titik di luar area graf, klik di dalam lingkaran.", "warning");
            return;
        }
        resetRun();
        if (target === "goal") {
            if (i === start) return say("Titik tujuan tidak boleh sama dengan titik awal.", "warning");
            setGoal(i);
        } else {
            if (i === goal) setGoal(-1);
            setStart(i);
            if (mode === "dataset") setClickTarget("goal");
        }
    }

    /* ---------------------------------------------------- jalankan */
    async function jalankan() {
        if (!graph || start < 0 || goal < 0) return say("Tentukan titik awal dan titik tujuan terlebih dahulu.", "warning");
        const dj = dijkstra(graph, start, goal);
        const isRefPair = mode === "dataset" && reference
            && graph.label[start] === reference.start && graph.label[goal] === reference.goal;
        const out = { dijkstra: dj };
        for (const a of ["bfs", "dfs"]) {
            const run = FN[a](graph, start, goal, true);
            const m = withPathMetrics(graph, FN[a](graph, start, goal), dj.panjang_m);
            m.waktu_ms = quickTime(FN[a], graph, start, goal);
            if (isRefPair) {
                const r = reference[a];
                m.valid_acuan = m.explored === r.explored && m.max_frontier === r.max_frontier
                    && m.memori_est_byte === r.memori_est_byte && m.hop === r.hop
                    && m.panjang_m === r.panjang_m && JSON.stringify(m.jalur) === JSON.stringify(r.path);
            } else m.valid_acuan = null;
            out[a] = { run, tl: buildTimeline(graph, run), m };
        }
        setRuns(out);
        setStep(0);
        setPlaying(true);
        if (!out.bfs.m.found) say("Tidak ada jalur antara kedua titik.", "warning");

        if (opts.autosave) {
            if (!health.db) return say("Hasil tidak disimpan: database belum terhubung (jalankan backend).", "warning");
            const algos = view === "compare" ? ["bfs", "dfs"] : [view];
            try {
                const ids = [];
                for (const a of algos) {
                    const m = out[a].m;
                    const r = await api.simpanPercobaan({
                        algoritma: a, sumber_graf: mode, simpul_awal: graph.label[start], simpul_tujuan: graph.label[goal],
                        jumlah_simpul: graph.n, jumlah_sisi: graph.E, ditemukan: m.found,
                        simpul_dieksplorasi: m.explored, simpul_visited: m.visited, iterasi: m.iterasi, backtrack: m.backtrack,
                        frontier_maks: m.max_frontier, entri_maks: m.max_store, memori_est_byte: m.memori_est_byte,
                        jumlah_hop: m.hop, simpul_jalur: m.simpul_jalur, panjang_jalur_m: m.panjang_m,
                        panjang_optimal_m: dj.panjang_m, rasio_optimal: m.rasio_optimal, waktu_ms: m.waktu_ms,
                        jalur: m.jalur, valid_acuan: m.valid_acuan, perangkat: perangkat(),
                    });
                    ids.push(`${a.toUpperCase()} #${r.id}`);
                }
                say(`Hasil tersimpan ke MySQL: ${ids.join(", ")}`, "success");
                setRefreshKey((k) => k + 1);
            } catch (e) {
                say("Gagal menyimpan ke database: " + e.message, "error");
            }
        }
    }

    /* ---------------------------------------------------- animasi */
    const shown = view === "compare" ? ["bfs", "dfs"] : [view];
    const total = runs ? Math.max(...shown.map((a) => runs[a].tl.total)) : 0;
    const raf = useRef();
    useEffect(() => {
        if (!playing || !runs) return;
        let last = performance.now(), acc = 0;
        const tick = (now) => {
            acc += ((now - last) / 1000) * speed;
            last = now;
            if (acc >= 1) {
                const inc = Math.floor(acc);
                acc -= inc;
                setStep((s) => {
                    const n = Math.min(s + inc, total);
                    if (n >= total) setPlaying(false);
                    return n;
                });
            }
            raf.current = requestAnimationFrame(tick);
        };
        raf.current = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(raf.current);
    }, [playing, runs, speed, total]);

    function togglePlay() {
        if (!runs) return jalankan();
        if (step >= total) { setStep(0); setPlaying(true); return; }
        setPlaying((p) => !p);
    }

    /* ---------------------------------------------------- keyboard */
    useEffect(() => {
        const h = (e) => {
            const tg = e.target;
            const isText = tg.tagName === "TEXTAREA" || (tg.tagName === "INPUT" && !["range", "checkbox"].includes(tg.type));
            const isRange = tg.tagName === "INPUT" && tg.type === "range"; // panah ditangani slider sendiri
            if (isText || drawer) return;
            if (e.code === "Space") { e.preventDefault(); togglePlay(); }
            else if (e.code === "ArrowRight" && runs && !isRange) { setPlaying(false); setStep((s) => Math.min(s + 1, total)); }
            else if (e.code === "ArrowLeft" && runs && !isRange) { setPlaying(false); setStep((s) => Math.max(s - 1, 0)); }
            else if (e.code === "KeyR") resetRun();
            else if (e.code === "KeyL") setOpts((o) => ({ ...o, labels: !o.labels }));
        };
        window.addEventListener("keydown", h);
        return () => window.removeEventListener("keydown", h);
    });

    // sesuaikan zoom agar seluruh graf terlihat pada setiap kanvas peta
    useEffect(() => {
        if (!graph || (mode === "osm" && !radiusPolygon)) return;
        const h = view === "compare" ? mapSize.h / 2 : mapSize.h;
        if (mapSize.w < 50 || h < 50) return;
        try {
            const vp = new WebMercatorViewport({ width: mapSize.w, height: h });
            const { longitude, latitude, zoom } = vp.fitBounds(graph.bounds(), { padding: Math.min(view === "compare" ? 26 : 48, h / 8) });
            setViewState((v) => ({ ...v, longitude, latitude, zoom: Math.min(zoom, 18) }));
        } catch { /* ukuran belum siap */ }
    }, [graph, view, mapSize.w, mapSize.h, mode, radiusPolygon]);

    const optimalPath = useMemo(() => runs?.dijkstra?.path ?? (graph && start >= 0 && goal >= 0 && opts.optimal ? dijkstra(graph, start, goal).path : null),
        [runs, graph, start, goal, opts.optimal]);

    const common = {
        graph, step, start, goal, viewState, onViewStateChange: setViewState, onClick: onMapClick,
        showLabels: opts.labels, optimalPath, showOptimal: opts.optimal, radiusPolygon,
    };

    return (
        <ThemeProvider theme={theme}>
            <CssBaseline />
            <div ref={mapsRef} className={`maps ${view === "compare" ? "split" : ""}`}
                style={{ left: panelOpen.left ? 372 : 0, right: panelOpen.right ? 392 : 0 }}>
                {shown.map((a) => (
                    <MapCanvas key={a} {...common} algo={a}
                        run={runs?.[a].run} tl={runs?.[a].tl}
                        title={view === "compare" ? `${a.toUpperCase()} · ${a === "bfs" ? "Breadth First Search" : "Depth First Search"}` : null} />
                ))}
                <Legend view={view} />
            </div>

            <ControlPanel
                open={panelOpen.left} setOpen={(v) => setPanelOpen((p) => ({ ...p, left: v }))}
                mode={mode} changeMode={changeMode} graph={graph} start={start} goal={goal}
                view={view} setView={(v) => { setView(v); }} speed={speed} setSpeed={setSpeed}
                opts={opts} setOpts={setOpts} clickTarget={clickTarget} setClickTarget={setClickTarget}
                radiusKm={radiusKm} setRadiusKm={setRadiusKm} resetDatasetPoints={resetDatasetPoints}
                runs={runs} playing={playing} step={step} total={total} setStep={(s) => { setPlaying(false); setStep(s); }}
                togglePlay={togglePlay} jalankan={jalankan} resetRun={resetRun}
                health={health} openDrawer={() => setDrawer(true)}
            />
            <MetricsPanel
                open={panelOpen.right} setOpen={(v) => setPanelOpen((p) => ({ ...p, right: v }))}
                runs={runs} shown={shown} step={step} graph={graph}
            />
            <DataDrawer
                open={drawer} onClose={() => setDrawer(false)} refreshKey={refreshKey} health={health}
                dataset={dataset} reference={reference} graph={graph} start={start} goal={goal} mode={mode} say={say}
            />

            {loading && (
                <div className="loading"><CircularProgress size={28} /> <span>Mengambil data OpenStreetMap…</span></div>
            )}
            <Snackbar key={snack?.key} open={!!snack} autoHideDuration={4500} onClose={(_, reason) => { if (reason !== "clickaway") setSnack(null); }}
                anchorOrigin={{ vertical: "bottom", horizontal: "center" }}>
                {snack ? <Alert severity={snack.severity} variant="filled" onClose={() => setSnack(null)}>{snack.message}</Alert> : <span />}
            </Snackbar>
        </ThemeProvider>
    );
}
