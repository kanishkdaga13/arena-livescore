"use client";
import "leaflet/dist/leaflet.css";
import { useEffect } from "react";
import L from "leaflet";
import { MapContainer, Marker, Popup, TileLayer, useMap } from "react-leaflet";
import type { Venue } from "@/lib/types";

const pin = (label: string, active: boolean) =>
  L.divIcon({
    className: "",
    html: `<div style="transform:translate(-50%,-100%);display:flex;flex-direction:column;align-items:center">
      <div style="background:${active ? "#ff5a1f" : "#111827"};color:#fff;font:700 11px/1 system-ui;padding:4px 6px;border-radius:6px;white-space:nowrap;border:2px solid #ff5a1f">${label.replace(/[<>&"]/g, "")}</div>
      <div style="width:0;height:0;border:6px solid transparent;border-top-color:#ff5a1f"></div></div>`,
  });

function FlyTo({ venue }: { venue?: Venue }) {
  const map = useMap();
  useEffect(() => {
    if (venue?.lat && venue.lng) map.flyTo([venue.lat, venue.lng], 18, { duration: 0.6 });
  }, [venue, map]);
  return null;
}

export default function VenueMap({ venues, selected }: { venues: Venue[]; selected?: string }) {
  const pts = venues.filter((v) => v.lat && v.lng);
  const center: [number, number] = pts.length
    ? [pts.reduce((a, v) => a + v.lat!, 0) / pts.length, pts.reduce((a, v) => a + v.lng!, 0) / pts.length]
    : [17.5449, 78.5718];
  return (
    <MapContainer center={center} zoom={16} scrollWheelZoom={false} className="h-[55dvh] min-h-80 w-full rounded-xl border" aria-label="Campus venue map">
      <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
      {pts.map((v) => (
        <Marker key={v.id} position={[v.lat!, v.lng!]} icon={pin(v.short_name ?? v.name, v.id === selected)} title={v.name}>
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
