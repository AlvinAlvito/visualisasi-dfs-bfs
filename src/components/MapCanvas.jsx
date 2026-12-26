import { useMemo } from "react";
import DeckGL from "@deck.gl/react";
import { Map as MapGL } from "react-map-gl/maplibre";
import { LineLayer, PathLayer, ScatterplotLayer, TextLayer, PolygonLayer } from "@deck.gl/layers";
import { ALGO, GOAL_RGB, MAP_STYLE, OPTIMAL, START_RGB } from "../config";

const GRAY_EDGE = [139, 150, 255, 120];
const GRAY_NODE = [190, 198, 255, 190];

/**
 * Satu kanvas peta untuk satu algoritma (atau tanpa algoritma bila belum dijalankan).
 * Status setiap simpul/sisi dihitung dari indeks langkah sehingga animasi bisa diputar maju & mundur.
 */
export default function MapCanvas({
    graph, run, tl, step, algo, start, goal, viewState, onViewStateChange, onClick,
    showLabels, optimalPath, showOptimal, radiusPolygon, title,
}) {
    const color = algo ? ALGO[algo].rgb : [200, 200, 200];
    const s = run && tl ? Math.min(step, tl.K) : 0;
    const finished = run && tl && step >= tl.K;
    const cur = tl ? tl.current(Math.min(step, tl.K)) : -1;
    const routeLen = run && tl && step > tl.K ? step - tl.K : 0;

    const nodes = useMemo(() => (graph ? Array.from({ length: graph.n }, (_, i) => i) : []), [graph]);
    const pos = (i) => [graph.lon[i], graph.lat[i]];

    // status simpul pada langkah s
    function nodeState(i) {
        if (!run) return "idle";
        if (i === cur) return "current";
        const d = run.disc[i];
        if (d === -1 || d > s) return "unseen";
        if (algo === "bfs") return run.exp[i] !== -1 && run.exp[i] <= s ? "explored" : "frontier";
        if (run.pop[i] !== -1 && run.pop[i] <= s) return "backtracked";
        return "onstack";
    }
    const fill = (i) => {
        switch (nodeState(i)) {
            case "current": return [255, 255, 255, 255];
            case "explored": return [...color, 230];
            case "onstack": return [...color, 230];
            case "frontier": return [12, 16, 40, 255];
            case "backtracked": return [...color, 90];
            default: return GRAY_NODE;
        }
    };
    const stroke = (i) => {
        const st = nodeState(i);
        if (st === "frontier" || st === "current") return [...color, 255];
        return [0, 0, 0, 0];
    };
    const radius = (i) => {
        const st = nodeState(i);
        return st === "current" ? 9 : st === "unseen" || st === "idle" ? 3.5 : 5.5;
    };

    const routePath = useMemo(() => {
        if (!run?.found || !routeLen) return [];
        return [{ path: run.path.slice(0, routeLen + 1).map(pos) }];
    }, [run, routeLen]); // eslint-disable-line

    const layers = [];
    if (radiusPolygon) {
        layers.push(new PolygonLayer({
            id: "radius", data: [{ contour: radiusPolygon }], getPolygon: (d) => d.contour,
            getFillColor: [76, 155, 255, 14], getLineColor: [76, 155, 255, 140], getLineWidth: 2,
            lineWidthUnits: "pixels", stroked: true, pickable: false,
        }));
    }
    if (graph) {
        layers.push(new LineLayer({
            id: "edges", data: graph.edgeList,
            getSourcePosition: (e) => pos(e[0]), getTargetPosition: (e) => pos(e[1]),
            getColor: GRAY_EDGE, getWidth: 2.5, widthUnits: "pixels",
        }));
    }
    if (graph && showOptimal && optimalPath?.length > 1) {
        layers.push(new PathLayer({
            id: "optimal", data: [{ path: optimalPath.map(pos) }], getPath: (d) => d.path,
            getColor: [...OPTIMAL.rgb, 200], getWidth: 4, widthUnits: "pixels", capRounded: true, jointRounded: true,
        }));
    }
    if (run && tl) {
        layers.push(new LineLayer({
            id: `tree-${algo}`, data: tl.tree,
            getSourcePosition: (e) => pos(e.a), getTargetPosition: (e) => pos(e.b),
            getColor: (e) => (e.d > s ? [0, 0, 0, 0] : e.p !== -1 && e.p <= s ? [...color, 70] : [...color, 210]),
            getWidth: (e) => (e.d > s ? 0 : 3), widthUnits: "pixels",
            updateTriggers: { getColor: [s, algo], getWidth: [s] },
        }));
    }
    if (routePath.length) {
        layers.push(new PathLayer({
            id: "route-glow", data: routePath, getPath: (d) => d.path, getColor: [255, 236, 120, 70],
            getWidth: 16, widthUnits: "pixels", capRounded: true, jointRounded: true,
        }));
        layers.push(new PathLayer({
            id: "route", data: routePath, getPath: (d) => d.path, getColor: [255, 226, 90, 255],
            getWidth: 5, widthUnits: "pixels", capRounded: true, jointRounded: true,
        }));
    }
    if (graph) {
        layers.push(new ScatterplotLayer({
            id: "nodes", data: nodes, getPosition: pos, getFillColor: fill, getLineColor: stroke,
            getRadius: radius, radiusUnits: "pixels", stroked: true, lineWidthUnits: "pixels", getLineWidth: 2,
            pickable: false, updateTriggers: { getFillColor: [s, algo, cur], getLineColor: [s, algo, cur], getRadius: [s, cur] },
        }));
    }
    if (graph && cur !== -1 && !finished) {
        layers.push(new ScatterplotLayer({
            id: "current-halo", data: [cur], getPosition: pos, getFillColor: [...color, 60],
            getLineColor: [...color, 200], getRadius: 20, radiusUnits: "pixels", stroked: true,
            lineWidthUnits: "pixels", getLineWidth: 1.5,
        }));
    }
    if (graph && showLabels) {
        layers.push(new TextLayer({
            id: "labels", data: nodes, getPosition: pos, getText: (i) => graph.label[i],
            getSize: 11, getColor: [225, 230, 255, 230], getPixelOffset: [0, -12],
            fontFamily: "Plus Jakarta Sans, Segoe UI, sans-serif", fontWeight: 600,
            background: true, getBackgroundColor: [10, 12, 30, 170], backgroundPadding: [3, 1],
            characterSet: "auto",
        }));
    }
    const marks = [];
    if (graph && start !== null && start !== undefined && start >= 0) marks.push({ i: start, c: START_RGB, t: "Awal" });
    if (graph && goal !== null && goal !== undefined && goal >= 0) marks.push({ i: goal, c: GOAL_RGB, t: "Tujuan" });
    if (marks.length) {
        layers.push(new ScatterplotLayer({
            id: "marks", data: marks, getPosition: (d) => pos(d.i), getFillColor: (d) => d.c,
            getLineColor: [255, 255, 255], getRadius: 10, radiusUnits: "pixels", stroked: true,
            lineWidthUnits: "pixels", getLineWidth: 3,
        }));
        layers.push(new TextLayer({
            id: "marks-text", data: marks, getPosition: (d) => pos(d.i),
            getText: (d) => `${d.t} · ${graph.label[d.i]}`, getSize: 13, getColor: [255, 255, 255],
            getPixelOffset: [0, 24], fontFamily: "Plus Jakarta Sans, Segoe UI, sans-serif", fontWeight: 700,
            background: true, getBackgroundColor: (d) => [...d.c, 230], backgroundPadding: [6, 3],
            characterSet: "auto",
        }));
    }

    return (
        <div className="map-canvas" onContextMenu={(e) => e.preventDefault()}>
            <DeckGL
                viewState={viewState}
                onViewStateChange={({ viewState: v }) => onViewStateChange(v)}
                controller={{ doubleClickZoom: false, keyboard: false }}
                layers={layers}
                onClick={onClick}
                getCursor={({ isDragging }) => (isDragging ? "grabbing" : "crosshair")}
            >
                <MapGL mapStyle={MAP_STYLE} />
            </DeckGL>
            {title && (
                <div className="map-title" style={{ "--c": ALGO[algo]?.hex }}>
                    <span className="dot" /> {title}
                </div>
            )}
        </div>
    );
}
