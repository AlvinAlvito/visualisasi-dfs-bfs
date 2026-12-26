/** Klien REST untuk backend Express + MySQL (proxy Vite: /api -> localhost:3001) */

async function req(path, opt = {}) {
    const res = await fetch(`/api${path}`, {
        headers: { "Content-Type": "application/json" },
        ...opt,
        body: opt.body ? JSON.stringify(opt.body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    return data;
}

export const api = {
    health: () => req("/health"),
    listPercobaan: (q = "") => req(`/percobaan${q}`),
    simpanPercobaan: (row) => req("/percobaan", { method: "POST", body: row }),
    hapusPercobaan: (id) => req(`/percobaan/${id}`, { method: "DELETE" }),
    hapusSemuaPercobaan: () => req("/percobaan?konfirmasi=ya", { method: "DELETE" }),
    listBenchmark: () => req("/benchmark"),
    simpanBenchmark: (row) => req("/benchmark", { method: "POST", body: row }),
    hapusBenchmark: (id) => req(`/benchmark/${id}`, { method: "DELETE" }),
    ringkasan: () => req("/ringkasan"),
    exportUrl: (tabel) => `/api/export/${tabel}.csv`,
};
