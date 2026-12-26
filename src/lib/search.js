/**
 * Mesin pencarian BFS, DFS, dan Dijkstra (acuan).
 *
 * Aturan identik dengan implementasi acuan Python (bab4-5/scripts/02_bfs_dfs.py):
 *  - graf tak berarah & tak berbobot saat pengambilan keputusan
 *  - tetangga terurut menaik berdasarkan nomor label (dibentuk di graph.js)
 *  - BFS : queue FIFO, simpul ditandai saat masuk queue, uji tujuan saat dequeue
 *  - DFS : stack = jalur aktif, maju ke tetangga terkecil yang belum dikunjungi,
 *          backtrack jika buntu, berhenti saat puncak stack = tujuan
 *  - Memori estimasi M_est = 8 byte x maks(|Visited| + |Parent| + |Frontier|)
 *
 * File ini murni JavaScript (tanpa React) agar bisa diuji di Node.js.
 */

export const BYTE_PER_ENTRI = 8;
const PREVIEW = 14; // jumlah isi frontier yang disimpan per langkah untuk ditampilkan

/* --------------------------------------------------------------- BFS */
export function bfs(g, s, t, trace = false) {
    const n = g.n;
    const visited = new Uint8Array(n);
    const parent = new Int32Array(n).fill(-1);
    const queue = new Int32Array(n);
    let head = 0, tail = 0;
    queue[tail++] = s;
    visited[s] = 1;
    let nVisited = 1, explored = 0, maxF = 1, maxStore = 0, found = false;

    // data jejak untuk animasi
    let steps, disc, exp, level;
    if (trace) {
        steps = [];
        disc = new Int32Array(n).fill(-1);
        exp = new Int32Array(n).fill(-1);
        level = new Int32Array(n).fill(-1);
        disc[s] = 0;
        level[s] = 0;
    }

    while (head < tail) {
        const u = queue[head++];
        explored++;
        if (trace) exp[u] = explored;
        if (u === t) {
            found = true;
            if (trace) steps.push({ cur: u, action: "goal", level: level[u], added: [], fsize: tail - head, fprev: preview(queue, head, tail) });
            break;
        }
        const added = trace ? [] : null;
        const nb = g.adj[u];
        for (let k = 0; k < nb.length; k++) {
            const v = nb[k];
            if (!visited[v]) {
                visited[v] = 1;
                nVisited++;
                parent[v] = u;
                queue[tail++] = v;
                if (trace) { added.push(v); disc[v] = explored; level[v] = level[u] + 1; }
            }
        }
        const f = tail - head;
        if (f > maxF) maxF = f;
        const store = 2 * nVisited + f; // |Visited| + |Parent| + |Queue|
        if (store > maxStore) maxStore = store;
        if (trace) steps.push({ cur: u, action: "expand", level: level[u], added, fsize: f, fprev: preview(queue, head, tail) });
    }

    const path = found ? rebuild(parent, t) : [];
    const res = {
        algoritma: "bfs", found, path, explored, visited: nVisited, iterasi: explored, backtrack: 0,
        max_frontier: maxF, max_store: maxStore, memori_est_byte: maxStore * BYTE_PER_ENTRI,
    };
    if (trace) Object.assign(res, { steps, disc, exp, level, parent });
    return res;
}

/* --------------------------------------------------------------- DFS */
export function dfs(g, s, t, trace = false) {
    const n = g.n;
    const visited = new Uint8Array(n);
    const parent = new Int32Array(n).fill(-1);
    const stack = new Int32Array(n);
    const pos = new Int32Array(n); // posisi iterator tetangga tiap simpul (setara call stack rekursif)
    let top = 0;
    stack[top++] = s;
    visited[s] = 1;
    let nVisited = 1, langkah = 0, back = 0, maxF = 1, maxStore = 0, found = false;

    let steps, disc, pop;
    if (trace) {
        steps = [];
        disc = new Int32Array(n).fill(-1);
        pop = new Int32Array(n).fill(-1);
        disc[s] = 0;
    }

    while (top > 0) {
        const u = stack[top - 1];
        langkah++;
        if (u === t) {
            found = true;
            if (trace) steps.push({ cur: u, action: "goal", added: [], fsize: top, fprev: previewStack(stack, top) });
            break;
        }
        const nb = g.adj[u];
        let nxt = -1;
        while (pos[u] < nb.length) {
            const v = nb[pos[u]++];
            if (!visited[v]) { nxt = v; break; }
        }
        if (nxt !== -1) {
            visited[nxt] = 1;
            nVisited++;
            parent[nxt] = u;
            stack[top++] = nxt;
            if (trace) disc[nxt] = langkah;
        } else {
            top--;
            back++;
            if (trace) pop[u] = langkah;
        }
        if (top > maxF) maxF = top;
        const store = 2 * nVisited + top;
        if (store > maxStore) maxStore = store;
        if (trace) steps.push({
            cur: u, action: nxt !== -1 ? "advance" : "backtrack",
            added: nxt !== -1 ? [nxt] : [], fsize: top, fprev: previewStack(stack, top),
        });
    }

    const path = found ? rebuild(parent, t) : [];
    const res = {
        algoritma: "dfs", found, path, explored: nVisited, visited: nVisited, iterasi: langkah, backtrack: back,
        max_frontier: maxF, max_store: maxStore, memori_est_byte: maxStore * BYTE_PER_ENTRI,
    };
    if (trace) Object.assign(res, { steps, disc, pop, parent });
    return res;
}

/* --------------------------------------------------------------- Dijkstra (acuan jarak optimal) */
export function dijkstra(g, s, t) {
    const n = g.n;
    const dist = new Float64Array(n).fill(Infinity);
    const parent = new Int32Array(n).fill(-1);
    const done = new Uint8Array(n);
    const heap = new MinHeap();
    dist[s] = 0;
    heap.push(0, s);
    let settled = 0;
    while (heap.size) {
        const [d, u] = heap.pop();
        if (done[u]) continue;
        done[u] = 1;
        settled++;
        if (u === t) break;
        const nb = g.adj[u], w = g.adjW[u];
        for (let k = 0; k < nb.length; k++) {
            const v = nb[k], nd = d + w[k];
            if (nd < dist[v]) { dist[v] = nd; parent[v] = u; heap.push(nd, v); }
        }
    }
    const found = dist[t] < Infinity;
    return { found, path: found ? rebuild(parent, t) : [], panjang_m: found ? round2(dist[t]) : null, explored: settled };
}

/* --------------------------------------------------------------- metrik */
export function pathLength(g, path) {
    let L = 0;
    for (let i = 0; i + 1 < path.length; i++) L += g.weight(path[i], path[i + 1]);
    return round2(L);
}

/** Melengkapi hasil BFS/DFS dengan metrik jalur. */
export function withPathMetrics(g, res, optimalLength = null) {
    const panjang = res.found ? pathLength(g, res.path) : null;
    return {
        ...res,
        hop: res.found ? res.path.length - 1 : null,
        simpul_jalur: res.found ? res.path.length : null,
        panjang_m: panjang,
        rasio_optimal: optimalLength && panjang ? round2((panjang / optimalLength) * 100) : null,
        jalur: res.path.map((i) => g.label[i]),
    };
}

/** Uji kebenaran jalur: berawal di s, berakhir di t, setiap pasangan berurutan bertetangga. */
export function validPath(g, path, s, t) {
    if (!path.length || path[0] !== s || path[path.length - 1] !== t) return false;
    for (let i = 0; i + 1 < path.length; i++) if (!g.adj[path[i]].includes(path[i + 1])) return false;
    return new Set(path).size === path.length;
}

/* --------------------------------------------------------------- benchmark waktu */
/**
 * 30 percobaan x `inner` eksekusi tanpa animasi (mode hitung), didahului pemanasan.
 * Mengembalikan waktu per eksekusi (ms) untuk setiap percobaan + statistik.
 */
export function benchmark(fn, g, s, t, { trials = 30, inner = 1000, warmup = 5, now = () => performance.now() } = {}) {
    for (let i = 0; i < warmup; i++) for (let j = 0; j < inner; j++) fn(g, s, t);
    const data = [];
    for (let i = 0; i < trials; i++) {
        const t0 = now();
        for (let j = 0; j < inner; j++) fn(g, s, t);
        data.push((now() - t0) / inner);
    }
    return { trials, inner, warmup, data, ...stats(data) };
}

export function stats(xs) {
    const n = xs.length;
    const mean = xs.reduce((a, b) => a + b, 0) / n;
    const sorted = [...xs].sort((a, b) => a - b);
    const median = n % 2 ? sorted[(n - 1) / 2] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2;
    const sd = n > 1 ? Math.sqrt(xs.reduce((a, x) => a + (x - mean) ** 2, 0) / (n - 1)) : 0;
    return { rata2: mean, median, sd, min: sorted[0], max: sorted[n - 1] };
}

/* --------------------------------------------------------------- util */
function rebuild(parent, t) {
    const p = [t];
    while (parent[p[p.length - 1]] !== -1) p.push(parent[p[p.length - 1]]);
    return p.reverse();
}

function preview(queue, head, tail) {
    const out = [];
    for (let i = head; i < tail && out.length < PREVIEW; i++) out.push(queue[i]);
    return out;
}

function previewStack(stack, top) {
    const out = [];
    for (let i = top - 1; i >= 0 && out.length < PREVIEW; i--) out.push(stack[i]); // puncak dulu
    return out;
}

function round2(x) {
    return Math.round(x * 100) / 100;
}

class MinHeap {
    constructor() { this.k = []; this.v = []; }
    get size() { return this.k.length; }
    push(key, val) {
        const k = this.k, v = this.v;
        let i = k.length;
        k.push(key); v.push(val);
        while (i > 0) {
            const p = (i - 1) >> 1;
            if (k[p] <= key) break;
            k[i] = k[p]; v[i] = v[p]; i = p;
        }
        k[i] = key; v[i] = val;
    }
    pop() {
        const k = this.k, v = this.v;
        const rk = k[0], rv = v[0];
        const lk = k.pop(), lv = v.pop();
        if (k.length) {
            let i = 0;
            const n = k.length;
            while (true) {
                let c = 2 * i + 1;
                if (c >= n) break;
                if (c + 1 < n && k[c + 1] < k[c]) c++;
                if (k[c] >= lk) break;
                k[i] = k[c]; v[i] = v[c]; i = c;
            }
            k[i] = lk; v[i] = lv;
        }
        return [rk, rv];
    }
}
