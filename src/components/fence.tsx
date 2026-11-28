import { useEffect, useRef, useState } from "react";
import type { LayerGroup, Map as LeafletMap } from "leaflet";
import "leaflet/dist/leaflet.css";
import type { PresenceStatus } from "@/lib/rules";

type Dot = {
  id: string;
  lat: number;
  lng: number;
  status: PresenceStatus;
  label: string;
};

const statusColor: Record<PresenceStatus, string> = {
  present: "#2f6f4e",
  weak: "#9a6700",
  absent: "#8f3d32",
};

export function Fence({
  centerLat,
  centerLng,
  radiusM,
  dots,
  movable = false,
  onMove,
  gps = null,
}: {
  centerLat: number;
  centerLng: number;
  radiusM: number;
  dots: Dot[];
  movable?: boolean;
  onMove?: (lat: number, lng: number) => void;
  gps?: { lat: number; lng: number } | null;
}) {
  const holder = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const groupRef = useRef<LayerGroup | null>(null);
  const dotsRef = useRef(dots);
  const onMoveRef = useRef(onMove);
  const fitted = useRef(false);
  dotsRef.current = dots;
  onMoveRef.current = onMove;
  const [ready, setReady] = useState(false);
  const dotKey = dots.map((dot) => `${dot.id}:${dot.lat}:${dot.lng}:${dot.status}`).join("|");
  const gpsKey = gps ? `${gps.lat}:${gps.lng}` : "";

  useEffect(() => {
    const node = holder.current;
    if (!node) return;
    let stop = false;
    let map: LeafletMap | null = null;
    void import("leaflet").then((L) => {
      if (stop) return;
      map = L.map(node, { scrollWheelZoom: true, zoomControl: true }).setView([centerLat, centerLng], 17);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(map);
      L.control.scale({ imperial: false, maxWidth: 120 }).addTo(map);
      groupRef.current = L.layerGroup().addTo(map);
      map.on("click", (event) => {
        onMoveRef.current?.(event.latlng.lat, event.latlng.lng);
      });
      mapRef.current = map;
      map.invalidateSize();
      setReady(true);
    });
    return () => {
      stop = true;
      map?.remove();
      mapRef.current = null;
      groupRef.current = null;
      fitted.current = false;
      setReady(false);
    };
    // Created once. Later updates redraw the fence without rebuilding the map.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = groupRef.current;
    if (!ready || !map || !group) return;
    void import("leaflet").then((L) => {
      if (mapRef.current !== map) return;
      group.clearLayers();
      const fence = L.circle([centerLat, centerLng], {
        radius: radiusM,
        color: "#7d3c98",
        weight: 2,
        fillColor: "#7d3c98",
        fillOpacity: 0.18,
      }).addTo(group);
      const pin = L.marker([centerLat, centerLng], {
        draggable: movable,
        icon: L.divIcon({
          className: "",
          iconSize: [18, 18],
          iconAnchor: [9, 9],
          html: '<span style="display:block;width:18px;height:18px;border-radius:999px;background:#7d3c98;border:2px solid #fff;box-shadow:0 0 0 1px #7d3c98"></span>',
        }),
      })
        .bindTooltip(movable ? "Drag to move the classroom" : "Classroom", { direction: "top" })
        .addTo(group);
      if (movable) {
        pin.on("dragend", () => {
          const point = pin.getLatLng();
          onMoveRef.current?.(point.lat, point.lng);
        });
      }
      if (gps) {
        L.circleMarker([gps.lat, gps.lng], {
          radius: 7,
          color: "#ffffff",
          weight: 2,
          fillColor: "#2563eb",
          fillOpacity: 1,
        })
          .bindTooltip("Mentor GPS", { direction: "top" })
          .addTo(group);
      }
      for (const dot of dotsRef.current) {
        L.circleMarker([dot.lat, dot.lng], {
          radius: 8,
          color: "#ffffff",
          weight: 2,
          fillColor: statusColor[dot.status],
          fillOpacity: 1,
        })
          .bindTooltip(dot.label, { direction: "top" })
          .addTo(group);
      }
      if (dotsRef.current.length === 0) {
        map.setView([centerLat, centerLng], 18, { animate: false });
      } else if (!movable) {
        const view = map.getBounds();
        const offScreen = dotsRef.current.some((dot) => !view.contains([dot.lat, dot.lng]));
        if (!fitted.current || offScreen) {
          const next = fence.getBounds();
          for (const dot of dotsRef.current) next.extend([dot.lat, dot.lng]);
          if (gps) next.extend([gps.lat, gps.lng]);
          map.fitBounds(next, { padding: [28, 28], maxZoom: 18, animate: false });
          fitted.current = true;
        }
      }
      map.invalidateSize();
    });
  }, [ready, centerLat, centerLng, radiusM, dotKey, gpsKey, movable, gps]);

  return (
    <div className="isolate overflow-hidden rounded-2xl border border-line">
      <div ref={holder} className="h-80 w-full" />
      <p className="border-t border-line bg-mist px-3 py-2 text-xs text-muted">
        {movable
          ? `Tap the map or drag the purple pin. The circle is ${radiusM} m. Blue is the mentor GPS.`
          : `${radiusM} m around this point. Blue is the mentor GPS. Green is inside, gold is weak connection, red is absent.`}
      </p>
    </div>
  );
}