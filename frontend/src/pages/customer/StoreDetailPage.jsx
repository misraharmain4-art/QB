import { useState } from 'react';
import { useParams, useSearchParams, Link } from 'react-router-dom';
import {
  Star, Clock, MapPin, Phone, Bike, Package2,
  ChevronRight, Search, SlidersHorizontal, Navigation
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import api from '../../services/api';
import { useLocation, haversineKm } from '../../context/LocationContext';
import ProductCard from '../../components/common/ProductCard';
import CategoryCard from '../../components/common/CategoryCard';
import StarRating from '../../components/common/StarRating';
import { ProductCardSkeleton } from '../../components/common/SkeletonCard';
import EmptyState from '../../components/common/EmptyState';
import LoadingSpinner from '../../components/common/LoadingSpinner';

export default function StoreDetailPage() {
  const { storeId }                       = useParams();
  const { location }                      = useLocation();
  const [searchParams, setSearchParams]   = useSearchParams();
  const [search, setSearch]               = useState('');
  const [activeCategory, setActiveCategory] = useState(searchParams.get('category') || null);

  // Store info
  const { data: storeData, isLoading: storeLoading } = useQuery({
    queryKey: ['store', storeId],
    queryFn: () => api.get(`/stores/${storeId}`).then((r) => r.data.data),
  });

  // Products / inventory
  const { data: inventoryData, isLoading: invLoading } = useQuery({
    queryKey: ['inventory', storeId, activeCategory, search],
    queryFn: () => {
      const params = new URLSearchParams({ limit: 48 });
      if (activeCategory) params.set('category', activeCategory);
      if (search)         params.set('q', search);
      return api.get(`/stores/${storeId}/products?${params}`).then((r) => r.data.data);
    },
    enabled: !!storeId,
    keepPreviousData: true,
  });

  // Categories
  const { data: categories } = useQuery({
    queryKey: ['categories'],
    queryFn: () => api.get('/categories').then((r) => r.data.data),
  });

  if (storeLoading) return <LoadingSpinner fullscreen />;
  if (!storeData)   return <p className="page-container py-16 text-center text-text-muted">Store not found.</p>;

  const store = storeData;
  const items = inventoryData?.items || inventoryData || [];
  const distanceKm = haversineKm(location.lat, location.lng, store.latitude, store.longitude);

  const selectCategory = (slug) => {
    setActiveCategory((prev) => (prev === slug ? null : slug));
    setSearchParams(slug ? { category: slug } : {});
  };

  return (
    <div>

      {/* Store header banner */}
      <div className="relative h-48 md:h-64 bg-gradient-to-br from-primary to-primary-dark overflow-hidden">
        {store.store_logo_url && (
          <img src={store.store_logo_url} alt={store.store_name}
               className="w-full h-full object-cover opacity-30" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" />
        {/* Breadcrumb */}
        <div className="absolute top-4 left-4 flex items-center gap-1 text-white/70 text-xs">
          <Link to="/" className="hover:text-white">Home</Link>
          <ChevronRight className="w-3 h-3" />
          <Link to="/stores" className="hover:text-white">Stores</Link>
          <ChevronRight className="w-3 h-3" />
          <span className="text-white font-medium">{store.store_name}</span>
        </div>
      </div>

      {/* Store info card – overlaps banner */}
      <div className="page-container">
        <div className="card -mt-16 relative z-10 p-5 md:p-6">
          <div className="flex flex-col sm:flex-row gap-4">
            {/* Logo */}
            <div className="w-16 h-16 rounded-xl bg-mint flex items-center justify-center shrink-0 overflow-hidden border-2 border-white shadow">
              {store.store_logo_url ? (
                <img src={store.store_logo_url} alt={store.store_name}
                     className="w-full h-full object-cover" />
              ) : (
                <Package2 className="w-8 h-8 text-primary/40" />
              )}
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-start gap-3 justify-between">
                <div>
                  <h1 className="font-display text-xl font-bold text-text">{store.store_name}</h1>
                  <p className="text-sm text-text-muted mt-1 flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 shrink-0" />
                    {store.address_line}, {store.pincode}
                  </p>
                </div>
                {/* Open / closed badge */}
                <span className="badge bg-green-50 text-green-700 border border-green-200">
                  <span className="w-1.5 h-1.5 rounded-full bg-green-500 mr-1.5" />
                  Open Now
                </span>
              </div>

              {/* Meta row */}
              <div className="flex flex-wrap items-center gap-4 mt-3 text-sm text-text-muted">
                <div className="flex items-center gap-1">
                  <Star className="w-3.5 h-3.5 text-accent-yellow fill-accent-yellow" />
                  <span className="font-semibold text-text">{Number(store.avg_rating).toFixed(1)}</span>
                  <span className="text-xs">({store.review_count} reviews)</span>
                </div>
                <div className="flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  {store.opens_at?.slice(0,5)} – {store.closes_at?.slice(0,5)}
                </div>
                {store.phone && (
                  <div className="flex items-center gap-1">
                    <Phone className="w-3.5 h-3.5" />
                    <a href={`tel:${store.phone}`} className="hover:text-primary">{store.phone}</a>
                  </div>
                )}
                {store.delivery_enabled && (
                  <div className="flex items-center gap-1 text-primary">
                    <Bike className="w-3.5 h-3.5" />
                    Home delivery
                  </div>
                )}
                {store.pickup_enabled && (
                  <div className="flex items-center gap-1 text-primary">
                    <Package2 className="w-3.5 h-3.5" />
                    Self-pickup
                  </div>
                )}
                {distanceKm != null && (
                  <div className="flex items-center gap-1 text-text-muted">
                    <Navigation className="w-3.5 h-3.5 text-primary" />
                    {distanceKm < 1 ? `${Math.round(distanceKm * 1000)} m away` : `${distanceKm.toFixed(1)} km away`}
                  </div>
                )}
                {store.latitude && store.longitude && (
                  <a
                    href={`https://maps.google.com/?q=${store.latitude},${store.longitude}`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-primary hover:underline font-medium flex items-center gap-1"
                  >
                    Directions
                  </a>
                )}
              </div>
            </div>
          </div>

          {store.description && (
            <p className="text-sm text-text-muted mt-4 border-t border-border pt-4">
              {store.description}
            </p>
          )}
        </div>
      </div>

      {/* Product section */}
      <div className="page-container mt-6 pb-16">

        {/* Category filter */}
        {categories?.length > 0 && (
          <div className="flex gap-2 overflow-x-auto pb-1 mb-5">
            <button
              onClick={() => selectCategory(null)}
              className={`shrink-0 px-4 py-2 rounded-xl text-sm font-semibold border transition-all
                ${!activeCategory
                  ? 'bg-primary text-white border-primary'
                  : 'bg-surface text-text-muted border-border hover:border-primary hover:text-primary'}`}
            >
              All
            </button>
            {categories.map((cat) => (
              <button
                key={cat.category_id}
                onClick={() => selectCategory(cat.slug)}
                className={`shrink-0 px-4 py-2 rounded-xl text-sm font-semibold border transition-all
                  ${activeCategory === cat.slug
                    ? 'bg-primary text-white border-primary'
                    : 'bg-surface text-text-muted border-border hover:border-primary hover:text-primary'}`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        )}

        {/* Search bar */}
        <div className="relative mb-6">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-light" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`Search in ${store.store_name}…`}
            className="input pl-9 py-2.5 text-sm"
          />
        </div>

        {/* Product grid */}
        {invLoading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {Array.from({ length: 10 }).map((_, i) => <ProductCardSkeleton key={i} />)}
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            icon={Package2}
            title="No products found"
            description="Try a different category or search term."
          />
        ) : (
          <>
            <p className="text-sm text-text-muted mb-4">{items.length} product{items.length !== 1 ? 's' : ''}</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
              {items.map((item) => (
                <ProductCard key={item.inventory_id} item={item} storeId={Number(storeId)} />
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
