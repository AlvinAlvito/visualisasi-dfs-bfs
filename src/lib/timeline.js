/**
 * Mengubah hasil pencarian (dengan jejak) menjadi timeline animasi:
 *   langkah 0      = kondisi awal (hanya simpul awal di frontier)
 *   langkah 1..K   = iterasi BFS / langkah DFS
 *   langkah K+1..  = penelusuran jalur akhir (rekonstruksi parent) simpul demi simpul
 * Semua nilai metrik "sampai langkah i" dihitung di muka agar animasi bisa digeser maju/mundur.
 */
export function buildTimeline(g, run) {
    const K = run.steps.length;
    const routeSteps = run.found ? run.path.length - 1 : 0;
    const total = K + routeSteps;

    const visitedAt = new Int32Array(K + 1);
    const exploredAt = new Int32Array(K + 1);
    const fsizeAt = new Int32Array(K + 1);
    const maxFAt = new Int32Array(K + 1);
    const maxStoreAt = new Int32Array(K + 1);
    const backAt = new Int32Array(K + 1);

    visitedAt[0] = 1; exploredAt[0] = run.algoritma === "dfs" ? 1 : 0; fsizeAt[0] = 1; maxFAt[0] = 1;
    for (let i = 1; i <= K; i++) {
        const st = run.steps[i - 1];
        visitedAt[i] = visitedAt[i - 1] + st.added.length;
        exploredAt[i] = run.algoritma === "bfs" ? i : visitedAt[i];
        fsizeAt[i] = st.fsize;
        maxFAt[i] = Math.max(maxFAt[i - 1], st.fsize);
        backAt[i] = backAt[i - 1] + (st.action === "backtrack" ? 1 : 0);
        const store = st.action === "goal" ? 0 : 2 * visitedAt[i] + st.fsize;
        maxStoreAt[i] = Math.max(maxStoreAt[i - 1], store);
    }

    // sisi pohon pencarian: parent -> anak, muncul pada langkah anak ditemukan
    const tree = [];
    for (let v = 0; v < g.n; v++) {
        const p = run.parent[v];
        if (p !== -1 && run.disc[v] !== -1) tree.push({ a: p, b: v, d: run.disc[v], p: run.pop ? run.pop[v] : -1 });
    }

    const L = (i) => g.label[i];
    function describe(i) {
        if (i === 0) return `Mulai: ${L(run.path[0] ?? run.steps[0]?.cur)} dimasukkan ke ${run.algoritma === "bfs" ? "queue" : "stack"}`;
        if (i > K) return `Rekonstruksi jalur melalui parent: ${i - K} dari ${routeSteps} sisi`;
        const st = run.steps[i - 1];
        if (run.algoritma === "bfs") {
            if (st.action === "goal") return `Iterasi ${i}: ${L(st.cur)} diambil dari queue — TUJUAN DITEMUKAN`;
            return `Iterasi ${i}: ${L(st.cur)} (level ${st.level}) diambil dari queue` +
                (st.added.length ? ` → masuk queue: ${st.added.map(L).join(", ")}` : " → tidak ada tetangga baru");
        }
        if (st.action === "goal") return `Langkah ${i}: puncak stack ${L(st.cur)} = tujuan — DITEMUKAN`;
        if (st.action === "advance") return `Langkah ${i}: ${L(st.cur)} maju ke ${L(st.added[0])}`;
        return `Langkah ${i}: ${L(st.cur)} buntu → backtracking`;
    }

    return {
        K, total, routeSteps, visitedAt, exploredAt, fsizeAt, maxFAt, maxStoreAt, backAt, tree, describe,
        /** simpul aktif pada langkah i */
        current: (i) => (i >= 1 && i <= K ? run.steps[i - 1].cur : -1),
        frontier: (i) => (i === 0 ? [run.steps[0]?.cur ?? -1] : run.steps[Math.min(i, K) - 1].fprev),
        clamp: (i) => Math.min(i, K),
    };
}
