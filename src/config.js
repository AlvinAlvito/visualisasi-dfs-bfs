export const MAP_STYLE = "./map_style.json";

/** Pusat area dataset penelitian (Kec. Medan Baru) */
export const DATASET_VIEW = { longitude: 98.66075, latitude: 3.57865, zoom: 16.2, pitch: 0, bearing: 0 };

/** Warna (RGB) - BFS biru, DFS oranye, acuan optimal hijau-aqua; konsisten dengan grafik BAB IV */
export const ALGO = {
    bfs: {
        nama: "BFS", lengkap: "Breadth First Search", struktur: "Queue (FIFO)",
        hex: "#4c9bff", rgb: [76, 155, 255], soft: [76, 155, 255, 70],
    },
    dfs: {
        nama: "DFS", lengkap: "Depth First Search", struktur: "Stack (LIFO)",
        hex: "#ff8a4c", rgb: [255, 138, 76], soft: [255, 138, 76, 70],
    },
};
export const OPTIMAL = { hex: "#2fd39a", rgb: [47, 211, 154] };
export const START_RGB = [46, 204, 113];
export const GOAL_RGB = [239, 68, 94];

export const OVERPASS_URL = "https://overpass-api.de/api/interpreter";
