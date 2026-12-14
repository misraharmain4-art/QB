import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

const CONTENT = {
  faq: {
    title: 'Partner & Customer FAQs',
    items: [
      { q: 'How fast is QuickBasket delivery?', a: 'Most neighbourhood orders are delivered within 30 minutes from nearby partner stores.' },
      { q: 'How do shopkeepers register a store?', a: 'Sign up as a Shopkeeper, go to My Store, submit your store details, and an admin approves your listing.' },
      { q: 'How do delivery partners receive orders?', a: 'Once approved by an admin, go online on your Delivery Dashboard to accept nearby ready orders.' },
    ],
  },
  terms: {
    title: 'Terms & Conditions',
    items: [
      { q: 'Marketplace Usage', a: 'QuickBasket connects neighbourhood grocery stores, customers, and delivery partners for local fulfillment.' },
      { q: 'Order Cancellation', a: 'Orders may be cancelled by customers while in placed or confirmed status before store preparation begins.' },
    ],
  },
  privacy: {
    title: 'Privacy Policy',
    items: [
      { q: 'Account Information', a: 'We store only the name, email, delivery addresses, and order history required to fulfill orders.' },
      { q: 'Location Data', a: 'Delivery partner GPS coordinates are used solely to coordinate active deliveries.' },
    ],
  },
};

export default function InfoPage({ type = 'faq' }) {
  const data = CONTENT[type] || CONTENT.faq;
  return (
    <div className="page-container py-10 max-w-2xl space-y-6">
      <Link to="/" className="inline-flex items-center gap-1.5 text-sm text-text-muted hover:text-primary">
        <ArrowLeft className="w-4 h-4" /> Back to Home
      </Link>
      <h1 className="section-title">{data.title}</h1>
      <div className="space-y-4">
        {data.items.map(({ q, a }) => (
          <div key={q} className="card p-5 space-y-1.5">
            <h2 className="font-semibold text-text">{q}</h2>
            <p className="text-sm text-text-muted leading-relaxed">{a}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
