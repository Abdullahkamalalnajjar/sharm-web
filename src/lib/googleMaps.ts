/**
 * Loads the Google Maps JavaScript API once (with the geometry library, for route polylines). The browser key
 * comes from VITE_GOOGLE_MAPS_API_KEY (restricted to the site's domains in Google Cloud); without it
 * [googleMapsKey] is empty and callers fall back to their own map.
 */
export const googleMapsKey: string = import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? '';

let loading: Promise<typeof google.maps> | null = null;

export function loadGoogleMaps(): Promise<typeof google.maps> {
  if (!googleMapsKey) return Promise.reject(new Error('VITE_GOOGLE_MAPS_API_KEY is not set'));
  if (window.google?.maps?.geometry) return Promise.resolve(window.google.maps);
  if (loading) return loading;
  loading = new Promise((resolve, reject) => {
    const callback = '__maridGoogleMapsReady';
    (window as unknown as Record<string, () => void>)[callback] = () => resolve(window.google.maps);
    const script = document.createElement('script');
    script.src =
      `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(googleMapsKey)}` +
      `&libraries=geometry&v=weekly&loading=async&callback=${callback}`;
    script.async = true;
    script.onerror = () => {
      loading = null;
      script.remove();
      reject(new Error('Google Maps failed to load'));
    };
    document.head.appendChild(script);
  });
  return loading;
}
