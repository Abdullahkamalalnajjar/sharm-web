import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Bike, Clock } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { api } from '@/api/client';
import { SoftCard } from '@/components/ui';
import { onDriverLocation } from '@/lib/driverLocationLive';
import { googleMapsKey, loadGoogleMaps } from '@/lib/googleMaps';
import { t } from '@/lib/i18n';

interface OrderDriverLocation {
  driverId: number | null;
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

const EVERY_MS = 15_000;
/** The driver's phone reports every ~4 s: each move is spread over this long, so the marker glides. */
const GLIDE_MS = 3_800;
/** Farther than this (meters) is a jump, not a drive: no glide. */
const GLIDE_MAX_M = 2_000;
const BRAND = '#9b1b30';

const driverSvg =
  'data:image/svg+xml;charset=UTF-8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="38" height="38"><circle cx="19" cy="19" r="16" fill="${BRAND}" stroke="#fff" stroke-width="3"/><text x="19" y="25" font-size="17" text-anchor="middle">🛵</text></svg>`,
  );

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

/** Moves the marker smoothly from where it is to [to] over GLIDE_MS (a far jump is instant). */
function glideTo(
  maps: typeof google.maps,
  marker: google.maps.Marker,
  to: google.maps.LatLngLiteral,
  frame: { current: number },
) {
  cancelAnimationFrame(frame.current);
  const from = marker.getPosition();
  const target = new maps.LatLng(to);
  if (!from || maps.geometry.spherical.computeDistanceBetween(from, target) > GLIDE_MAX_M) {
    marker.setPosition(target);
    return;
  }
  const start = performance.now();
  const step = (now: number) => {
    const k = Math.min(1, (now - start) / GLIDE_MS);
    marker.setPosition(maps.geometry.spherical.interpolate(from, target, k));
    if (k < 1) frame.current = requestAnimationFrame(step);
  };
  frame.current = requestAnimationFrame(step);
}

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

  // Live positions between the polls: only this order's driver.
  const driverId = loc?.driverId ?? null;
  useEffect(() => {
    if (driverId == null) return;
    return onDriverLocation((e) => {
      if (e.driverId !== driverId) return;
      setLoc((prev) => (prev ? { ...prev, latitude: e.latitude, longitude: e.longitude, updatedUtc: e.updatedUtc } : prev));
    });
  }, [driverId]);

  const hasDriver = loc?.latitude != null && loc?.longitude != null;

  // Google map (needed to show the Google route line); OpenStreetMap only when no browser key is set, and then
  // without the route line (Google's terms allow Routes results on a Google map only).
  const gmap = useRef<google.maps.Map | null>(null);
  const gLayers = useRef<{ driver?: google.maps.Marker; destination?: google.maps.Marker; route?: google.maps.Polyline }>({});
  const [mapFailed, setMapFailed] = useState(false);
  const glide = useRef(0);

  useEffect(() => {
    if (!hasDriver || !el.current || !loc || !googleMapsKey) return;
    let cancelled = false;
    loadGoogleMaps()
      .then((maps) => {
        if (cancelled || !el.current) return;
        const driver = { lat: loc.latitude!, lng: loc.longitude! };
        const destination = { lat: loc.destinationLatitude, lng: loc.destinationLongitude };
        if (!gmap.current) {
          gmap.current = new maps.Map(el.current, {
            center: driver,
            zoom: 14,
            streetViewControl: false,
            mapTypeControl: false,
            fullscreenControl: true,
            clickableIcons: false,
          });
        }
        const layers = gLayers.current;
        layers.destination ??= new maps.Marker({ map: gmap.current, title: t('عنوان الزبون') });
        layers.destination.setPosition(destination);
        layers.driver ??= new maps.Marker({
          map: gmap.current,
          zIndex: 2,
          icon: { url: driverSvg, scaledSize: new maps.Size(38, 38), anchor: new maps.Point(19, 19) },
        });
        glideTo(maps, layers.driver, driver, glide);
        const path = loc.routePolyline ? maps.geometry.encoding.decodePath(loc.routePolyline) : [];
        layers.route ??= new maps.Polyline({ map: gmap.current, strokeColor: BRAND, strokeOpacity: 0.85, strokeWeight: 5 });
        layers.route.setPath(path);
        // Frame everything once; later refreshes keep the admin's own zoom.
        if (!fitted.current) {
          fitted.current = true;
          const bounds = new maps.LatLngBounds();
          [driver, destination, ...path].forEach((p) => bounds.extend(p));
          gmap.current.fitBounds(bounds, 40);
          maps.event.addListenerOnce(gmap.current, 'idle', () => {
            if ((gmap.current?.getZoom() ?? 0) > 16) gmap.current?.setZoom(16);
          });
        }
      })
      .catch(() => !cancelled && setMapFailed(true));
    return () => {
      cancelled = true;
    };
  }, [loc, hasDriver]);

  useEffect(() => {
    if (!hasDriver || !el.current || !loc || googleMapsKey) return;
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
    L.marker(destination, { icon: destinationIcon }).addTo(layer.current!);
    L.marker(driver, { icon: driverIcon }).addTo(layer.current!);
    // Frame both once; later refreshes keep the admin's own zoom.
    if (!fitted.current) {
      fitted.current = true;
      map.current.fitBounds(L.latLngBounds([driver, destination]), { padding: [40, 40], maxZoom: 16 });
    }
  }, [loc, hasDriver]);

  useEffect(
    () => () => {
      cancelAnimationFrame(glide.current);
      map.current?.remove();
    },
    [],
  );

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
      {hasDriver && mapFailed ? (
        <p className="px-4 pb-5 pt-1 text-center text-sm text-ink-3">{t('الخريطة مش راضية تحمّل')}</p>
      ) : hasDriver ? (
        <div ref={el} className="h-64 w-full" />
      ) : (
        <p className="px-4 pb-5 pt-1 text-center text-sm text-ink-3">
          {failed ? t('مقدرناش نجيب مكان المندوب') : loc ? t('المندوب لسه مبعتش مكانه. بيظهر لما يفتح الأبلكيشن وهو معاه الطلب.') : t('بيحمّل…')}
        </p>
      )}
    </SoftCard>
  );
}
