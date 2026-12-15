import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { MapPin, Navigation, Search, X, CheckCircle2, AlertTriangle, Loader2 } from 'lucide-react';
import api from '../services/api';
import toast from 'react-hot-toast';

const STORAGE_KEY = 'qb_location';

const DEFAULT_LOCATION = {
  lat: 17.385044,
  lng: 78.486671,
  label: 'Hyderabad',
  city: 'Hyderabad',
  state: 'Telangana',
  pincode: '500001',
  address_line1: '',
  accuracy: null,
  source: 'default',
  updatedAt: null,
};

const LocationContext = createContext(null);

export function haversineKm(lat1, lng1, lat2, lng2) {
  if ([lat1, lng1, lat2, lng2].some((v) => v == null || Number.isNaN(Number(v)))) return null;
  const toRad = (d) => (Number(d) * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(Number(lat2) - Number(lat1));
  const dLng = toRad(Number(lng2) - Number(lng1));
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function loadStoredLocation() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? { ...DEFAULT_LOCATION, ...JSON.parse(raw) } : DEFAULT_LOCATION;
  } catch {
    return DEFAULT_LOCATION;
  }
}

export function LocationProvider({ children }) {
  const [location, setLocation] = useState(loadStoredLocation);
  const [detecting, setDetecting] = useState(false);
  const [permissionState, setPermissionState] = useState('prompt');
  const [gpsError, setGpsError] = useState(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const watchIdRef = useRef(null);
  const lastWatchCoordsRef = useRef(null);

  const saveLocation = useCallback((loc) => {
    setLocation(loc);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(loc));
    } catch {
      /* ignore storage errors */
    }
  }, []);

  const detectGPS = useCallback(async ({ silent = false } = {}) => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      const msg = 'GPS geolocation is not supported by this browser.';
      setGpsError(msg);
      if (!silent) toast.error(msg);
      return null;
    }

    setDetecting(true);
    setGpsError(null);

    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          const lat = pos.coords.latitude;
          const lng = pos.coords.longitude;
          const accuracy = Math.round(pos.coords.accuracy || 0);

          let resolved = {
            lat,
            lng,
            accuracy,
            label: `GPS (${lat.toFixed(3)}, ${lng.toFixed(3)})`,
            city: 'Current GPS',
            state: '',
            pincode: '',
            address_line1: '',
            source: 'gps',
            updatedAt: new Date().toISOString(),
          };

          try {
            const { data } = await api.get(`/location/reverse?lat=${lat}&lng=${lng}`);
            if (data?.data) {
              resolved = {
                ...resolved,
                ...data.data,
                lat,
                lng,
                accuracy,
                source: 'gps',
                updatedAt: new Date().toISOString(),
              };
            }
          } catch {
            /* keep coordinate fallback */
          }

          setPermissionState('granted');
          saveLocation(resolved);
          lastWatchCoordsRef.current = { lat, lng };
          setDetecting(false);
          if (!silent) toast.success(`Live GPS active: ${resolved.label}`);
          resolve(resolved);
        },
        (err) => {
          const msg =
            err.code === 1
              ? 'Location permission denied. Enable GPS access in your browser site settings.'
              : err.code === 2
                ? 'GPS position unavailable right now.'
                : 'GPS request timed out. Please try again.';
          if (err.code === 1) setPermissionState('denied');
          setGpsError(msg);
          setDetecting(false);
          if (!silent) toast.error(msg);
          resolve(null);
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
      );
    });
  }, [saveLocation]);

  // Monitor permission state, auto-detect GPS on mount, and keep live watch active when granted
  useEffect(() => {
    let mounted = true;

    const startWatch = () => {
      if (!('geolocation' in navigator) || watchIdRef.current !== null) return;
      watchIdRef.current = navigator.geolocation.watchPosition(
        async (pos) => {
          if (!mounted) return;
          const lat = pos.coords.latitude;
          const lng = pos.coords.longitude;
          const prev = lastWatchCoordsRef.current;
          const movedKm = prev ? haversineKm(prev.lat, prev.lng, lat, lng) : 999;
          if (movedKm < 0.1) return; // avoid redundant reverse-geocode calls for tiny jitter
          lastWatchCoordsRef.current = { lat, lng };
          const accuracy = Math.round(pos.coords.accuracy || 0);
          let resolved = {
            lat,
            lng,
            accuracy,
            label: `GPS (${lat.toFixed(3)}, ${lng.toFixed(3)})`,
            city: 'Current GPS',
            state: '',
            pincode: '',
            address_line1: '',
            source: 'gps',
            updatedAt: new Date().toISOString(),
          };
          try {
            const { data } = await api.get(`/location/reverse?lat=${lat}&lng=${lng}`);
            if (data?.data) {
              resolved = { ...resolved, ...data.data, lat, lng, accuracy, source: 'gps', updatedAt: new Date().toISOString() };
            }
          } catch {
            /* keep coordinate fallback */
          }
          if (mounted) saveLocation(resolved);
        },
        () => {},
        { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 }
      );
    };

    if (navigator.permissions?.query) {
      navigator.permissions
        .query({ name: 'geolocation' })
        .then((status) => {
          if (!mounted) return;
          setPermissionState(status.state);
          if (status.state === 'granted') startWatch();
          status.onchange = () => {
            if (!mounted) return;
            setPermissionState(status.state);
            if (status.state === 'granted') {
              detectGPS({ silent: true });
              startWatch();
            }
          };
        })
        .catch(() => {});
    }

    // Always attempt live GPS unlock on load
    detectGPS({ silent: true }).then((res) => {
      if (res && mounted) startWatch();
    });

    return () => {
      mounted = false;
      if (watchIdRef.current !== null && 'geolocation' in navigator) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    };
  }, [detectGPS, saveLocation]);

  const setManualLocation = useCallback(
    (loc) => {
      const next = {
        ...DEFAULT_LOCATION,
        ...loc,
        source: 'manual',
        accuracy: null,
        updatedAt: new Date().toISOString(),
      };
      saveLocation(next);
      toast.success(`Location set to ${next.label || next.city}`);
      setPickerOpen(false);
    },
    [saveLocation]
  );

  return (
    <LocationContext.Provider
      value={{
        location,
        detecting,
        permissionState,
        gpsError,
        detectGPS,
        setManualLocation,
        openPicker: () => setPickerOpen(true),
        closePicker: () => setPickerOpen(false),
      }}
    >
      {children}
      {pickerOpen && (
        <LocationPickerModal
          location={location}
          detecting={detecting}
          permissionState={permissionState}
          gpsError={gpsError}
          onDetect={async () => {
            const res = await detectGPS({ silent: false });
            if (res) setPickerOpen(false);
          }}
          onSelect={setManualLocation}
          onClose={() => setPickerOpen(false)}
        />
      )}
    </LocationContext.Provider>
  );
}

function LocationPickerModal({ location, detecting, permissionState, gpsError, onDetect, onSelect, onClose }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const { data } = await api.get(`/location/search?q=${encodeURIComponent(query)}`);
        if (active) setResults(data?.data || []);
      } catch {
        if (active) setResults([]);
      } finally {
        if (active) setSearching(false);
      }
    }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in">
      <div className="bg-surface rounded-2xl border border-border shadow-xl w-full max-w-md overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <div className="flex items-center gap-2">
            <MapPin className="w-5 h-5 text-primary" />
            <h3 className="font-display font-bold text-text">Your Delivery Location</h3>
          </div>
          <button onClick={onClose} className="btn-ghost p-1.5 rounded-lg" aria-label="Close">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Current status */}
          <div className="p-3.5 rounded-xl bg-mint/60 border border-primary/20 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wide text-primary flex items-center gap-1.5">
                {location.source === 'gps' ? (
                  <><CheckCircle2 className="w-3.5 h-3.5" /> Live GPS Active</>
                ) : (
                  <>Selected Location</>
                )}
              </p>
              <p className="text-sm font-bold text-text mt-0.5 truncate">{location.label || location.city}</p>
              <p className="text-xs text-text-muted mt-0.5">
                {Number(location.lat).toFixed(5)}, {Number(location.lng).toFixed(5)}
                {location.accuracy ? ` · ±${location.accuracy}m` : ''}
              </p>
            </div>
          </div>

          {/* Use current GPS button */}
          <button
            type="button"
            onClick={onDetect}
            disabled={detecting}
            className="btn-primary w-full justify-center gap-2 py-3"
          >
            {detecting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Navigation className="w-4 h-4" />}
            {detecting ? 'Detecting GPS location…' : 'Use My Current GPS Location'}
          </button>

          {(permissionState === 'denied' || gpsError) && (
            <div className="p-3 rounded-xl bg-yellow-50 border border-yellow-200 text-xs text-yellow-800 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-yellow-600" />
              <div>
                <p className="font-semibold">{gpsError || 'Browser location permission is blocked.'}</p>
                <p className="mt-0.5">
                  Click the site settings / lock icon next to the browser address bar and allow Location, then click above again.
                </p>
              </div>
            </div>
          )}

          {/* Search location */}
          <div>
            <label className="label">Or search city / area / PIN code</label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-light" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="e.g. Banjara Hills, 500034, Bengaluru…"
                className="input pl-9 py-2.5 text-sm"
              />
            </div>
          </div>

          <div className="max-h-48 overflow-y-auto space-y-1.5">
            {searching ? (
              <p className="text-xs text-text-muted text-center py-4">Searching locations…</p>
            ) : results.length === 0 ? (
              <p className="text-xs text-text-muted text-center py-4">No matching locations found.</p>
            ) : (
              results.map((r, idx) => (
                <button
                  key={`${r.lat}-${r.lng}-${idx}`}
                  type="button"
                  onClick={() =>
                    onSelect({
                      lat: r.lat,
                      lng: r.lng,
                      label: r.short_label || r.city || r.label,
                      city: r.city || r.short_label || 'Selected',
                      state: r.state || '',
                      pincode: r.pincode || '',
                    })
                  }
                  className="w-full text-left p-2.5 rounded-xl hover:bg-mint/70 border border-transparent hover:border-primary/20 transition-colors flex items-start gap-2.5"
                >
                  <MapPin className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                  <span className="text-sm text-text line-clamp-2">{r.label}</span>
                </button>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export const useLocation = () => {
  const ctx = useContext(LocationContext);
  if (!ctx) throw new Error('useLocation must be used inside <LocationProvider>');
  return ctx;
};
