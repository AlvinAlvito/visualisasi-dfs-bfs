/**
 * Struktur graf ringkas berbasis indeks:
 *   n, label[i], lat[i], lon[i], adj[i] (Int32Array, terurut menaik menurut nomor label), adjW[i] (meter)
 */

export function haversine(lat1, lon1, lat2, lon2) {
    const R = 6371000;
    const toRad = (d) => (d * Math.PI) / 180;
    const p1 = toRad(lat1), p2 = toRad(lat2);
    const dp = p2 - p1, dl = toRad(lon2 - lon1);
    const a = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
    return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

const labelNum = (l) => Number(String(l).replace(/\D/g, "")) || 0;

/**
 * @param {{label:string, lat:number, lon:number}[]} nodes
 * @param {{a:string, b:string, w?:number}[]} edges  (a/b = label)
 */
function build(nodes, edges, meta = {}) {
    const n = nodes.length;
    const index = new Map(nodes.map((d, i) => [d.label, i]));
    const label = nodes.map((d) => d.label);
    const lat = Float64Array.from(nodes, (d) => d.lat);
    const lon = Float64Array.from(nodes, (d) => d.lon);
    const nb = Array.from({ length: n }, () => new Map()); // tetangga -> bobot

    let E = 0;
    for (const e of edges) {
        const a = index.get(e.a), b = index.get(e.b);
        if (a === undefined || b === undefined || a === b || nb[a].has(b)) continue;
        const w = e.w ?? haversine(lat[a], lon[a], lat[b], lon[b]);
        nb[a].set(b, w);
        nb[b].set(a, w);
        E++;
    }

    const adj = [], adjW = [];
    for (let i = 0; i < n; i++) {
        const sorted = [...nb[i].keys()].sort((x, y) => labelNum(label[x]) - labelNum(label[y]));
        adj.push(Int32Array.from(sorted));
        adjW.push(Float64Array.from(sorted, (j) => nb[i].get(j)));
    }

    const edgeList = [];
    for (let i = 0; i < n; i++) for (const j of adj[i]) if (i < j) edgeList.push([i, j]);

    return {
        n, E, label, lat, lon, adj, adjW, index, edgeList, ...meta,
        idOf: (lab) => index.get(lab),
        weight(i, j) {
            const k = adj[i].indexOf(j);
            return k === -1 ? NaN : adjW[i][k];
        },
        nearest(latQ, lonQ, allowed = null) {
            let best = -1, bd = Infinity;
            for (let i = 0; i < n; i++) {
                if (allowed && !allowed[i]) continue;
                const d = haversine(latQ, lonQ, lat[i], lon[i]);
                if (d < bd) { bd = d; best = i; }
            }
            return best;
        },
        /** penanda simpul yang terhubung dengan s (komponen yang sama) */
        component(s) {
            const seen = new Uint8Array(n), q = [s];
            seen[s] = 1;
            for (let h = 0; h < q.length; h++) for (const v of adj[q[h]]) if (!seen[v]) { seen[v] = 1; q.push(v); }
            return seen;
        },
        /** penanda simpul pada komponen terhubung terbesar (data OSM yang terpotong area sering terpecah) */
        largestComponent() {
            const comp = new Int32Array(n).fill(-1), size = [];
            for (let s = 0; s < n; s++) {
                if (comp[s] !== -1) continue;
                const id = size.length, q = [s];
                comp[s] = id;
                for (let h = 0; h < q.length; h++) for (const v of adj[q[h]]) if (comp[v] === -1) { comp[v] = id; q.push(v); }
                size.push(q.length);
            }
            const best = size.indexOf(Math.max(...size));
            return Uint8Array.from(comp, (c) => (c === best ? 1 : 0));
        },
        bounds() {
            let a = Infinity, b = -Infinity, c = Infinity, d = -Infinity;
            for (let i = 0; i < n; i++) { a = Math.min(a, lon[i]); b = Math.max(b, lon[i]); c = Math.min(c, lat[i]); d = Math.max(d, lat[i]); }
            return [[a, c], [b, d]];
        },
    };
}

/** Dataset penelitian (graph.json hasil ekstraksi skripsi Alvito, 171 simpul / 223 sisi). */
export function fromDataset(json) {
    const nodes = json.nodes.map((d) => ({ label: d.id, lat: d.lat, lon: d.lon }));
    return build(nodes, json.edges, { sumber: "dataset", start: json.start, goal: json.goal, bbox: json.bbox, info: json.sumber });
}

/**
 * Data Overpass (mode peta bebas). Label V1..Vn diberikan dengan urutan "baca peta"
 * (utara -> selatan, barat -> timur) seperti pelabelan pada dataset penelitian,
 * sehingga aturan "tetangga terurut menaik berdasarkan label" tetap berlaku.
 */
export function fromOverpass(data) {
    const pts = new Map();
    for (const el of data.elements) if (el.type === "node") pts.set(el.id, el);
    const used = new Set(), raw = [];
    for (const el of data.elements) {
        if (el.type !== "way" || !el.nodes) continue;
        for (let i = 0; i + 1 < el.nodes.length; i++) {
            const a = el.nodes[i], b = el.nodes[i + 1];
            if (!pts.has(a) || !pts.has(b)) continue;
            raw.push([a, b]); used.add(a); used.add(b);
        }
    }
    const ordered = [...used].map((id) => pts.get(id))
        .sort((p, q) => (q.lat - p.lat) || (p.lon - q.lon));
    const lab = new Map(ordered.map((p, i) => [p.id, `V${i + 1}`]));
    const nodes = ordered.map((p) => ({ label: lab.get(p.id), lat: p.lat, lon: p.lon }));
    const edges = raw.map(([a, b]) => ({ a: lab.get(a), b: lab.get(b) }));
    return build(nodes, edges, { sumber: "osm" });
}
