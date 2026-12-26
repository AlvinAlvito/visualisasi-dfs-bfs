import { ALGO, OPTIMAL } from "../config";

export default function Legend({ view }) {
    const c = view === "dfs" ? ALGO.dfs.hex : ALGO.bfs.hex;
    const items = [
        { k: "start", t: "Titik awal" },
        { k: "goal", t: "Titik tujuan" },
        { k: "unseen", t: "Belum dikunjungi" },
        { k: "frontier", t: view === "dfs" ? "Simpul di stack" : "Frontier (queue)" },
        { k: "explored", t: "Dieksplorasi" },
        ...(view !== "bfs" ? [{ k: "back", t: "Backtrack (DFS)" }] : []),
        { k: "current", t: "Simpul aktif" },
        { k: "route", t: "Jalur hasil" },
        { k: "optimal", t: "Jalur optimal" },
    ];
    return (
        <div className="legend glass" style={{ "--c": c, "--opt": OPTIMAL.hex }}>
            {items.map((i) => <span key={i.k} className={`lg ${i.k}`}><i />{i.t}</span>)}
        </div>
    );
}
