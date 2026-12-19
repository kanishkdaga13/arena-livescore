"use client";
import "leaflet/dist/leaflet.css";
import { useEffect } from "react";
import L from "leaflet";
import { MapContainer, Marker, Popup, TileLayer, useMap } from "react-leaflet";
import type { Venue } from "@/lib/types";

/** Ink pins; a ground with a live match gets the hi-vis live plate, the picked one a thicker outline. */
const pin = (label: string, live: boolean, picked: boolean) =>
  L.divIcon({
    className: "",
    html: `<div style="transform:translate(-50%,-100%);display:flex;flex-direction:column;align-items:center">
      <div style="background:${live ? "#ffe100" : "#000"};color:${live ? "#000" : "#fff"};font:700 13px/1 var(--font-archivo),system-ui;padding:5px 7px;border-radius:3px;white-space:nowrap;border:${picked ? 3 : 1.5}px solid #000;box-shadow:0 0 0 ${picked ? 2 : 1}px #fff">${live ? "● " : ""}${label.replace(/[<>&"]/g, "")}</div>
      <div style="width:0;height:0;border:7px solid transparent;border-top-color:#000"></div></div>`,
  });

function FlyTo({ venue }: { venue?: Venue }) {
  const map = useMap();
  useEffect(() => {
    if (venue?.lat && venue.lng) map.flyTo([venue.lat, venue.lng], 18, { duration: 0.6 });
  }, [venue, map]);
  return null;
}

export default function VenueMap({ venues, selected, live = {} }: { venues: Venue[]; selected?: string; live?: Record<string, unknown> }) {
  const pts = venues.filter((v) => v.lat && v.lng);
  const center: [number, number] = pts.length
    ? [pts.reduce((a, v) => a + v.lat!, 0) / pts.length, pts.reduce((a, v) => a + v.lng!, 0) / pts.length]
    : [17.5449, 78.5718];
  return (
    <MapContainer center={center} zoom={16} scrollWheelZoom={false} className="h-[45dvh] min-h-72 w-full border-y border-strong sm:rounded-md sm:border" aria-label="Campus venue map">
      <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
      {pts.map((v) => (
        <Marker key={v.id} position={[v.lat!, v.lng!]} icon={pin(v.short_name ?? v.name, Boolean(live[v.id]), v.id === selected)} title={v.name}>
          <Popup>
            <strong>{v.name}</strong>
            <br />
            {v.directions}
          </Popup>
        </Marker>
      ))}
      <FlyTo venue={venues.find((v) => v.id === selected)} />
    </MapContainer>
  );
}
