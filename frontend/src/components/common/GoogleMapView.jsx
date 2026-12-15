import { useEffect, useRef, useState } from 'react';
import { Loader } from '@googlemaps/js-api-loader';
import { MapPin, Navigation } from 'lucide-react';

const API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
const hasValidKey = Boolean(API_KEY && !API_KEY.includes('YOUR_GOOGLE_MAPS'));

export default function GoogleMapView({
  center,
  storeLocation,
  deliveryLocation,
  partnerLocation,
  height = '240px',
}) {
  const mapRef = useRef(null);
  const mapInstance = useRef(null);
  const partnerMarker = useRef(null);
  const [mapError, setMapError] = useState(false);

  const target = partnerLocation || deliveryLocation || storeLocation || center;

  useEffect(() => {
    if (!hasValidKey || !mapRef.current || !target?.lat || !target?.lng) return;
    let cancelled = false;

    const loader = new Loader({ apiKey: API_KEY, version: 'weekly' });
    loader
      .load()
      .then((google) => {
        if (cancelled || !mapRef.current) return;
        const map = new google.maps.Map(mapRef.current, {
          center: { lat: Number(target.lat), lng: Number(target.lng) },
          zoom: 14,
          disableDefaultUI: true,
          zoomControl: true,
        });
        mapInstance.current = map;

        if (storeLocation?.lat && storeLocation?.lng) {
          new google.maps.Marker({
            position: { lat: Number(storeLocation.lat), lng: Number(storeLocation.lng) },
            map,
            title: storeLocation.label || 'Store',
          });
        }
        if (deliveryLocation?.lat && deliveryLocation?.lng) {
          new google.maps.Marker({
            position: { lat: Number(deliveryLocation.lat), lng: Number(deliveryLocation.lng) },
            map,
            title: deliveryLocation.label || 'Delivery Address',
          });
        }
        if (partnerLocation?.lat && partnerLocation?.lng) {
          partnerMarker.current = new google.maps.Marker({
            position: { lat: Number(partnerLocation.lat), lng: Number(partnerLocation.lng) },
            map,
            title: 'Delivery Partner',
          });
        }
      })
      .catch(() => {
        if (!cancelled) setMapError(true);
      });

    return () => {
      cancelled = true;
    };
  }, [target?.lat, target?.lng]);

  useEffect(() => {
    if (partnerMarker.current && partnerLocation?.lat && partnerLocation?.lng) {
      partnerMarker.current.setPosition({
        lat: Number(partnerLocation.lat),
        lng: Number(partnerLocation.lng),
      });
    }
  }, [partnerLocation?.lat, partnerLocation?.lng]);

  if (!hasValidKey || mapError) {
    if (!target?.lat || !target?.lng) return null;
    return (
      <div className="rounded-xl border border-border bg-mint/40 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 text-sm">
          <MapPin className="w-4 h-4 text-primary shrink-0" />
          <div>
            <p className="font-semibold text-text">Map Coordinates</p>
            <p className="text-xs text-text-muted">
              {Number(target.lat).toFixed(5)}, {Number(target.lng).toFixed(5)}
            </p>
          </div>
        </div>
        <a
          href={`https://maps.google.com/?q=${target.lat},${target.lng}`}
          target="_blank"
          rel="noreferrer"
          className="btn-outline text-xs py-1.5 px-3 gap-1.5 bg-white"
        >
          <Navigation className="w-3.5 h-3.5 text-primary" /> Open in Google Maps
        </a>
      </div>
    );
  }

  return <div ref={mapRef} style={{ height }} className="w-full rounded-xl border border-border overflow-hidden" />;
}
