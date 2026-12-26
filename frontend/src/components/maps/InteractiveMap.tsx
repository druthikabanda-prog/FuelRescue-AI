import { useCallback, useEffect, useRef, useState } from "react";
import L from "leaflet";
import {
  AlertCircle,
  Crosshair,
  Loader2,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
} from "lucide-react";
import { useTheme } from "@/lib/theme";
import type { AssistanceRequest, ProviderProfile, SimulatedGateway } from "@/types";
import { CATEGORY_META, cn, STATUS_LABELS } from "@/lib/utils";

interface RouteData {
  coordinates: [number, number][]; // [lat, lng] road-following geometry from OSRM
  distanceKm: number;
  durationMin: number;
}

interface InteractiveMapProps {
  center?: [number, number];
  zoom?: number;
  heightClass?: string;
  requests?: AssistanceRequest[];
  gateways?: SimulatedGateway[];
  providers?: ProviderProfile[];
  selectedLocation?: [number, number] | null;
  pickable?: boolean;
  onPickLocation?: (lat: number, lng: number) => void;
  onSelectRequest?: (req: AssistanceRequest) => void;
  showCoverageRings?: boolean;
  showGateways?: boolean;
  showLegend?: boolean;
  /** Real road-following route + simulated animated vehicle tracking */
  routeOrigin?: [number, number] | null;
  routeDestination?: [number, number] | null;
  routeOriginLabel?: string;
  enableVehicleSimulation?: boolean;
  autoPlaySimulation?: boolean;
}

const STATUS_COLOR: Record<string, string> = {
  delivery_failed: "#ef4444",
  queued_offline: "#f59e0b",
  submitted: "#94a3b8",
  delivered: "#06b6d4",
  acknowledged: "#8b5cf6",
  accepted: "#f97316",
  in_progress: "#f97316",
  completed: "#10b981",
  cancelled: "#64748b",
  declined: "#64748b",
};

const routeCache = new Map<string, RouteData>();

function travellerPinIcon(color = "#f97316") {
  return L.divIcon({
    className: "",
    html: `
      <div class="fr-pulse-marker" style="width:30px;height:30px;">
        <span class="fr-pulse-ring" style="background:${color}66;"></span>
        <div style="display:flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:9999px;background:${color};border:2.5px solid #FFFFFF;box-shadow:0 3px 12px rgba(249,115,22,0.5);position:relative;z-index:2;">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="10" r="3"></circle>
            <path d="M12 21s-6-5.3-6-10a6 6 0 1 1 12 0c0 4.7-6 10-6 10z"></path>
          </svg>
        </div>
      </div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
  });
}

function vehiclePinIcon() {
  return L.divIcon({
    className: "",
    html: `
      <div class="fr-pulse-marker" style="width:34px;height:34px;">
        <span class="fr-pulse-ring" style="background:#22d3ee55;"></span>
        <div style="display:flex;align-items:center;justify-content:center;width:32px;height:32px;border-radius:9999px;background:#06b6d4;border:2.5px solid #0b1120;box-shadow:0 4px 14px rgba(6,182,212,0.6);position:relative;z-index:2;">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#0b1120" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
            <path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"></path>
            <path d="M15 18H9"></path>
            <path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.62l-3.48-4.35A1 1 0 0 0 17.52 8H14"></path>
            <circle cx="17" cy="18" r="2"></circle>
            <circle cx="7" cy="18" r="2"></circle>
          </svg>
        </div>
      </div>`,
    iconSize: [34, 34],
    iconAnchor: [17, 17],
  });
}

function dotPinIcon(color: string, label?: string) {
  return L.divIcon({
    className: "",
    html: `
      <div style="position:relative;display:flex;align-items:center;justify-content:center;width:18px;height:18px;">
        <div style="width:14px;height:14px;border-radius:9999px;background:${color};border:2.5px solid #FFFFFF;box-shadow:0 2px 6px rgba(15,39,68,0.3);"></div>
        ${label ? `<span style="position:absolute;top:18px;white-space:nowrap;font-size:10px;font-weight:600;padding:1px 6px;border-radius:4px;background:#FFFFFF;color:#0F2744;border:1px solid #CBD5E1;box-shadow:0 1px 4px rgba(15,39,68,0.12);">${label}</span>` : ""}
      </div>`,
    iconSize: [18, 18],
    iconAnchor: [9, 9],
  });
}

function haversineKm(a: [number, number], b: [number, number]): number {
  const toRad = (v: number) => (v * Math.PI) / 180;
  const dLat = toRad(b[0] - a[0]);
  const dLng = toRad(b[1] - a[1]);
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a[0])) * Math.cos(toRad(b[0])) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s));
}

function interpolateAlongRoute(coords: [number, number][], t: number): [number, number] {
  if (coords.length === 0) return [17.5146, 78.888];
  if (coords.length === 1 || t <= 0) return coords[0];
  if (t >= 1) return coords[coords.length - 1];

  const cum: number[] = [0];
  for (let i = 1; i < coords.length; i++) {
    cum.push(cum[i - 1] + haversineKm(coords[i - 1], coords[i]));
  }
  const target = t * cum[cum.length - 1];
  for (let i = 1; i < cum.length; i++) {
    if (cum[i] >= target) {
      const segLen = cum[i] - cum[i - 1] || 1e-6;
      const frac = (target - cum[i - 1]) / segLen;
      return [
        coords[i - 1][0] + (coords[i][0] - coords[i - 1][0]) * frac,
        coords[i - 1][1] + (coords[i][1] - coords[i - 1][1]) * frac,
      ];
    }
  }
  return coords[coords.length - 1];
}

export function InteractiveMap({
  center = [17.5146, 78.888],
  zoom = 12,
  heightClass = "h-[380px]",
  requests = [],
  gateways = [],
  providers = [],
  selectedLocation = null,
  pickable = false,
  onPickLocation,
  onSelectRequest,
  showCoverageRings = false,
  showGateways = true,
  showLegend = true,
  routeOrigin = null,
  routeDestination = null,
  routeOriginLabel = "Assistance unit",
  enableVehicleSimulation = false,
  autoPlaySimulation = false,
}: InteractiveMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileRef = useRef<L.TileLayer | null>(null);
  const overlayRef = useRef<L.LayerGroup | null>(null);
  const routeLayerRef = useRef<L.LayerGroup | null>(null);
  const vehicleMarkerRef = useRef<L.Marker | null>(null);

  const { theme } = useTheme();
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [tileError, setTileError] = useState(false);
  const [routeLoading, setRouteLoading] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [routeData, setRouteData] = useState<RouteData | null>(null);
  const [simPlaying, setSimPlaying] = useState(autoPlaySimulation);
  const [simProgress, setSimProgress] = useState(0); // 0 to 1

  // Sync autoPlay prop when status changes to en route
  useEffect(() => {
    if (autoPlaySimulation) setSimPlaying(true);
  }, [autoPlaySimulation]);

  // Initialize Leaflet map
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      center,
      zoom,
      zoomControl: true,
      scrollWheelZoom: true,
    });
    mapRef.current = map;
    overlayRef.current = L.layerGroup().addTo(map);
    routeLayerRef.current = L.layerGroup().addTo(map);

    if (pickable && onPickLocation) {
      map.on("click", (e: L.LeafletMouseEvent) => {
        onPickLocation(Number(e.latlng.lat.toFixed(5)), Number(e.latlng.lng.toFixed(5)));
      });
    }

    const resizeObserver = new ResizeObserver(() => {
      map.invalidateSize({ animate: false });
    });
    resizeObserver.observe(containerRef.current);
    const t = window.setTimeout(() => map.invalidateSize({ animate: false }), 250);

    return () => {
      window.clearTimeout(t);
      resizeObserver.disconnect();
      map.remove();
      mapRef.current = null;
      tileRef.current = null;
      overlayRef.current = null;
      routeLayerRef.current = null;
      vehicleMarkerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Re-measure map when fullscreen toggles
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const t = window.setTimeout(() => map.invalidateSize({ animate: false }), 120);
    return () => window.clearTimeout(t);
  }, [isFullscreen]);

  // Close fullscreen on Escape
  useEffect(() => {
    if (!isFullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsFullscreen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isFullscreen]);

  // Switch tile provider cleanly for light/dark themes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tileRef.current) map.removeLayer(tileRef.current);
    setTileError(false);

    const url =
      theme === "dark"
        ? "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
        : "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";

    const layer = L.tileLayer(url, {
      attribution:
        theme === "dark"
          ? "&copy; OpenStreetMap &copy; CARTO"
          : "&copy; OpenStreetMap contributors",
      maxZoom: 19,
    });
    layer.on("tileerror", () => setTileError(true));
    layer.on("tileload", () => setTileError(false));
    layer.addTo(map);
    tileRef.current = layer;
  }, [theme]);

  // Fetch genuine road-following route geometry via OSRM
  useEffect(() => {
    if (!routeOrigin || !routeDestination) {
      setRouteData(null);
      setRouteError(null);
      setSimProgress(0);
      return;
    }

    const key = `${routeOrigin[0].toFixed(4)},${routeOrigin[1].toFixed(4)}->${routeDestination[0].toFixed(4)},${routeDestination[1].toFixed(4)}`;
    if (routeCache.has(key)) {
      setRouteData(routeCache.get(key)!);
      setRouteError(null);
      return;
    }

    const controller = new AbortController();
    setRouteLoading(true);
    setRouteError(null);

    const url = `https://router.project-osrm.org/route/v1/driving/${routeOrigin[1]},${routeOrigin[0]};${routeDestination[1]},${routeDestination[0]}?overview=full&geometries=geojson`;

    fetch(url, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error(`Routing service returned ${res.status}`);
        return res.json();
      })
      .then((json) => {
        const route = json?.routes?.[0];
        if (!route?.geometry?.coordinates?.length) {
          throw new Error("No driving route found between these coordinates.");
        }
        const coords: [number, number][] = route.geometry.coordinates.map(
          (c: [number, number]) => [c[1], c[0]]
        );
        const data: RouteData = {
          coordinates: coords,
          distanceKm: Number((route.distance / 1000).toFixed(1)),
          durationMin: Math.max(1, Math.round(route.duration / 60)),
        };
        routeCache.set(key, data);
        setRouteData(data);
        setSimProgress(0);
      })
      .catch((err) => {
        if (err.name === "AbortError") return;
        setRouteData(null);
        setRouteError("Could not load road route right now. Showing pin locations only.");
      })
      .finally(() => setRouteLoading(false));

    return () => controller.abort();
  }, [
    routeOrigin?.[0],
    routeOrigin?.[1],
    routeDestination?.[0],
    routeDestination?.[1],
  ]);

  // Draw markers and gateways
  useEffect(() => {
    const group = overlayRef.current;
    if (!group) return;
    group.clearLayers();

    if (showGateways) {
      gateways.forEach((gw) => {
        const color =
          gw.status === "online" ? "#1968CE" : gw.status === "degraded" ? "#D97706" : "#DC2626";
        if (showCoverageRings) {
          L.circle([gw.lat, gw.lng], {
            radius: gw.coverage_radius_km * 1000,
            color,
            weight: 1.2,
            opacity: gw.status === "offline" ? 0.2 : 0.4,
            dashArray: "5 5",
            fillColor: color,
            fillOpacity: 0.06,
          }).addTo(group);
        }
        L.marker([gw.lat, gw.lng], {
          icon: dotPinIcon(color, gw.gateway_code),
        })
          .bindPopup(
            `<div style="font-size:12px;min-width:170px;">
              <strong>${gw.name}</strong>
              <div style="color:#64748B;margin:2px 0 6px;">${gw.gateway_code} · Simulated relay</div>
              <div>Status: <strong style="color:${color};">${gw.status}</strong></div>
              <div>Range (sim): ${gw.coverage_radius_km} km</div>
            </div>`
          )
          .addTo(group);
      });
    }

    providers.forEach((p) => {
      const color = p.is_available ? "#059669" : "#64748B";
      L.marker([p.base_lat, p.base_lng], {
        icon: dotPinIcon(color),
      })
        .bindPopup(
          `<div style="font-size:12px;min-width:175px;">
            <strong>${p.service_name}</strong>
            <div style="color:#64748B;margin:2px 0 5px;">${p.base_label}</div>
            <div>Status: <strong>${p.is_available ? "Available (sim)" : "Offline"}</strong></div>
            <div>Avg ETA (sim): ${p.avg_response_min} min</div>
          </div>`
        )
        .addTo(group);
    });

    requests.forEach((req) => {
      const color = STATUS_COLOR[req.status] || "#1968CE";
      const marker = L.marker([req.lat, req.lng], {
        icon: dotPinIcon(color),
      }).addTo(group);

      marker.bindPopup(
        `<div style="font-size:12px;min-width:195px;">
          <div style="display:flex;justify-content:space-between;gap:8px;margin-bottom:3px;">
            <strong>${req.reference_code}</strong>
            <span style="font-weight:600;color:${color};">${STATUS_LABELS[req.status]}</span>
          </div>
          <div>${CATEGORY_META[req.category]?.label || req.category}</div>
          <div style="color:#64748B;margin-top:2px;">${req.location_label}</div>
          <div style="font-size:11px;color:#64748B;margin-top:4px;">Simulated request</div>
        </div>`
      );
      if (onSelectRequest) marker.on("click", () => onSelectRequest(req));
    });

    if (selectedLocation) {
      const pin = L.marker(selectedLocation, {
        draggable: pickable,
        icon: travellerPinIcon("#f97316"),
      }).addTo(group);
      pin.bindTooltip(pickable ? "Your location (drag to adjust)" : "Selected location", {
        direction: "top",
        offset: [0, -14],
      });
      if (pickable && onPickLocation) {
        pin.on("dragend", () => {
          const pos = pin.getLatLng();
          onPickLocation(Number(pos.lat.toFixed(5)), Number(pos.lng.toFixed(5)));
        });
      }
    }
  }, [requests, gateways, providers, selectedLocation, pickable, showCoverageRings, showGateways, onPickLocation, onSelectRequest]);

  // Draw road-following route polyline & animated vehicle marker
  useEffect(() => {
    const map = mapRef.current;
    const layer = routeLayerRef.current;
    if (!map || !layer) return;
    layer.clearLayers();
    vehicleMarkerRef.current = null;

    if (!routeData) return;

    // Subtle white halo + crisp navigation blue line
    L.polyline(routeData.coordinates, {
      color: theme === "dark" ? "#0F172A" : "#FFFFFF",
      weight: 7,
      opacity: 0.9,
      lineJoin: "round",
      lineCap: "round",
    }).addTo(layer);

    const routeLine = L.polyline(routeData.coordinates, {
      color: "#06b6d4",
      weight: 4.5,
      opacity: 0.95,
      lineJoin: "round",
      lineCap: "round",
    }).addTo(layer);

    // Depot origin marker
    if (routeOrigin) {
      L.marker(routeOrigin, {
        icon: dotPinIcon("#059669", "Depot"),
      })
        .bindPopup(`<div style="font-size:12px;"><strong>${routeOriginLabel}</strong><div style="color:#64748B;">Simulated dispatch start</div></div>`)
        .addTo(layer);
    }

    // Animated rescue vehicle marker
    const startPos = interpolateAlongRoute(routeData.coordinates, simProgress);
    const vehicleMarker = L.marker(startPos, {
      icon: vehiclePinIcon(),
      zIndexOffset: 600,
    })
      .bindPopup(`<div style="font-size:12px;"><strong>${routeOriginLabel}</strong><div style="color:#64748B;">Simulated vehicle position</div></div>`)
      .addTo(layer);
    vehicleMarkerRef.current = vehicleMarker;

    map.fitBounds(routeLine.getBounds(), { padding: [46, 46], maxZoom: 14 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeData, theme]);

  // Update vehicle position smoothly without re-fitting bounds
  useEffect(() => {
    if (!routeData || !vehicleMarkerRef.current) return;
    const pos = interpolateAlongRoute(routeData.coordinates, simProgress);
    vehicleMarkerRef.current.setLatLng(pos);
  }, [simProgress, routeData]);

  // Smooth animation loop along actual road path
  useEffect(() => {
    if (!enableVehicleSimulation || !simPlaying || !routeData) return;
    let rafId = 0;
    let lastTs = performance.now();
    const durationMs = 24000; // Full simulated journey over 24 seconds

    const tick = (now: number) => {
      const dt = now - lastTs;
      lastTs = now;
      setSimProgress((prev) => {
        const next = prev + dt / durationMs;
        if (next >= 1) {
          setSimPlaying(false);
          return 1;
        }
        return next;
      });
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [enableVehicleSimulation, simPlaying, routeData]);

  // Recenter helper
  const handleRecenter = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;
    if (routeData && routeData.coordinates.length > 1) {
      map.fitBounds(L.latLngBounds(routeData.coordinates), { padding: [46, 46], maxZoom: 14 });
    } else if (selectedLocation) {
      map.setView(selectedLocation, Math.max(map.getZoom(), 13), { animate: true });
    } else {
      map.setView(center, zoom, { animate: true });
    }
  }, [routeData, selectedLocation, center, zoom]);

  const remainingKm = routeData ? Math.max(0, routeData.distanceKm * (1 - simProgress)) : 0;
  const remainingMin = routeData ? Math.max(0, Math.ceil(routeData.durationMin * (1 - simProgress))) : 0;

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-xl border border-border bg-card",
        isFullscreen && "map-fullscreen"
      )}
    >
      <div
        ref={containerRef}
        className={cn("w-full", isFullscreen ? "h-screen" : heightClass)}
      />

      {/* Top-right utility buttons (Recenter + Fullscreen) */}
      <div className="absolute right-2.5 top-2.5 z-[400] flex flex-col gap-1.5">
        <button
          type="button"
          onClick={handleRecenter}
          title="Recenter map"
          aria-label="Recenter map"
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-card text-foreground shadow-sm transition-colors hover:bg-muted"
        >
          <Crosshair className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => setIsFullscreen((f) => !f)}
          title={isFullscreen ? "Exit fullscreen" : "Fullscreen map"}
          aria-label={isFullscreen ? "Exit fullscreen" : "Fullscreen map"}
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-card text-foreground shadow-sm transition-colors hover:bg-muted"
        >
          {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
        </button>
      </div>

      {/* Loading / error indicators */}
      {routeLoading && (
        <div className="pointer-events-none absolute left-1/2 top-2.5 z-[400] flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-border bg-card/95 px-3 py-1 text-xs font-medium text-foreground shadow-sm">
          <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
          Loading road route…
        </div>
      )}

      {(tileError || routeError) && (
        <div className="absolute left-2.5 right-12 top-2.5 z-[400] flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs text-amber-900 shadow-sm dark:border-amber-500/40 dark:bg-amber-950/90 dark:text-amber-100">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          <span>{routeError || "Map tiles had trouble loading. Check your internet connection."}</span>
        </div>
      )}

      {/* Simulated vehicle tracking panel when road route is active */}
      {enableVehicleSimulation && routeData && (
        <div className="absolute bottom-3 left-3 right-3 z-[400] rounded-xl border border-border bg-card/95 p-3 shadow-md backdrop-blur sm:left-auto sm:right-3 sm:w-[300px]">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-semibold text-foreground">
                {simProgress >= 1 ? "Arrived (simulated)" : `${remainingMin} min · ${remainingKm.toFixed(1)} km`}
              </div>
              <div className="text-[11px] text-muted-foreground">
                Road route via OSRM · Simulated tracking
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  if (simProgress >= 1) setSimProgress(0);
                  setSimPlaying((p) => !p);
                }}
                aria-label={simPlaying ? "Pause simulation" : "Play simulation"}
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground hover:bg-primary/90"
              >
                {simPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  setSimPlaying(false);
                  setSimProgress(0);
                }}
                aria-label="Reset route simulation"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-card text-foreground hover:bg-muted"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
          <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-primary transition-[width] duration-150"
              style={{ width: `${Math.round(simProgress * 100)}%` }}
            />
          </div>
        </div>
      )}

      {/* Clean minimal legend (hidden when route simulation panel occupies bottom on mobile) */}
      {showLegend && !enableVehicleSimulation && (
        <div className="pointer-events-none absolute bottom-2.5 left-2.5 z-[400] flex flex-wrap gap-x-3 gap-y-1 rounded-lg border border-border bg-card/95 px-2.5 py-1.5 text-[11px] text-muted-foreground shadow-sm">
          {pickable && (
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#0F2744]" />Your pin
            </span>
          )}
          {showGateways && (
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-primary" />Relay (sim)
            </span>
          )}
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-orange-600" />Active
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-600" />Done / Unit
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-red-600" />Not delivered
          </span>
        </div>
      )}

      {pickable && !routeData && (
        <div className="pointer-events-none absolute left-2.5 top-2.5 z-[400] rounded-md border border-border bg-card/95 px-2.5 py-1 text-[11px] font-medium text-foreground shadow-sm">
          Tap map or drag pin to set location
        </div>
      )}
    </div>
  );
}
