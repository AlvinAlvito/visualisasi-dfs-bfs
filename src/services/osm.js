import { OVERPASS_URL } from "../config";
import { fromOverpass } from "../lib/graph";

const EXCLUDE = ["footway", "street_lamp", "steps", "pedestrian", "track", "path", "cycleway", "bridleway", "proposed", "construction"];

/** Mengambil jaringan jalan OSM di sekitar titik (radius km) lalu membentuk graf. */
export async function fetchGraphAround(lat, lon, radiusKm) {
    const dLat = radiusKm / 110.574;
    const dLon = radiusKm / (111.32 * Math.cos((lat * Math.PI) / 180));
    const bbox = [lat - dLat, lon - dLon, lat + dLat, lon + dLon].map((x) => x.toFixed(7)).join(",");
    const excl = EXCLUDE.map((e) => `[highway!="${e}"]`).join("");
    const query = `[out:json][timeout:60];(way[highway]${excl}(${bbox});node(w););out skel;`;
    const res = await fetch(OVERPASS_URL, { method: "POST", body: query });
    if (!res.ok) throw new Error(`Overpass API: HTTP ${res.status}`);
    const g = fromOverpass(await res.json());
    if (!g.n) throw new Error("Tidak ada jalan di area ini");
    return g;
}
