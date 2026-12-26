/**
 * Uji kesetaraan: implementasi JavaScript (dipakai web) vs implementasi acuan Python (BAB IV).
 * Jalankan: npm run test:algo
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { fromDataset } from "../src/lib/graph.js";
import { bfs, dfs, dijkstra, withPathMetrics, validPath } from "../src/lib/search.js";

const here = dirname(fileURLToPath(import.meta.url));
const data = (f) => JSON.parse(readFileSync(join(here, "..", "public", "data", f), "utf8"));
const g = fromDataset(data("graph.json"));
const ref = data("reference.json");
const s = g.idOf(ref.start), t = g.idOf(ref.goal);

const dj = dijkstra(g, s, t);
let gagal = 0;
const cek = (nama, a, b) => {
    const ok = JSON.stringify(a) === JSON.stringify(b);
    if (!ok) gagal++;
    console.log(`${ok ? "  OK " : " BEDA"}  ${nama.padEnd(28)} web=${JSON.stringify(a)}  acuan=${JSON.stringify(b)}`);
};

console.log(`Graf: ${g.n} simpul, ${g.E} sisi | ${ref.start} -> ${ref.goal}`);
cek("Dijkstra panjang (m)", dj.panjang_m, ref.dijkstra.panjang_m);
for (const [nama, fn] of [["bfs", bfs], ["dfs", dfs]]) {
    const r = withPathMetrics(g, fn(g, s, t), dj.panjang_m);
    const a = ref[nama];
    console.log(`\n[${nama.toUpperCase()}]  jalur valid: ${validPath(g, r.path, s, t)}`);
    for (const k of ["explored", "visited", "iterasi", "backtrack", "max_frontier", "max_store",
        "memori_est_byte", "hop", "simpul_jalur", "panjang_m"]) cek(k, r[k], a[k]);
    cek("jalur", r.jalur, a.path);
    // jejak animasi harus konsisten dengan hasil tanpa jejak
    const tr = fn(g, s, t, true);
    cek("jumlah langkah jejak", tr.steps.length, a.iterasi);
}
console.log(gagal ? `\n${gagal} perbedaan ditemukan.` : "\nSemua hasil IDENTIK dengan implementasi acuan BAB IV.");
process.exit(gagal ? 1 : 0);
