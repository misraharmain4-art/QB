import { Link } from 'react-router-dom';
import { ShoppingCart, Mail, Phone, MapPin, Instagram, Twitter, Facebook } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="bg-[#105C39] text-white mt-16">
      <div className="page-container py-12">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">

          {/* Brand */}
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 bg-white/10 rounded-xl flex items-center justify-center">
                <ShoppingCart className="w-5 h-5 text-white" />
              </div>
              <span className="font-display text-xl font-bold">
                Quick<span className="text-accent-yellow">Basket</span>
              </span>
            </div>
            <p className="text-sm text-white/70 leading-relaxed">
              Your Neighbourhood Stores, Just a Click Away. Fresh groceries delivered to your door.
            </p>
            <div className="flex items-center gap-3">
              <a href="#" className="w-8 h-8 bg-white/10 rounded-lg flex items-center justify-center hover:bg-white/20 transition-colors">
                <Instagram className="w-4 h-4" />
              </a>
              <a href="#" className="w-8 h-8 bg-white/10 rounded-lg flex items-center justify-center hover:bg-white/20 transition-colors">
                <Twitter className="w-4 h-4" />
              </a>
              <a href="#" className="w-8 h-8 bg-white/10 rounded-lg flex items-center justify-center hover:bg-white/20 transition-colors">
                <Facebook className="w-4 h-4" />
              </a>
            </div>
          </div>

          {/* Quick links */}
          <div>
            <h4 className="font-semibold text-sm uppercase tracking-wider text-white/50 mb-4">Explore</h4>
            <ul className="space-y-2.5">
              {[
                { label: 'Browse Stores', to: '/stores' },
                { label: 'All Categories', to: '/stores' },
                { label: 'Special Offers', to: '/stores?filter=offers' },
                { label: 'New Arrivals', to: '/stores' },
              ].map((l) => (
                <li key={l.label}>
                  <Link to={l.to} className="text-sm text-white/70 hover:text-white transition-colors">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Business */}
          <div>
            <h4 className="font-semibold text-sm uppercase tracking-wider text-white/50 mb-4">Business</h4>
            <ul className="space-y-2.5">
              {[
                { label: 'Register Your Store', to: '/register?role=shopkeeper' },
                { label: 'Become a Delivery Partner', to: '/register?role=delivery_partner' },
                { label: 'Partner FAQs', to: '/faq' },
                { label: 'Terms & Conditions', to: '/terms' },
                { label: 'Privacy Policy', to: '/privacy' },
              ].map((l) => (
                <li key={l.label}>
                  <Link to={l.to} className="text-sm text-white/70 hover:text-white transition-colors">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact */}
          <div>
            <h4 className="font-semibold text-sm uppercase tracking-wider text-white/50 mb-4">Contact</h4>
            <ul className="space-y-3">
              <li className="flex items-start gap-3 text-sm text-white/70">
                <MapPin className="w-4 h-4 mt-0.5 shrink-0 text-accent-yellow" />
                QuickBasket HQ, Banjara Hills, Hyderabad, Telangana 500034
              </li>
              <li className="flex items-center gap-3 text-sm text-white/70">
                <Phone className="w-4 h-4 shrink-0 text-accent-yellow" />
                <a href="tel:+919000000000" className="hover:text-white transition-colors">+91 90000 00000</a>
              </li>
              <li className="flex items-center gap-3 text-sm text-white/70">
                <Mail className="w-4 h-4 shrink-0 text-accent-yellow" />
                <a href="mailto:support@quickbasket.in" className="hover:text-white transition-colors">
                  support@quickbasket.in
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-white/10 mt-10 pt-6 flex flex-col sm:flex-row
                        items-center justify-between gap-3 text-xs text-white/40">
          <span>© {new Date().getFullYear()} QuickBasket. All rights reserved.</span>
          <span>Made with ❤️ in Hyderabad</span>
        </div>
      </div>
    </footer>
  );
}
