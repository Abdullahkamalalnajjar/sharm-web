/** A driver's new position, pushed live to admins over the notifications hub ("driverLocation"). */
export interface DriverLocationEvent {
  driverId: number;
  latitude: number;
  longitude: number;
  updatedUtc: string;
}

type Listener = (e: DriverLocationEvent) => void;
const listeners = new Set<Listener>();

/** Called by the hub connection for every "driverLocation" event. */
export function publishDriverLocation(e: DriverLocationEvent) {
  listeners.forEach((l) => l(e));
}

/** Listens to live driver positions; returns the unsubscribe function. */
export function onDriverLocation(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
