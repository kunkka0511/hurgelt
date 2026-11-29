"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useEffect, useMemo, useRef } from "react";
import { MapContainer, Marker, Polyline, TileLayer, Tooltip, useMap, useMapEvents } from "react-leaflet";
import { UB_CENTER } from "@/lib/geo";

export type MapMarker = {
  id: string;
  lat: number;
  lng: number;
  kind: "courier" | "dest" | "stop" | "pin" | "target";
  label?: string;
  /** stop дугаар */
  num?: number;
  heading?: number | null;
  color?: string;
  dim?: boolean;
  onClick?: () => void;
};

type Props = {
  markers: MapMarker[];
  line?: [number, number][];
  lineColor?: string;
  /** Энэ утга өөрчлөгдөхөд бүх цэгт багтааж томруулна */
  fitKey?: string;
  /** Тухайн id-тай цэгийг дагах */
  follow?: string | null;
  onMapClick?: (p: { lat: number; lng: number }) => void;
  zoom?: number;
  className?: string;
};

function icon(m: MapMarker): L.DivIcon {
  if (m.kind === "courier") {
    const rot = m.heading ?? 0;
    const color = m.color ?? "#2563eb";
    return L.divIcon({
      className: "",
      iconSize: [44, 44],
      iconAnchor: [22, 22],
      html: `<div class="mk-courier${m.dim ? " mk-dim" : ""}" style="--c:${color}">
        <span class="mk-pulse"></span>
        <svg viewBox="0 0 24 24" width="22" height="22" style="transform:rotate(${rot}deg)"><path d="M12 2l7 19-7-4-7 4z" fill="#fff"/></svg>
      </div>`,
    });
  }
  if (m.kind === "target") {
    return L.divIcon({
      className: "",
      iconSize: [40, 40],
      iconAnchor: [20, 20],
      html: `<div class="mk-target" style="--c:${m.color ?? "#f26a1b"}"><span></span></div>`,
    });
  }
  if (m.kind === "stop") {
    return L.divIcon({
      className: "",
      iconSize: [30, 30],
      iconAnchor: [15, 15],
      html: `<div class="mk-stop" style="--c:${m.color ?? "#0f172a"}">${m.num ?? ""}</div>`,
    });
  }
  return L.divIcon({
    className: "",
    iconSize: [34, 44],
    iconAnchor: [17, 42],
    html: `<div class="mk-pin" style="--c:${m.color ?? (m.kind === "pin" ? "#dc2626" : "#16a34a")}">
      <svg viewBox="0 0 24 32" width="34" height="44"><path d="M12 0C5.4 0 0 5.3 0 11.9 0 20.8 12 32 12 32s12-11.2 12-20.1C24 5.3 18.6 0 12 0z" fill="var(--c)"/><circle cx="12" cy="12" r="4.6" fill="#fff"/></svg>
    </div>`,
  });
}

function FitBounds({ markers, line, fitKey }: { markers: MapMarker[]; line?: [number, number][]; fitKey?: string }) {
  const map = useMap();
  const last = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (fitKey === undefined || fitKey === last.current) return;
    const pts: [number, number][] = [...markers.map((m) => [m.lat, m.lng] as [number, number]), ...(line ?? [])];
    if (pts.length === 0) return;
    last.current = fitKey;
    if (pts.length === 1) map.setView(pts[0], Math.max(map.getZoom(), 15));
    else map.fitBounds(L.latLngBounds(pts), { padding: [48, 48], maxZoom: 16 });
  }, [fitKey, markers, line, map]);
  return null;
}

function Follow({ target }: { target?: MapMarker }) {
  const map = useMap();
  useEffect(() => {
    if (!target) return;
    const b = map.getBounds().pad(-0.2);
    if (!b.contains([target.lat, target.lng])) map.panTo([target.lat, target.lng], { animate: true });
  }, [target?.lat, target?.lng, target, map]);
  return null;
}

function ClickHandler({ onClick }: { onClick?: (p: { lat: number; lng: number }) => void }) {
  useMapEvents({
    click(e) {
      onClick?.({ lat: e.latlng.lat, lng: e.latlng.lng });
    },
  });
  return null;
}

/** Курьер тэмдэглэгээг 10 секундын хооронд жигд хөдөлгөх */
function AnimatedMarker({ m }: { m: MapMarker }) {
  const ref = useRef<L.Marker | null>(null);
  const pos = useRef<[number, number]>([m.lat, m.lng]);
  const ic = useMemo(() => icon(m), [m.kind, m.heading, m.color, m.dim, m.num]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const marker = ref.current;
    const from = pos.current;
    const to: [number, number] = [m.lat, m.lng];
    if (!marker || (from[0] === to[0] && from[1] === to[1])) return;
    const start = performance.now();
    const dur = 1500;
    let raf = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - start) / dur);
      const e = k * (2 - k);
      const p: [number, number] = [from[0] + (to[0] - from[0]) * e, from[1] + (to[1] - from[1]) * e];
      marker.setLatLng(p);
      pos.current = p;
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [m.lat, m.lng]);
  return (
    <Marker
      ref={ref}
      position={pos.current}
      icon={ic}
      zIndexOffset={1000}
      eventHandlers={m.onClick ? { click: m.onClick } : undefined}
    >
      {m.label && <Tooltip direction="top" offset={[0, -20]}>{m.label}</Tooltip>}
    </Marker>
  );
}

export default function LiveMap({ markers, line, lineColor = "#2563eb", fitKey, follow, onMapClick, zoom = 13, className }: Props) {
  const followTarget = follow ? markers.find((m) => m.id === follow) : undefined;
  return (
    <MapContainer
      center={[UB_CENTER.lat, UB_CENTER.lng]}
      zoom={zoom}
      className={className ?? "map"}
      zoomControl={false}
      attributionControl
    >
      <TileLayer
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        maxZoom={19}
      />
      {line && line.length > 1 && (
        <>
          <Polyline positions={line} pathOptions={{ color: "#fff", weight: 8, opacity: 0.9 }} />
          <Polyline positions={line} pathOptions={{ color: lineColor, weight: 5, opacity: 0.9 }} />
        </>
      )}
      {markers.map((m) =>
        m.kind === "courier" ? (
          <AnimatedMarker key={m.id} m={m} />
        ) : (
          <Marker
            key={m.id}
            position={[m.lat, m.lng]}
            icon={icon(m)}
            eventHandlers={m.onClick ? { click: m.onClick } : undefined}
          >
            {m.label && <Tooltip direction="top" offset={[0, -34]}>{m.label}</Tooltip>}
          </Marker>
        ),
      )}
      <FitBounds markers={markers} line={line} fitKey={fitKey} />
      <Follow target={followTarget} />
      <ClickHandler onClick={onMapClick} />
    </MapContainer>
  );
}
