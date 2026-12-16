import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Bike, Clock } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { api } from '@/api/client';
import { SoftCard } from '@/components/ui';
import { t } from '@/lib/i18n';

interface OrderDriverLocation {
  latitude: number | null;
  longitude: number | null;
  updatedUtc: string | null;
  destinationLatitude: number;
  destinationLongitude: number;
  /** Road time and distance left to the customer (Google Routes); null when routing is off. */
  etaSeconds?: number | null;
  routeDistanceMeters?: number | null;
  /** Google encoded polyline of the road route from the driver to the customer. */
  routePolyline?: string | null;
}

/** Decodes a Google encoded polyline (precision 5). */
function decodePolyline(encoded: string): [number, number][] {
  const points: [number, number][] = [];
  let index = 0;
  let lat = 0;
  let lng = 0;
  const next = () => {
    let result = 0;
    let shift = 0;
    let b: number;
    do {
      b = encoded.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20 && index < encoded.length);
    return result & 1 ? ~(result >> 1) : result >> 1;
  };
  while (index < encoded.length) {
    lat += next();
    if (index >= encoded.length) break;
    lng += next();
    points.push([lat / 1e5, lng / 1e5]);
  }
  return points;
}

const EVERY_MS = 15_000;

const driverIcon = L.divIcon({
  className: '',
  html: '<div style="width:34px;height:34px;border-radius:50%;background:#9b1b30;border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.35);display:grid;place-items:center;color:#fff;font-size:17px">🛵</div>',
  iconSize: [34, 34],
  iconAnchor: [17, 17],
});
const destinationIcon = L.divIcon({
  className: '',
  html: '<div style="font-size:30px;line-height:30px">📍</div>',
  iconSize: [30, 30],
  iconAnchor: [15, 30],
});

function ago(utc: string): string {
  const minutes = Math.floor((Date.now() - new Date(utc.endsWith('Z') ? utc : `${utc}Z`).getTime()) / 60_000);
  if (minutes < 1) return t('دلوقتي');
  if (minutes < 60) return t('من {n} دقيقة', { n: minutes });
  return t('من {n} ساعة', { n: Math.floor(minutes / 60) });
}

/**
 * The admin's live map of an order's driver: the phone's last report (sent while delivering) and the
 * destination, refreshed every 15 seconds. The customer never sees it.
 */
export function DriverTrackingCard({ orderId }: { orderId: number }) {
  const [loc, setLoc] = useState<OrderDriverLocation | null>(null);
  const [failed, setFailed] = useState(false);
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const fitted = useRef(false);

  useEffect(() => {
    let cancelled = false;
    const load = () =>
      api
        .get<OrderDriverLocation>(`/api/admin/orders/${orderId}/driver-location`)
        .then((v) => !cancelled && (setLoc(v), setFailed(false)))
        .catch(() => !cancelled && setFailed(true));
    load();
    const id = window.setInterval(load, EVERY_MS);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [orderId]);

  const hasDriver = loc?.latitude != null && loc?.longitude != null;

  useEffect(() => {
    if (!hasDriver || !el.current || !loc) return;
    if (!map.current) {
      map.current = L.map(el.current, { zoomControl: true }).setView([loc.latitude!, loc.longitude!], 14);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap contributors',
      }).addTo(map.current);
      layer.current = L.layerGroup().addTo(map.current);
    }
    layer.current!.clearLayers();
    const driver = L.latLng(loc.latitude!, loc.longitude!);
    const destination = L.latLng(loc.destinationLatitude, loc.destinationLongitude);
    const route = loc.routePolyline ? decodePolyline(loc.routePolyline) : [];
    if (route.length > 1) {
      L.polyline(route, { color: '#9b1b30', weight: 5, opacity: 0.8 }).addTo(layer.current!);
    }
    L.marker(destination, { icon: destinationIcon }).addTo(layer.current!);
    L.marker(driver, { icon: driverIcon }).addTo(layer.current!);
    // Frame both once; later refreshes keep the admin's own zoom.
    if (!fitted.current) {
      fitted.current = true;
      map.current.fitBounds(L.latLngBounds([driver, destination, ...route]), { padding: [40, 40], maxZoom: 16 });
    }
  }, [loc, hasDriver]);

  useEffect(() => () => void map.current?.remove(), []);

  const stale = loc?.updatedUtc && Date.now() - new Date(loc.updatedUtc.endsWith('Z') ? loc.updatedUtc : `${loc.updatedUtc}Z`).getTime() > 5 * 60_000;

  return (
    <SoftCard className="overflow-hidden p-0">
      <div className="flex items-center gap-2 px-4 py-3">
        <Bike className="size-5 text-accent" />
        <span className="flex-1 font-extrabold text-ink">{t('مكان المندوب')}</span>
        {loc?.updatedUtc && <span className={stale ? 'text-xs text-warning' : 'text-xs text-ink-3'}>{ago(loc.updatedUtc)}</span>}
      </div>
      {hasDriver && loc?.etaSeconds != null && (
        <div className="flex items-center gap-2 px-4 pb-3 text-sm">
          <Clock className="size-4 text-brand" />
          <span className="font-bold text-ink">{t('يوصل خلال {n} دقيقة', { n: Math.max(1, Math.ceil(loc.etaSeconds / 60)) })}</span>
          {loc.routeDistanceMeters != null && (
            <span className="text-ink-3">• {t('{km} كم', { km: (loc.routeDistanceMeters / 1000).toFixed(1) })}</span>
          )}
        </div>
      )}
      {hasDriver ? (
        <div ref={el} className="h-64 w-full" />
      ) : (
        <p className="px-4 pb-5 pt-1 text-center text-sm text-ink-3">
          {failed ? t('مقدرناش نجيب مكان المندوب') : loc ? t('المندوب لسه مبعتش مكانه. بيظهر لما يفتح الأبلكيشن وهو معاه الطلب.') : t('بيحمّل…')}
        </p>
      )}
    </SoftCard>
  );
}
