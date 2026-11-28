export type Fix = { lat: number; lng: number; accuracy: number };

export const CLASS_RADIUS = 28;

export const PLACES = [
  {
    id: "b7",
    label: "Rangsit University B7",
    detail: "Real class. The fence stays on Building B7.",
    lat: 13.9658043,
    lng: 100.5861506,
  },
  {
    id: "home",
    label: "Home (demo)",
    detail: "Demo only. The fence stays on the home location you shared.",
    lat: 13.970885209888129,
    lng: 100.61580024358004,
  },
  {
    id: "here",
    label: "Current location",
    detail: "Test anywhere. The pin starts on this phone and you can move it.",
    lat: 0,
    lng: 0,
  },
] as const;

export type PlaceId = (typeof PLACES)[number]["id"];

export function placeById(id: string) {
  return PLACES.find((place) => place.id === id) ?? null;
}

/** Location the phone shared for this test. Not used unless the mentor chooses the home demo. */
export const sharedTestFix: Fix = {
  lat: PLACES[1].lat,
  lng: PLACES[1].lng,
  accuracy: 35,
};

function toFix(pos: GeolocationPosition): Fix {
  return {
    lat: pos.coords.latitude,
    lng: pos.coords.longitude,
    accuracy: pos.coords.accuracy,
  };
}

function geoMessage(err: GeolocationPositionError) {
  if (err.code === 1) return "Location permission was denied. Allow it for this site and try again.";
  if (err.code === 2) return "This device could not find a location. Turn location on, or step near a window.";
  return "The location request timed out. Try again near a window.";
}

export function watchFixes(onFix: (fix: Fix) => void, onError: (message: string) => void) {
  if (typeof window === "undefined" || !window.isSecureContext || !navigator.geolocation) {
    onError("Location only works on a secure page in a browser that supports it.");
    return () => {};
  }
  const id = navigator.geolocation.watchPosition(
    (pos) => onFix(toFix(pos)),
    (err) => onError(geoMessage(err)),
    { enableHighAccuracy: true, maximumAge: 10000, timeout: 20000 },
  );
  return () => navigator.geolocation.clearWatch(id);
}

export function readFix(): Promise<Fix> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !window.isSecureContext) {
      reject(new Error("Location only works on a secure (https) page."));
      return;
    }
    if (!navigator.geolocation) {
      reject(new Error("This browser does not support location."));
      return;
    }
    const ask = (high: boolean, timeout: number, maximumAge: number, fail: (err: GeolocationPositionError) => void) => {
      navigator.geolocation.getCurrentPosition((pos) => resolve(toFix(pos)), fail, {
        enableHighAccuracy: high,
        timeout,
        maximumAge,
      });
    };
    ask(true, 8000, 20000, (err) => {
      if (err.code === 1) {
        reject(new Error(geoMessage(err)));
        return;
      }
      ask(false, 12000, 30000, (err2) => reject(new Error(geoMessage(err2))));
    });
  });
}
