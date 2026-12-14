import { Link } from 'react-router-dom';
import { Star, Clock, MapPin, Bike, ShoppingBag, Package } from 'lucide-react';

function AvailabilityDot({ open }) {
  return (
    <span className={`inline-block w-2 h-2 rounded-full ${open ? 'bg-green-500' : 'bg-red-400'}`} />
  );
}

export default function StoreCard({ store }) {
  const {
    store_id, store_name, store_logo_url, address_line,
    distance_km, avg_rating, review_count,
    opens_at, closes_at, delivery_enabled, pickup_enabled,
    approval_status, is_open,
  } = store;

  if (approval_status !== 'approved') return null;

  return (
    <Link to={`/stores/${store_id}`}
          className="card block overflow-hidden group transition-all duration-200">

      {/* Store banner / logo area */}
      <div className="relative h-36 bg-gradient-to-br from-mint to-primary/10 overflow-hidden">
        {store_logo_url ? (
          <img
            src={store_logo_url}
            alt={store_name}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <ShoppingBag className="w-12 h-12 text-primary/30" />
          </div>
        )}

        {/* Open / Closed badge */}
        <div className="absolute top-3 right-3">
          <span className={`badge text-xs font-semibold
            ${is_open ? 'bg-green-50 text-green-700 border border-green-200'
                       : 'bg-red-50 text-red-600 border border-red-200'}`}>
            <AvailabilityDot open={is_open} />
            <span className="ml-1.5">{is_open ? 'Open' : 'Closed'}</span>
          </span>
        </div>
      </div>

      {/* Info */}
      <div className="p-4 space-y-3">
        <div>
          <h3 className="font-semibold text-text text-base leading-tight group-hover:text-primary transition-colors">
            {store_name}
          </h3>
          <p className="text-xs text-text-muted mt-1 flex items-center gap-1 line-clamp-1">
            <MapPin className="w-3 h-3 shrink-0" />
            {address_line}
          </p>
        </div>

        {/* Rating + distance */}
        <div className="flex items-center justify-between text-sm">
          <div className="flex items-center gap-1 text-text">
            <Star className="w-3.5 h-3.5 text-accent-yellow fill-accent-yellow" />
            <span className="font-semibold">{Number(avg_rating).toFixed(1)}</span>
            <span className="text-text-light text-xs">({review_count})</span>
          </div>

          {distance_km != null && (
            <span className="text-xs text-text-muted font-medium">
              {distance_km < 1
                ? `${Math.round(distance_km * 1000)} m`
                : `${Number(distance_km).toFixed(1)} km`}
            </span>
          )}
        </div>

        {/* Hours + fulfillment */}
        <div className="flex items-center justify-between pt-1 border-t border-border">
          <div className="flex items-center gap-1 text-xs text-text-muted">
            <Clock className="w-3 h-3" />
            {opens_at?.slice(0,5)} – {closes_at?.slice(0,5)}
          </div>
          <div className="flex items-center gap-2">
            {delivery_enabled && (
              <span title="Home delivery" className="text-primary">
                <Bike className="w-3.5 h-3.5" />
              </span>
            )}
            {pickup_enabled && (
              <span title="Self-pickup" className="text-text-muted">
                <Package className="w-3.5 h-3.5" />
              </span>
            )}
          </div>
        </div>
      </div>
    </Link>
  );
}
