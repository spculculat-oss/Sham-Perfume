import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  countryNameAr,
  countryNameEn,
  flagOfCountry,
  type CensusLiveNow,
  type CensusRecentEntry,
  type CensusReport,
  type EnrichedPlaceStat,
} from '../utils/platformCensus';

export interface EarthFocusTarget {
  lat: number;
  lon: number;
  title: string;
  subtitle?: string;
  entry?: CensusRecentEntry;
  ts: number;
}

interface EarthInteractiveMapProps {
  report: CensusReport;
  places: EnrichedPlaceStat[];
  liveNow?: CensusLiveNow;
  isAr: boolean;
  focusTarget?: EarthFocusTarget | null;
}

type LayerMode = 'satellite' | 'streets' | 'dark';

function precisionExplanation(precision: string, isAr: boolean): string {
  switch (precision) {
    case 'exact_coords':
      return isAr ? 'إحداثيات دقيقة (GPS / ترويسة دقيقة)' : 'Exact GPS / Edge coordinates';
    case 'city_header':
      return isAr ? 'ترويسة المدينة من الشبكة (Edge/CDN)' : 'Network Edge/CDN city header';
    case 'timezone_city':
      return isAr ? 'استنتاج المدينة من المنطقة الزمنية' : 'Timezone-inferred city';
    default:
      return isAr ? 'مركز الدولة (تقدير عام)' : 'Country center fallback';
  }
}

export default function EarthInteractiveMap({
  report,
  places,
  liveNow,
  isAr,
  focusTarget,
}: EarthInteractiveMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const baseLayerRef = useRef<L.TileLayer | null>(null);
  const labelsLayerRef = useRef<L.TileLayer | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const heatLayerRef = useRef<L.LayerGroup | null>(null);
  const [layerMode, setLayerMode] = useState<LayerMode>('satellite');
  const [showHeatmap, setShowHeatmap] = useState<boolean>(true);
  const [showLiveEntries, setShowLiveEntries] = useState<boolean>(true);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      center: [26.8206, 30.8025], // Egypt / MENA center
      zoom: 4,
      minZoom: 2,
      maxZoom: 18,
      zoomControl: true,
    });
    mapRef.current = map;
    heatLayerRef.current = L.layerGroup().addTo(map);
    markersLayerRef.current = L.layerGroup().addTo(map);

    return () => {
      map.remove();
      mapRef.current = null;
      baseLayerRef.current = null;
      labelsLayerRef.current = null;
      heatLayerRef.current = null;
      markersLayerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (baseLayerRef.current) {
      map.removeLayer(baseLayerRef.current);
      baseLayerRef.current = null;
    }
    if (labelsLayerRef.current) {
      map.removeLayer(labelsLayerRef.current);
      labelsLayerRef.current = null;
    }

    if (layerMode === 'satellite') {
      baseLayerRef.current = L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        { attribution: 'Esri World Imagery', maxZoom: 18 },
      ).addTo(map);
      labelsLayerRef.current = L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
        { maxZoom: 18, opacity: 0.9 },
      ).addTo(map);
    } else if (layerMode === 'streets') {
      baseLayerRef.current = L.tileLayer(
        'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
        { attribution: 'OpenStreetMap', maxZoom: 18 },
      ).addTo(map);
    } else {
      baseLayerRef.current = L.tileLayer(
        'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
        { attribution: 'CartoDB', maxZoom: 18 },
      ).addTo(map);
    }
  }, [layerMode]);

  useEffect(() => {
    const group = markersLayerRef.current;
    if (!group) return;
    group.clearLayers();

    const activePlaceIds = new Set((liveNow?.activePlaces || []).map((p) => p.placeId));
    const maxVisits = Math.max(1, ...places.map((p) => p.visits));

    for (const place of places.slice(0, 120)) {
      if (!Number.isFinite(place.lat) || !Number.isFinite(place.lon)) continue;
      const isLive = activePlaceIds.has(place.id);
      const radius = Math.max(6, Math.min(20, 6 + (place.visits / maxVisits) * 14));
      const marker = L.circleMarker([place.lat, place.lon], {
        radius,
        color: isLive ? '#10b981' : '#f59e0b',
        weight: isLive ? 2.5 : 1.5,
        fillColor: isLive ? '#34d399' : '#fbbf24',
        fillOpacity: isLive ? 0.8 : 0.65,
      });

      const city = isAr ? place.cityAr : place.cityEn;
      const country = isAr ? countryNameAr(place.country) : countryNameEn(place.country);
      marker.bindPopup(
        `<div dir="${isAr ? 'rtl' : 'ltr'}" style="font-family:system-ui,sans-serif;min-width:190px;font-size:12px;">
          <div style="font-weight:800;font-size:13px;margin-bottom:4px;">${flagOfCountry(place.country)} ${city} — ${country}</div>
          <div>${isAr ? 'إجمالي الزيارات' : 'Total Visits'}: <b>${place.visits}</b></div>
          <div>${isAr ? 'زيارات اليوم' : 'Today'}: <b>${place.todayVisits}</b></div>
          <div>${isAr ? 'زوار فريدون' : 'Unique'}: <b>${place.uniqueVisitors}</b></div>
          <div style="color:#6b7280;font-size:11px;margin-top:4px;">${precisionExplanation(place.precision, isAr)}</div>
        </div>`,
      );
      marker.addTo(group);
    }

    // Also plot recent entries with IP & session info
    for (const entry of (report.recentEntries || []).slice(0, 20)) {
      if (!Number.isFinite(entry.lat) || !Number.isFinite(entry.lon)) continue;
      const dot = L.circleMarker([entry.lat, entry.lon], {
        radius: 4,
        color: '#38bdf8',
        weight: 1.5,
        fillColor: '#0284c7',
        fillOpacity: 0.9,
      });
      const ipText = entry.ipAddress || entry.ipMasked || '—';
      dot.bindPopup(
        `<div dir="${isAr ? 'rtl' : 'ltr'}" style="font-family:system-ui,sans-serif;min-width:210px;font-size:12px;">
          <div style="font-weight:800;margin-bottom:4px;">${flagOfCountry(entry.country)} ${isAr ? entry.cityAr : entry.cityEn}</div>
          <div>IP: <code dir="ltr">${ipText}</code></div>
          ${entry.sessionId ? `<div>${isAr ? 'الجلسة' : 'Session'}: <code dir="ltr">${entry.sessionId.slice(0, 14)}</code></div>` : ''}
          ${typeof entry.durationSec === 'number' ? `<div>${isAr ? 'المدة' : 'Duration'}: <b>${entry.durationSec}s</b></div>` : ''}
          <div style="color:#6b7280;font-size:11px;margin-top:4px;">${precisionExplanation(entry.precision, isAr)}</div>
        </div>`,
      );
      dot.addTo(group);
    }
  }, [places, report.recentEntries, liveNow, isAr]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focusTarget) return;
    if (!Number.isFinite(focusTarget.lat) || !Number.isFinite(focusTarget.lon)) return;

    map.flyTo([focusTarget.lat, focusTarget.lon], 12, { duration: 1.2 });
    const entry = focusTarget.entry;
    const ipText = entry?.ipAddress || entry?.ipMasked || '—';
    const html = `<div dir="${isAr ? 'rtl' : 'ltr'}" style="font-family:system-ui,sans-serif;min-width:220px;font-size:12px;">
      <div style="font-weight:800;font-size:13px;margin-bottom:4px;">📍 ${focusTarget.title}</div>
      ${focusTarget.subtitle ? `<div style="color:#374151;margin-bottom:4px;">${focusTarget.subtitle}</div>` : ''}
      ${entry ? `
        <div><b>IP:</b> <code dir="ltr">${ipText}</code></div>
        ${entry.sessionId ? `<div><b>${isAr ? 'الجلسة الموحدة' : 'Session'}:</b> <code dir="ltr">${entry.sessionId.slice(0, 14)}</code></div>` : ''}
        ${typeof entry.durationSec === 'number' ? `<div><b>${isAr ? 'مدة البقاء' : 'Duration'}:</b> ${entry.durationSec}s</div>` : ''}
        <div style="color:#059669;font-size:11px;margin-top:4px;">${precisionExplanation(entry.precision, isAr)}</div>
      ` : ''}
    </div>`;

    L.popup().setLatLng([focusTarget.lat, focusTarget.lon]).setContent(html).openOn(map);
  }, [focusTarget, isAr]);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-1.5">
          {(['satellite', 'streets', 'dark'] as LayerMode[]).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setLayerMode(mode)}
              className={`px-2.5 py-1 rounded-lg font-bold border transition ${
                layerMode === mode
                  ? 'bg-emerald-600 text-white border-emerald-500'
                  : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-50'
              }`}
            >
              {mode === 'satellite'
                ? isAr ? '🛰️ قمر صناعي (Google Earth)' : '🛰️ Satellite'
                : mode === 'streets'
                  ? isAr ? '🗺️ خريطة المدن والشوارع' : '🗺️ Streets'
                  : isAr ? '🌑 الوضع الليلي' : '🌑 Dark'}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setShowHeatmap((v) => !v)}
            className={`px-2.5 py-1 rounded-lg font-bold border transition ${
              showHeatmap
                ? 'bg-rose-600 text-white border-rose-500'
                : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-50'
            }`}
          >
            {isAr ? '🔥 الخريطة الحرارية' : '🔥 Heatmap'}
          </button>
          <button
            type="button"
            onClick={() => setShowLiveEntries((v) => !v)}
            className={`px-2.5 py-1 rounded-lg font-bold border transition ${
              showLiveEntries
                ? 'bg-sky-600 text-white border-sky-500'
                : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-50'
            }`}
          >
            {isAr ? '📍 الدخول الفعلي' : '📍 Live Entries'}
          </button>
        </div>
        <span className="text-[11px] text-stone-500">
          {isAr
            ? 'اضغط على أي مدينة أو دخول لعرض التفسير المكاني والـ IP'
            : 'Click any city or entry for spatial & IP explanation'}
        </span>
      </div>

      <div
        ref={containerRef}
        className="w-full h-[420px] rounded-2xl overflow-hidden border border-stone-200 shadow-inner z-0"
      />
    </div>
  );
}
