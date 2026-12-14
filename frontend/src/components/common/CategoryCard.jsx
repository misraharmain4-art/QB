import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Leaf, Apple, Milk, Wheat as GrainIcon, Cookie, Coffee,
  Sparkles, Home, Snowflake, FlameKindling, Package
} from 'lucide-react';

// Map category slug → icon + colour
const categoryMeta = {
  vegetables:   { Icon: Leaf,          bg: 'bg-green-50',   text: 'text-green-700',  border: 'border-green-200' },
  fruits:       { Icon: Apple,         bg: 'bg-orange-50',  text: 'text-orange-600', border: 'border-orange-200' },
  dairy:        { Icon: Milk,          bg: 'bg-blue-50',    text: 'text-blue-600',   border: 'border-blue-200' },
  bakery:       { Icon: GrainIcon,     bg: 'bg-yellow-50',  text: 'text-yellow-700', border: 'border-yellow-200' },
  'rice-grains':{ Icon: GrainIcon,     bg: 'bg-amber-50',   text: 'text-amber-700',  border: 'border-amber-200' },
  snacks:       { Icon: Cookie,        bg: 'bg-pink-50',    text: 'text-pink-600',   border: 'border-pink-200' },
  beverages:    { Icon: Coffee,        bg: 'bg-teal-50',    text: 'text-teal-700',   border: 'border-teal-200' },
  'personal-care':{ Icon: Sparkles,    bg: 'bg-purple-50',  text: 'text-purple-600', border: 'border-purple-200' },
  household:    { Icon: Home,          bg: 'bg-slate-50',   text: 'text-slate-600',  border: 'border-slate-200' },
  'frozen-foods':{ Icon: Snowflake,    bg: 'bg-cyan-50',    text: 'text-cyan-600',   border: 'border-cyan-200' },
  'spices-masalas':{ Icon: FlameKindling, bg: 'bg-red-50', text: 'text-red-600',    border: 'border-red-200' },
};

export default function CategoryCard({ category, storeId }) {
  const { name, slug, icon_url } = category;
  const [imgError, setImgError] = useState(false);
  const meta = categoryMeta[slug] || { Icon: Package, bg: 'bg-mint', text: 'text-primary', border: 'border-mint-dark' };
  const { Icon, bg, text, border } = meta;

  const to = storeId
    ? `/stores/${storeId}?category=${slug}`
    : `/stores?category=${slug}`;

  return (
    <Link
      to={to}
      className={`flex flex-col items-center gap-2.5 p-3.5 rounded-2xl border ${bg} ${border}
                  hover:shadow-card transition-all duration-200 group min-w-[90px]`}
    >
      <div className={`w-14 h-14 rounded-xl flex items-center justify-center overflow-hidden ${bg} border ${border}
                       group-hover:scale-110 transition-transform duration-200`}>
        {icon_url && !imgError ? (
          <img
            src={icon_url}
            alt={name}
            onError={() => setImgError(true)}
            className="w-full h-full object-cover"
            loading="lazy"
          />
        ) : (
          <Icon className={`w-6 h-6 ${text}`} />
        )}
      </div>
      <span className={`text-xs font-semibold text-center leading-tight ${text}`}>
        {name}
      </span>
    </Link>
  );
}
