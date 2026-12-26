import { Button, IconButton, Slider, Switch, Tooltip, ToggleButton, ToggleButtonGroup } from "@mui/material";
import {
    PlayArrowRounded, PauseRounded, ReplayRounded, SkipNextRounded, SkipPreviousRounded,
    StorageRounded, ChevronLeftRounded, TuneRounded, PlaceRounded, FlagRounded, RestartAltRounded,
} from "@mui/icons-material";
import { fmt } from "../lib/format";

export default function ControlPanel({
    open, setOpen, mode, changeMode, graph, start, goal, view, setView, speed, setSpeed, opts, setOpts,
    clickTarget, setClickTarget, radiusKm, setRadiusKm, resetDatasetPoints, runs, playing, step, total,
    setStep, togglePlay, jalankan, resetRun, health, openDrawer,
}) {
    if (!open) {
        return (
            <div className="panel-tab left">
                <Tooltip title="Buka panel kontrol" placement="right">
                    <IconButton onClick={() => setOpen(true)}><TuneRounded /></IconButton>
                </Tooltip>
            </div>
        );
    }
    const ready = graph && start >= 0 && goal >= 0;
    const L = (i) => (graph && i >= 0 ? graph.label[i] : "—");

    return (
        <aside className="panel left glass">
            <header className="brand">
                <div className="logo">
                    <span className="b">B</span><span className="d">D</span>
                </div>
                <div className="brand-text">
                    <h1>Visualisasi BFS &amp; DFS</h1>
                    <p>Perbandingan efisiensi pencarian rute pada graf jalan OpenStreetMap</p>
                </div>
                <IconButton size="small" className="collapse" onClick={() => setOpen(false)}><ChevronLeftRounded /></IconButton>
            </header>

            <div className="status-row">
                <span className={`pill ${health.api ? "ok" : "bad"}`}><i /> API</span>
                <span className={`pill ${health.db ? "ok" : "bad"}`}><i /> MySQL</span>
                <Button size="small" startIcon={<StorageRounded />} onClick={openDrawer} className="db-btn">Data &amp; Uji</Button>
            </div>

            <section>
                <h2>Sumber graf</h2>
                <ToggleButtonGroup exclusive fullWidth size="small" value={mode} onChange={(_, v) => v && changeMode(v)}>
                    <ToggleButton value="dataset">Dataset Penelitian</ToggleButton>
                    <ToggleButton value="osm">Peta Bebas (OSM)</ToggleButton>
                </ToggleButtonGroup>
                {mode === "dataset" ? (
                    <p className="hint">Kec. Medan Baru, Kota Medan · {graph ? `${fmt(graph.n)} simpul · ${fmt(graph.E)} sisi` : "memuat…"} · sumber: Alvito &amp; Ikhsan (2025)</p>
                ) : (
                    <>
                        <p className="hint">{graph ? `${fmt(graph.n)} simpul · ${fmt(graph.E)} sisi (Overpass API)` : "Klik kiri di peta untuk memuat jalan di sekitar titik."}</p>
                        <div className="slider-row">
                            <span>Radius area</span>
                            <Slider size="small" min={0.3} max={2.5} step={0.1} value={radiusKm}
                                onChange={(_, v) => setRadiusKm(v)} valueLabelDisplay="auto" valueLabelFormat={(v) => `${fmt(v, 1)} km`} />
                            <b>{fmt(radiusKm, 1)} km</b>
                        </div>
                    </>
                )}
            </section>

            <section>
                <h2>Titik pengujian</h2>
                <div className="points">
                    <button className={`point start ${clickTarget === "start" ? "active" : ""}`} onClick={() => setClickTarget("start")}>
                        <PlaceRounded /> <span><small>Titik awal</small><b>{L(start)}</b></span>
                    </button>
                    <button className={`point goal ${clickTarget === "goal" ? "active" : ""}`} onClick={() => setClickTarget("goal")}>
                        <FlagRounded /> <span><small>Titik tujuan</small><b>{L(goal)}</b></span>
                    </button>
                </div>
                <p className="hint">Klik kiri menaruh <b>{clickTarget === "start" ? "titik awal" : "titik tujuan"}</b> · klik kanan selalu menaruh titik tujuan.</p>
                {mode === "dataset" && (
                    <Button size="small" startIcon={<RestartAltRounded />} onClick={resetDatasetPoints} className="link-btn">
                        Kembalikan ke skenario skripsi (V105 → V58)
                    </Button>
                )}
            </section>

            <section>
                <h2>Algoritma</h2>
                <ToggleButtonGroup exclusive fullWidth size="small" value={view} onChange={(_, v) => v && setView(v)} className="algo-toggle">
                    <ToggleButton value="bfs" className="t-bfs">BFS</ToggleButton>
                    <ToggleButton value="dfs" className="t-dfs">DFS</ToggleButton>
                    <ToggleButton value="compare">Bandingkan</ToggleButton>
                </ToggleButtonGroup>
                <div className="slider-row">
                    <span>Kecepatan</span>
                    <Slider size="small" min={1} max={200} value={speed} onChange={(_, v) => setSpeed(v)} />
                    <b>{speed} langkah/dtk</b>
                </div>
                <div className="switches">
                    <label><Switch size="small" checked={opts.labels} onChange={(e) => setOpts({ ...opts, labels: e.target.checked })} /> Label simpul (V1…)</label>
                    <label><Switch size="small" checked={opts.optimal} onChange={(e) => setOpts({ ...opts, optimal: e.target.checked })} /> Jalur optimal (Dijkstra, acuan)</label>
                    <label><Switch size="small" checked={opts.autosave} onChange={(e) => setOpts({ ...opts, autosave: e.target.checked })} /> Simpan hasil ke database</label>
                </div>
            </section>

            <section className="player">
                <div className="buttons">
                    <Button variant="contained" disableElevation disabled={!ready} onClick={runs ? togglePlay : jalankan}
                        startIcon={playing ? <PauseRounded /> : <PlayArrowRounded />} className="play">
                        {!runs ? "Jalankan" : playing ? "Jeda" : step >= total ? "Putar ulang" : "Lanjut"}
                    </Button>
                    <Tooltip title="Langkah mundur (←)"><span><IconButton disabled={!runs || step === 0} onClick={() => setStep(Math.max(step - 1, 0))}><SkipPreviousRounded /></IconButton></span></Tooltip>
                    <Tooltip title="Langkah maju (→)"><span><IconButton disabled={!runs || step >= total} onClick={() => setStep(Math.min(step + 1, total))}><SkipNextRounded /></IconButton></span></Tooltip>
                    <Tooltip title="Reset (R)"><span><IconButton disabled={!runs} onClick={resetRun}><ReplayRounded /></IconButton></span></Tooltip>
                </div>
                <Slider size="small" disabled={!runs} min={0} max={total || 1} value={step} onChange={(_, v) => setStep(v)} className="timeline" />
                <div className="timeline-meta">
                    <span>Langkah {fmt(step)} / {fmt(total)}</span>
                    <span>Spasi: putar · ←/→: langkah · L: label</span>
                </div>
            </section>
        </aside>
    );
}
