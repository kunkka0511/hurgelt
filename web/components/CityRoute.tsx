import LandmarkArt from "@/components/LandmarkArt";
import { BuddyShape } from "@/components/Buddy";

/** OSRM-ийн жинхэнэ маршрут: Сапорогаас Баянзүрх рүү, ub-streets.svg-тэй нэг координатад */
const ROUTE =
  "M130.3 427.2L134.5 423.9L260.2 411.2L300.5 407.6L396.6 402.5L430.4 399L430.9 388.5L464.8 347.3L478.5 315.5L489.4 302.4L493.8 266.6L502 244.6L515.5 227.8L532.8 213.7L738.9 188.8L755.7 188.1L804.2 197L861.4 218.4L886.6 231.2L910.7 247.3L930.1 214.6L954.7 208.8L968.4 199.5L1007.3 209.1L1020.1 184.2L1052.4 205.9";
const LOOP = "16s";

/** Улаанбаатарын бодит гудамжаар явж буй од */
export default function CityRoute({ className }: { className?: string }) {
  return (
    <svg className={`city ${className ?? ""}`} viewBox="0 0 1200 716" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <image href="/branding/ub-streets.svg" width="1200" height="716" />
      {/* ub-streets.svg-ийн координат дахь бодит байрлал */}
      <LandmarkArt className="city-place" id="gandan" x="365" y="205" width="130" height="130" />
      <LandmarkArt className="city-place" id="palace" x="560" y="235" width="180" height="120" />
      <LandmarkArt className="city-place" id="market" x="880" y="400" width="140" height="110" />
      <path d={ROUTE} className="city-way" />
      <path d={ROUTE} className="city-done" pathLength={1}>
        <animate attributeName="stroke-dashoffset" from="1" to="0" dur={LOOP} repeatCount="indefinite" />
      </path>
      <circle cx="1052.4" cy="205.9" r="24" className="city-ring" />
      <circle cx="1052.4" cy="205.9" r="11" fill="#fff" />
      <g className="city-star">
        <circle r="44" fill="#ff7a2e" opacity="0.22" />
        <g transform="translate(-42 -42) scale(.84)"><BuddyShape mood="go" /></g>
        <animateMotion path={ROUTE} dur={LOOP} repeatCount="indefinite" />
      </g>
    </svg>
  );
}
