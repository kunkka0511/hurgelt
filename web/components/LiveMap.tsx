"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useEffect, useMemo, useRef } from "react";
import { MapContainer, Marker, Polyline, TileLayer, Tooltip, useMap, useMapEvents } from "react-leaflet";
import { BUDDY_BODY } from "@/components/Buddy";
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
  /** Тэмдгийн дээрх бөмбөлөг: "16 мин" */
  bubble?: string;
  onClick?: () => void;
};

type Props = {
  markers: MapMarker[];
  line?: [number, number][];
  lineColor?: string;
  /** Аль хэдийн явсан зам */
  trail?: [number, number][];
  /** Багтаахад үлдээх зай: [дээд, хажуу, доод] px */
  fitPadding?: [number, number, number];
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
    const color = m.color ?? "#2563eb";
    return L.divIcon({
      className: "",
      iconSize: [44, 44],
      iconAnchor: [22, 22],
      html: `<div class="mk-courier${m.dim ? " mk-dim" : ""}" style="--c:${color}">
        <span class="mk-pulse"></span>${m.bubble ? `<span class="mk-bubble">${m.bubble.replace(/[<>&]/g, "")}</span>` : ""}
        <svg viewBox="0 0 100 100" width="36" height="36"><path d="${BUDDY_BODY}" fill="#ff8a45" stroke="#ff8a45" stroke-width="14" stroke-linejoin="round"/><g fill="#14213d"><ellipse cx="40" cy="47" rx="5.500" ry="7"/><ellipse cx="60" cy="47" rx="5.500" ry="7"/></g><path d="M43 58Q50 65 57 58" fill="none" stroke="#14213d" stroke-width="4" stroke-linecap="round"/></svg>${m.heading == null ? "" : `<i class="mk-nose" style="transform:rotate(${m.heading}deg)"></i>`}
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

function FitBounds({ markers, line, fitKey, padding = [48, 48, 48] }: { markers: MapMarker[]; line?: [number, number][]; fitKey?: string; padding?: [number, number, number] }) {
  const map = useMap();
  const last = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (fitKey === undefined || fitKey === last.current) return;
    const pts: [number, number][] = [...markers.map((m) => [m.lat, m.lng] as [number, number]), ...(line ?? [])];
    if (pts.length === 0) return;
    last.current = fitKey;
    // Leaflet хуучин хэмжээгээр тооцохоос сэргийлж, хөдөлгөөнгүйгээр шууд багтаана
    map.invalidateSize({ pan: false });
    if (pts.length === 1) map.setView(pts[0], Math.max(map.getZoom(), 15));
    else map.fitBounds(L.latLngBounds(pts), { paddingTopLeft: [padding[1], padding[0]], paddingBottomRight: [padding[1], padding[2]], maxZoom: 16, animate: false });
  }, [fitKey, markers, line, map]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

/** Талбайн хэмжээ өөрчлөгдөхөд (утас эргүүлэх, самбар нээх) газрын зургийг тааруулна */
function AutoResize() {
  const map = useMap();
  useEffect(() => {
    const ro = new ResizeObserver(() => map.invalidateSize({ pan: false }));
    ro.observe(map.getContainer());
    return () => ro.disconnect();
  }, [map]);
  return null;
}

function Follow({ target }: { target?: MapMarker }) {
  const map = useMap();
  useEffect(() => {
    if (!target) return;
    // Зөвхөн ирмэгээс гарах үед дагана: эс бөгөөс багтаасан маршрут дэлгэцээс гарна
    const p = map.latLngToContainerPoint([target.lat, target.lng]);
    const size = map.getSize();
    const edge = 28;
    if (p.x < edge || p.y < edge || p.x > size.x - edge || p.y > size.y - edge) {
      map.panTo([target.lat, target.lng], { animate: !document.hidden });
    }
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

/** Хүргэгч тэмдэглэгээг 10 секундын хооронд жигд хөдөлгөх */
function AnimatedMarker({ m }: { m: MapMarker }) {
  const ref = useRef<L.Marker | null>(null);
  const pos = useRef<[number, number]>([m.lat, m.lng]);
  const ic = useMemo(() => icon(m), [m.kind, m.heading, m.color, m.dim, m.num, m.bubble]); // eslint-disable-line react-hooks/exhaustive-deps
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
      title={m.label ?? m.bubble ?? "Хүргэгч"}
      zIndexOffset={1000}
      eventHandlers={m.onClick ? { click: m.onClick } : undefined}
    >
      {m.label && <Tooltip direction="top" offset={[0, -20]}>{m.label}</Tooltip>}
    </Marker>
  );
}

export default function LiveMap({ markers, line, lineColor = "#2563eb", trail, fitPadding, fitKey, follow, onMapClick, zoom = 13, className }: Props) {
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
      {trail && trail.length > 1 && (
        <Polyline positions={trail} pathOptions={{ color: "#f26a1b", weight: 6, opacity: 0.75, lineCap: "round", lineJoin: "round" }} />
      )}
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
            title={m.label}
            eventHandlers={m.onClick ? { click: m.onClick } : undefined}
          >
            {m.label && <Tooltip direction="top" offset={[0, -34]}>{m.label}</Tooltip>}
          </Marker>
        ),
      )}
      <AutoResize />
      <FitBounds markers={markers} line={line} fitKey={fitKey} padding={fitPadding} />
      <Follow target={followTarget} />
      <ClickHandler onClick={onMapClick} />
    </MapContainer>
  );
}
