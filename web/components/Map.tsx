"use client";

import dynamic from "next/dynamic";

/** Leaflet нь window шаарддаг тул зөвхөн хөтөч дээр ачаална */
const Map = dynamic(() => import("./LiveMap"), {
  ssr: false,
  loading: () => <div className="map map-loading">Газрын зураг ачаалж байна…</div>,
});

export default Map;
export type { MapMarker } from "./LiveMap";
