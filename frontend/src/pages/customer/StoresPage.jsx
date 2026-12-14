import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, SlidersHorizontal, MapPin, Navigation, X, ShoppingBag } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import api from '../../services/api';
import { useLocation } from '../../context/LocationContext';
import StoreCard from '../../components/common/StoreCard';
import CategoryCard from '../../components/common/CategoryCard';
import { StoreCardSkeleton } from '../../components/common/SkeletonCard';
import EmptyState from '../../components/common/EmptyState';

function isStoreOpenNow(opensAt, closesAt) {
  if (!opensAt || !closesAt) return true;
  const now = new Date();
  const hhmm = now.toTimeString().slice(0, 5);
  return hhmm >= opensAt.slice(0, 5) && hhmm <= closesAt.slice(0, 5);
}

const sortOptions = [
  { value: 'distance', label: 'Nearest First' },
  { value: 'rating',   label: 'Best Rated' },
  { value: 'name',     label: 'Name A–Z' },
];

export default function StoresPage() {
  const { location, detecting, detectGPS, openPicker } = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch]   = useState(searchParams.get('q') || '');
  const activeCategory        = searchParams.get('category') || '';
  const [sortBy, setSortBy]   = useState('distance');
  const [filterOpen, setFilterOpen] = useState(false);
  const [onlyOpen, setOnlyOpen]     = useState(false);
  const [onlyDelivery, setOnlyDelivery] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['stores', 'list', location.lat, location.lng, search, activeCategory, sortBy, onlyDelivery],
    queryFn: () => {
      const params = new URLSearchParams({
        lat: String(location.lat),
        lng: String(location.lng),
        sort: sortBy,
        limit: '24',
      });
      if (search)         params.set('q', search);
      if (activeCategory) params.set('category', activeCategory);
      if (onlyDelivery)   params.set('delivery_enabled', '1');
      return api.get(`/stores?${params}`).then((r) => r.data.data);
    },
    keepPreviousData: true,
  });

  const { data: categories } = useQuery({
    queryKey: ['categories'],
    queryFn: () => api.get('/categories').then((r) => r.data.data),
  });

  const stores = (data?.stores || data || [])
    .map((s) => ({ ...s, is_open: isStoreOpenNow(s.opens_at, s.closes_at) }))
    .filter((s) => !onlyOpen || s.is_open);

  const handleSearch = (e) => {
    e.preventDefault();
    setSearchParams(search ? { q: search } : {});
  };

  return (
    <div className="page-container py-8">

      {/* Header */}
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="section-title">Grocery Stores Near You</h1>
          <p className="text-text-muted text-sm mt-1 flex flex-wrap items-center gap-1.5">
            <MapPin className={`w-3.5 h-3.5 ${location.source === 'gps' ? 'text-green-600' : 'text-primary'}`} />
            <span>
              {location.label || location.city}
              {location.source === 'gps' && location.accuracy ? ` (GPS ±${location.accuracy}m)` : ''}
            </span>
            <span>· Showing {stores.length} store{stores.length !== 1 ? 's' : ''}</span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => detectGPS({ silent: false })}
            disabled={detecting}
            className="btn-outline text-xs py-2 px-3 gap-1.5"
          >
            <Navigation className="w-3.5 h-3.5 text-primary" />
            {detecting ? 'Detecting…' : 'Refresh GPS'}
          </button>
          <button
            type="button"
            onClick={openPicker}
            className="btn-ghost text-xs py-2 px-3 border border-border"
          >
            Change Location
          </button>
        </div>
      </div>

      {/* Search + filter bar */}
      <div className="flex gap-3 mb-6">
        <form onSubmit={handleSearch} className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-light" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search stores or products…"
            className="input pl-9 py-2.5 text-sm"
          />
        </form>
        <button
          onClick={() => setFilterOpen((v) => !v)}
          className={`btn-outline flex items-center gap-2 text-sm px-4 ${filterOpen ? 'bg-mint' : ''}`}
        >
          <SlidersHorizontal className="w-4 h-4" />
          <span className="hidden sm:inline">Filters</span>
          {(onlyOpen || onlyDelivery) && (
            <span className="w-2 h-2 bg-primary rounded-full" />
          )}
        </button>
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
          className="input text-sm py-2.5 max-w-[160px] hidden md:block"
        >
          {sortOptions.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      </div>

      {/* Filter panel */}
      {filterOpen && (
        <div className="card-flat p-4 mb-5 flex flex-wrap gap-4 animate-slide-up">
          <label className="flex items-center gap-2 cursor-pointer select-none">
            <input type="checkbox" checked={onlyOpen}
                   onChange={(e) => setOnlyOpen(e.target.checked)}
                   className="w-4 h-4 accent-primary rounded" />
            <span className="text-sm font-medium">Open now</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer select-none">
            <input type="checkbox" checked={onlyDelivery}
                   onChange={(e) => setOnlyDelivery(e.target.checked)}
                   className="w-4 h-4 accent-primary rounded" />
            <span className="text-sm font-medium">Home delivery available</span>
          </label>
          {(onlyOpen || onlyDelivery) && (
            <button onClick={() => { setOnlyOpen(false); setOnlyDelivery(false); }}
                    className="flex items-center gap-1 text-xs text-text-muted hover:text-red-500 transition-colors">
              <X className="w-3 h-3" /> Clear filters
            </button>
          )}
        </div>
      )}

      {/* Categories horizontal scroll */}
      {categories?.length > 0 && (
        <div className="mb-8">
          <p className="text-sm font-semibold text-text-muted mb-3">Browse by category</p>
          <div className="flex gap-3 overflow-x-auto pb-1 scrollbar-hide">
            {categories.map((cat) => (
              <div key={cat.category_id} className="shrink-0">
                <CategoryCard category={cat} />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Store grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {Array.from({ length: 6 }).map((_, i) => <StoreCardSkeleton key={i} />)}
        </div>
      ) : stores.length === 0 ? (
        <EmptyState
          icon={ShoppingBag}
          title="No stores found"
          description="Try adjusting your search or removing filters."
          action={
            <button onClick={() => { setSearch(''); setOnlyOpen(false); setOnlyDelivery(false); }}
                    className="btn-secondary">
              Clear search
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {stores.map((store) => (
            <StoreCard key={store.store_id} store={store} />
          ))}
        </div>
      )}
    </div>
  );
}
