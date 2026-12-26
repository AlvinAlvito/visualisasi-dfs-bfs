/** Format angka gaya Indonesia: ribuan "." dan desimal "," */
export function fmt(v, dec = 0) {
    if (v === null || v === undefined || Number.isNaN(v)) return "–";
    return Number(v).toLocaleString("id-ID", { minimumFractionDigits: dec, maximumFractionDigits: dec });
}

export function fmtBytes(b) {
    if (b === null || b === undefined) return "–";
    if (b >= 1_000_000) return `${fmt(b / 1_000_000, 2)} MB`;
    if (b >= 1_000) return `${fmt(b / 1_000, 2)} KB`;
    return `${fmt(b)} B`;
}

export function fmtMs(ms) {
    if (ms === null || ms === undefined) return "–";
    if (ms < 1) return `${fmt(ms, 4)} ms`;
    return `${fmt(ms, 2)} ms`;
}

export function fmtTanggal(s) {
    if (!s) return "–";
    const d = new Date(String(s).replace(" ", "T"));
    return Number.isNaN(d.getTime()) ? s : d.toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" });
}

/** Nama perangkat/browser singkat untuk dicatat di database */
export function perangkat() {
    const ua = navigator.userAgent;
    const m = (re) => (re.exec(ua) || [])[1];
    const b = m(/Edg\/(\d+)/) ? `Edge ${m(/Edg\/(\d+)/)}` : m(/Chrome\/(\d+)/) ? `Chrome ${m(/Chrome\/(\d+)/)}`
        : m(/Firefox\/(\d+)/) ? `Firefox ${m(/Firefox\/(\d+)/)}` : /Safari\//.test(ua) ? "Safari" : "Browser";
    const os = /Windows NT 10/.test(ua) ? "Windows" : /Mac OS X/.test(ua) ? "macOS" : /Android/.test(ua) ? "Android" : /Linux/.test(ua) ? "Linux" : "";
    return `${b} · ${os} · ${navigator.hardwareConcurrency || "?"} thread`;
}
