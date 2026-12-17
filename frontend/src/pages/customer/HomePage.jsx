import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Search, MapPin, ChevronRight, Star, ArrowRight,
  ShieldCheck, Clock, Bike, Zap
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import api from '../../services/api';
import { useLocation } from '../../context/LocationContext';
import StoreCard from '../../components/common/StoreCard';
import CategoryCard from '../../components/common/CategoryCard';
import ProductCard from '../../components/common/ProductCard';
import { StoreCardSkeleton, ProductCardSkeleton } from '../../components/common/SkeletonCard';

// ── Hero Search ───────────────────────────────────────────────────────────────
function HeroSearch() {
  const [query, setQuery] = useState('');
  const navigate = useNavigate();
  const submit = (e) => {
    e.preventDefault();
    if (query.trim()) navigate(`/stores?q=${encodeURIComponent(query.trim())}`);
  };
  return (
    <form onSubmit={submit} className="flex gap-2 max-w-xl w-full">
      <div className="relative flex-1">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-text-light" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search for tomatoes, milk, bread…"
          className="w-full pl-12 pr-4 py-3.5 rounded-xl border border-white/20
                     bg-white/90 backdrop-blur text-text placeholder-text-light
                     focus:outline-none focus:ring-2 focus:ring-white/60 text-sm shadow-lg"
        />
      </div>
      <button type="submit"
              className="bg-accent-yellow hover:bg-yellow-400 text-text font-semibold
                         px-6 py-3.5 rounded-xl transition-colors shadow-lg shrink-0">
        Search
      </button>
    </form>
  );
}

// ── Feature pills ─────────────────────────────────────────────────────────────
const features = [
  { Icon: Zap,        label: '30-min delivery',     color: 'bg-yellow-50 text-yellow-700' },
  { Icon: ShieldCheck,label: 'Fresh & verified',    color: 'bg-green-50 text-green-700'  },
  { Icon: Clock,      label: 'Real-time stock',     color: 'bg-blue-50 text-blue-700'    },
  { Icon: Bike,       label: 'Track your order',    color: 'bg-purple-50 text-purple-700'},
];

// ── Section Header ─────────────────────────────────────────────────────────────
function SectionHeader({ title, subtitle, linkTo, linkLabel }) {
  return (
    <div className="flex items-end justify-between mb-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-text">{title}</h2>
        {subtitle && <p className="text-sm text-text-muted mt-1">{subtitle}</p>}
      </div>
      {linkTo && (
        <Link to={linkTo}
              className="flex items-center gap-1 text-sm font-semibold text-primary hover:text-primary-dark transition-colors">
          {linkLabel || 'View all'} <ChevronRight className="w-4 h-4" />
        </Link>
      )}
    </div>
  );
}

// ── Promo Banner ─────────────────────────────────────────────────────────────
function PromoBanner() {
  return (
    <div className="rounded-2xl overflow-hidden bg-gradient-to-r from-primary to-primary-dark
                    text-white p-6 md:p-8 flex flex-col md:flex-row items-center justify-between gap-6">
      <div className="space-y-2">
        <span className="badge bg-white/20 text-white text-xs font-semibold uppercase tracking-wider px-3 py-1">
          New Users
        </span>
        <h3 className="font-display text-2xl md:text-3xl font-bold leading-tight">
          Free delivery on<br />your first order!
        </h3>
        <p className="text-white/70 text-sm">Use code <strong className="text-accent-yellow">WELCOME50</strong> at checkout</p>
      </div>
      <Link to="/stores"
            className="bg-accent-yellow hover:bg-yellow-400 text-text font-bold
                       px-7 py-3 rounded-xl transition-colors whitespace-nowrap text-sm shadow-md">
        Order Now <ArrowRight className="inline w-4 h-4 ml-1" />
      </Link>
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function HomePage() {
  const { location, detecting, detectGPS, openPicker } = useLocation();

  const { data: categoriesData, isLoading: catLoading } = useQuery({
    queryKey: ['categories'],
    queryFn: () => api.get('/categories').then((r) => r.data.data),
  });

  const { data: storesData, isLoading: storesLoading } = useQuery({
    queryKey: ['stores', 'nearby', location.lat, location.lng],
    queryFn: () =>
      api.get(`/stores?lat=${location.lat}&lng=${location.lng}&sort=distance&limit=6`).then((r) => r.data.data),
  });

  const popularStoreId = (storesData?.stores || storesData || [])[0]?.store_id || 1;
  const { data: popularData, isLoading: prodLoading } = useQuery({
    queryKey: ['products', 'popular', popularStoreId],
    queryFn: () => api.get(`/stores/${popularStoreId}/products?limit=8`).then((r) => r.data.data),
  });

  return (
    <div>

      {/* ── Hero ──────────────────────────────────────────────────────────── */}
      <section className="relative bg-gradient-to-br from-primary via-primary to-primary-dark
                           overflow-hidden min-h-[400px] flex items-center">
        {/* Decorative circles */}
        <div className="absolute -right-20 -top-20 w-80 h-80 rounded-full bg-white/5" />
        <div className="absolute -left-10 -bottom-10 w-60 h-60 rounded-full bg-white/5" />
        <div className="absolute right-32 bottom-10 w-24 h-24 rounded-full bg-accent-yellow/10" />

        <div className="page-container relative z-10 py-14 md:py-16 flex items-center justify-between gap-10">
          <div className="max-w-2xl">
            {/* Location line */}
            <div className="flex flex-wrap items-center gap-2 text-white/80 text-sm mb-4">
              <MapPin className="w-4 h-4 text-accent-yellow" />
              <span>
                Delivering to <strong className="text-white">{location.label || location.city}</strong>
              </span>
              <button
                type="button"
                onClick={() => detectGPS({ silent: false })}
                disabled={detecting}
                className="text-accent-yellow hover:underline text-xs font-semibold ml-1"
              >
                {detecting ? 'Locating…' : 'Use GPS'}
              </button>
              <span className="text-white/40">·</span>
              <button
                type="button"
                onClick={openPicker}
                className="text-white/80 hover:text-white underline text-xs font-medium"
              >
                Change
              </button>
            </div>

            <h1 className="font-display text-4xl md:text-5xl font-bold text-white leading-tight mb-3">
              Your Neighbourhood<br />
              <span className="text-accent-yellow">Stores</span>,
              Just a Click Away.
            </h1>
            <p className="text-white/70 text-base mb-8 max-w-lg">
              More than quick delivery. A smarter way to shop locally — verified freshness, fair prices, and neighborhood stores.
            </p>

            <HeroSearch />

            {/* Feature pills */}
            <div className="flex flex-wrap gap-2 mt-6">
              {features.map(({ Icon, label, color }) => (
                <div key={label}
                     className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full
                                 ${color} text-xs font-semibold`}>
                  <Icon className="w-3.5 h-3.5" />
                  {label}
                </div>
              ))}
            </div>
          </div>

          <div className="hidden lg:block w-[360px] shrink-0">
            <img
              src="/images/hero-basket.svg"
              alt="Fresh groceries basket"
              className="w-full h-72 object-cover rounded-3xl shadow-2xl border-2 border-white/20"
            />
          </div>
        </div>
      </section>

      {/* ── Scroll-snap category row ───────────────────────────────────────── */}
      <section className="page-container mt-10">
        <SectionHeader title="Shop by Category" linkTo="/stores" />
        {catLoading ? (
          <div className="flex gap-3 overflow-x-auto pb-2">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="w-24 h-24 skeleton rounded-2xl shrink-0" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-11 gap-3">
            {(categoriesData || []).map((cat) => (
              <CategoryCard key={cat.category_id} category={cat} />
            ))}
          </div>
        )}
      </section>

      {/* ── Promo banner ───────────────────────────────────────────────────── */}
      <section className="page-container mt-10 grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2">
          <PromoBanner />
        </div>
        <div className="rounded-2xl bg-mint border border-primary/20 p-6 flex flex-col justify-between gap-4">
          <div>
            <span className="badge badge-green text-xs mb-2">Freshness · Zero-Waste</span>
            <h3 className="font-display text-xl font-bold text-text">Neighborhood Fresh & Zero-Waste Deals</h3>
            <p className="text-xs text-text-muted mt-1">Shop near-expiry verified batches at discounts & check Freshness Passports.</p>
          </div>
          <Link to="/deals" className="btn-primary text-sm justify-center">
            Explore Deals <ArrowRight className="w-4 h-4 ml-1" />
          </Link>
        </div>
      </section>

      {/* ── Nearby Stores ─────────────────────────────────────────────────── */}
      <section className="page-container mt-12">
        <SectionHeader
          title="Nearby Stores"
          subtitle="Grocery shops accepting orders right now"
          linkTo="/stores"
          linkLabel="View all stores"
        />
        {storesLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {Array.from({ length: 6 }).map((_, i) => <StoreCardSkeleton key={i} />)}
          </div>
        ) : (storesData?.stores || storesData || []).length === 0 ? (
          <p className="text-text-muted text-sm text-center py-10">
            No stores available in your area yet.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {(storesData?.stores || storesData || []).map((store) => (
              <StoreCard key={store.store_id} store={{ ...store, is_open: true }} />
            ))}
          </div>
        )}
      </section>

      {/* ── Popular products ───────────────────────────────────────────────── */}
      <section className="page-container mt-12">
        <SectionHeader
          title="Popular Right Now"
          subtitle="Most ordered items across nearby stores"
          linkTo={`/stores/${popularStoreId}`}
          linkLabel="See store"
        />
        {prodLoading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {Array.from({ length: 8 }).map((_, i) => <ProductCardSkeleton key={i} />)}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {(popularData?.items || popularData || []).slice(0, 8).map((item) => (
              <ProductCard key={item.inventory_id} item={item} storeId={popularStoreId} />
            ))}
          </div>
        )}
      </section>

      {/* ── Trust badges ──────────────────────────────────────────────────── */}
      <section className="page-container mt-16 mb-4">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
          {[
            { icon: '🛒', title: '500+ Products', sub: 'Across all categories' },
            { icon: '🏪', title: '3 Local Stores', sub: 'Verified & approved' },
            { icon: '⚡', title: 'Fast Delivery', sub: 'Within your area' },
            { icon: '⭐', title: '4.5 Avg Rating', sub: 'From happy customers' },
          ].map(({ icon, title, sub }) => (
            <div key={title} className="card-flat p-5 flex items-center gap-4">
              <div className="text-3xl">{icon}</div>
              <div>
                <p className="font-semibold text-text text-sm">{title}</p>
                <p className="text-xs text-text-muted">{sub}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

    </div>
  );
}
