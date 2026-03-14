'use client';

import { useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';

// ─── Types ─────────────────────────────────────────────────────────────────────

type Merchant = {
  id: string;
  name: string;
  category: string;
  distance: string;
  description: string;
  rating: number;
  reviews: number;
  offer: string;
  isAdult: boolean;
};

// ─── Mock Data ─────────────────────────────────────────────────────────────────

const MERCHANTS: Merchant[] = [
  // ── Regular merchants ──
  { id: '1',  name: 'The Coffee Lounge',         category: 'Café',       distance: '0.3 mi', description: 'Artisan coffee and fresh pastries',              rating: 4.8, reviews: 324, offer: '10% off all drinks',           isAdult: false },
  { id: '2',  name: 'StyleHub Boutique',          category: 'Fashion',    distance: '0.5 mi', description: 'Contemporary fashion and accessories',           rating: 4.6, reviews: 189, offer: 'Free shipping over £50',         isAdult: false },
  { id: '3',  name: 'Bella Italia',               category: 'Restaurant', distance: '0.8 mi', description: 'Authentic Italian cuisine since 1987',           rating: 4.7, reviews: 412, offer: '15% off your first visit',      isAdult: false },
  { id: '4',  name: 'FitLife Gym',                category: 'Fitness',    distance: '0.4 mi', description: 'State-of-the-art gym and fitness classes',       rating: 4.5, reviews: 256, offer: 'First month free',               isAdult: false },
  { id: '5',  name: 'The Bakehouse',              category: 'Café',       distance: '0.6 mi', description: 'Fresh baked goods and specialty coffee',         rating: 4.9, reviews: 178, offer: 'Buy 5 coffees get 1 free',      isAdult: false },
  { id: '6',  name: 'SportZone',                  category: 'Fitness',    distance: '1.2 mi', description: 'Sports equipment, apparel and classes',          rating: 4.3, reviews: 134, offer: '5% cashback with Lifestyle',     isAdult: false },
  { id: '7',  name: 'Verde Kitchen',              category: 'Restaurant', distance: '0.9 mi', description: 'Healthy plant-based cuisine',                    rating: 4.6, reviews: 201, offer: 'Free dessert with any main',     isAdult: false },
  { id: '8',  name: 'Bloom Florist',              category: 'Shopping',   distance: '0.7 mi', description: 'Fresh flowers and bespoke arrangements',         rating: 4.8, reviews: 67,  offer: 'Free delivery over £30',         isAdult: false },
  { id: '9',  name: 'TechBazaar',                 category: 'Shopping',   distance: '1.4 mi', description: 'Electronics, gadgets and accessories',           rating: 4.2, reviews: 298, offer: '0% interest on finance',         isAdult: false },
  { id: '10', name: 'The Juice Bar',              category: 'Café',       distance: '0.2 mi', description: 'Fresh pressed juices and smoothies',             rating: 4.7, reviews: 145, offer: 'Free upgrade to large',          isAdult: false },
  { id: '11', name: 'City Spa & Wellness',        category: 'Fitness',    distance: '1.1 mi', description: 'Premium spa treatments and wellness',            rating: 4.8, reviews: 89,  offer: '10% off all treatments',         isAdult: false },
  { id: '12', name: 'The Independent Bookshop',   category: 'Shopping',   distance: '0.8 mi', description: 'Curated books and literary events',              rating: 4.9, reviews: 213, offer: 'Free bookmark with any book',    isAdult: false },
  { id: '13', name: 'Sakura Japanese',            category: 'Restaurant', distance: '1.0 mi', description: 'Authentic sushi and Japanese cuisine',           rating: 4.7, reviews: 334, offer: '£5 off orders over £25',         isAdult: false },
  { id: '14', name: 'Urban Cuts Barbershop',      category: 'Shopping',   distance: '0.5 mi', description: 'Premium grooming for the modern gentleman',      rating: 4.6, reviews: 178, offer: 'Free beard trim with haircut',    isAdult: false },
  { id: '15', name: 'The Corner Deli',            category: 'Café',       distance: '0.3 mi', description: 'Fresh sandwiches, salads and hot food',          rating: 4.5, reviews: 267, offer: '£1 off any lunch deal',          isAdult: false },
  { id: '16', name: 'Tempo Music Store',          category: 'Shopping',   distance: '1.6 mi', description: 'Instruments, lessons and sheet music',           rating: 4.8, reviews: 91,  offer: '10% off first purchase',         isAdult: false },
  { id: '17', name: 'Sunrise Yoga Studio',        category: 'Fitness',    distance: '0.7 mi', description: 'Yoga, pilates and mindfulness classes',          rating: 4.9, reviews: 142, offer: '2 weeks free trial',             isAdult: false },
  { id: '18', name: 'The Pasta House',            category: 'Restaurant', distance: '0.6 mi', description: 'Handmade pasta and Italian street food',         rating: 4.4, reviews: 289, offer: 'Free garlic bread with pasta',   isAdult: false },

  // ── 18+ venues ──
  { id: '19', name: 'The Velvet Lounge',          category: 'Bar',           distance: '0.4 mi', description: 'Premium cocktail bar with live jazz nightly',   rating: 4.8, reviews: 234, offer: 'Free welcome cocktail',          isAdult: true },
  { id: '20', name: 'Bottega Wine Bar',           category: 'Bar',           distance: '0.6 mi', description: 'Curated wine list and artisan charcuterie',      rating: 4.7, reviews: 156, offer: '10% off any bottle of wine',     isAdult: true },
  { id: '21', name: 'The Craft Brewery',          category: 'Bar',           distance: '1.1 mi', description: 'Locally brewed craft beers and ales on tap',     rating: 4.6, reviews: 312, offer: 'Happy hour 4–7 pm daily',        isAdult: true },
  { id: '22', name: 'Casino Royale Club',         category: 'Entertainment', distance: '0.8 mi', description: 'Gaming tables and private entertainment lounge',  rating: 4.5, reviews: 189, offer: '£10 free chips on first visit',  isAdult: true },
  { id: '23', name: 'Eclipse Nightclub',          category: 'Nightlife',     distance: '0.9 mi', description: 'Premier nightclub hosting world-class DJs',       rating: 4.4, reviews: 421, offer: 'Skip the queue with Lifestyle', isAdult: true },
  { id: '24', name: 'The Cigar Lounge',           category: 'Lounge',        distance: '1.3 mi', description: 'Premium cigars paired with aged whisky',          rating: 4.7, reviews: 98,  offer: 'Complimentary spirit tasting',   isAdult: true },
  { id: '25', name: 'Neon Karaoke Bar',           category: 'Nightlife',     distance: '0.7 mi', description: 'Private karaoke rooms and cocktail menu',         rating: 4.5, reviews: 267, offer: '1 free hour on booking',         isAdult: true },
  { id: '26', name: 'The Gin Palace',             category: 'Bar',           distance: '0.5 mi', description: 'Over 200 gins and tonic pairings',               rating: 4.6, reviews: 183, offer: 'Free taster flight on arrival',  isAdult: true },
  { id: '27', name: 'Speakeasy Social Club',      category: 'Lounge',        distance: '1.0 mi', description: 'Members cocktail lounge with live entertainment',  rating: 4.8, reviews: 145, offer: 'Guest access with Lifestyle',    isAdult: true },
  { id: '28', name: 'Skyline Rooftop Bar',        category: 'Bar',           distance: '1.2 mi', description: 'Panoramic views and craft cocktails at height',   rating: 4.9, reviews: 378, offer: '15% off all drinks Mon–Thu',     isAdult: true },
];

const REGULAR_CATEGORIES = ['All', 'Café', 'Fashion', 'Restaurant', 'Fitness', 'Shopping'];
const ADULT_CATEGORIES   = ['All', 'Bar', 'Entertainment', 'Nightlife', 'Lounge'];

// ─── Merchant Card ──────────────────────────────────────────────────────────────

function MerchantCard({ merchant }: { merchant: Merchant }) {
  return (
    <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100">
      <div className="flex items-start justify-between mb-0.5">
        <div className="flex-1 min-w-0">
          <h3 className="font-bold text-gray-900 text-base leading-tight">{merchant.name}</h3>
          <p className="text-gray-400 text-sm mt-0.5">{merchant.category}</p>
        </div>
        <span className="text-xs text-gray-500 bg-gray-100 px-2.5 py-1 rounded-full ml-3 flex-shrink-0 font-medium">
          {merchant.distance}
        </span>
      </div>
      <p className="text-gray-600 text-sm mt-2 mb-2.5 leading-snug">{merchant.description}</p>
      <div className="flex items-center gap-1.5 mb-3">
        <span className="text-amber-400 text-base">★</span>
        <span className="text-sm font-semibold text-gray-900">{merchant.rating}</span>
        <span className="text-sm text-gray-400">({merchant.reviews})</span>
      </div>
      <div className="rounded-xl px-3 py-2.5 flex items-center gap-2"
        style={{ background: '#F0FDF4', border: '1px solid #DCFCE7' }}>
        <span className="text-base flex-shrink-0">🎉</span>
        <span className="text-sm font-medium text-green-700">{merchant.offer}</span>
      </div>
    </div>
  );
}

// ─── Age Gate Modal ─────────────────────────────────────────────────────────────

function AgeGateModal({ onConfirm, onDecline }: { onConfirm: () => void; onDecline: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-5"
      style={{ background: 'rgba(0,0,0,0.75)' }}>
      <div className="bg-white rounded-2xl p-6 w-full max-w-sm">
        <div className="text-center mb-6">
          <div className="w-20 h-20 rounded-full bg-red-100 flex items-center justify-center mx-auto mb-4">
            <span className="text-3xl font-extrabold text-red-600">18+</span>
          </div>
          <h2 className="text-xl font-bold text-gray-900 mb-2">Age Verification Required</h2>
          <p className="text-gray-500 text-sm leading-relaxed">
            This section contains venues that serve alcohol and provide age-restricted entertainment.
            You must confirm you are 18 or over to continue.
          </p>
        </div>
        <button onClick={onConfirm}
          className="w-full py-3 rounded-xl bg-gray-900 text-white font-semibold mb-3 text-sm">
          ✓ I confirm I am 18 or over
        </button>
        <button onClick={onDecline}
          className="w-full py-3 rounded-xl border border-gray-200 text-gray-600 font-semibold text-sm">
          Go back
        </button>
        <p className="text-center text-xs text-gray-400 mt-4">
          By continuing you agree to our age verification terms
        </p>
      </div>
    </div>
  );
}

// ─── Map View ───────────────────────────────────────────────────────────────────

function MapView({ count }: { count: number }) {
  return (
    <div className="relative" style={{ height: 'calc(100dvh - 260px)' }}>
      <iframe
        src="https://www.openstreetmap.org/export/embed.html?bbox=-0.1600%2C51.4970%2C-0.1100%2C51.5170&layer=mapnik"
        className="w-full h-full border-0"
        title="Merchant Map"
        loading="lazy"
      />
      {/* Floating info pill */}
      <div className="absolute top-3 left-3 right-3 pointer-events-none">
        <div className="bg-white rounded-xl px-4 py-2.5 shadow-lg flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-brand-500 animate-pulse" />
          <p className="text-sm font-medium text-gray-700">{count} partner merchants nearby</p>
        </div>
      </div>
      {/* Legend */}
      <div className="absolute bottom-4 left-3 right-3 pointer-events-none">
        <div className="bg-white rounded-xl px-4 py-3 shadow-lg">
          <p className="text-xs text-gray-400 text-center">
            Tap a location on the map to explore nearby Lifestyle merchants
          </p>
        </div>
      </div>
    </div>
  );
}

// ─── Main Page ──────────────────────────────────────────────────────────────────

export default function MerchantsPage() {
  const router = useRouter();

  const [view,         setView]         = useState<'list' | 'map'>('list');
  const [activeTab,    setActiveTab]    = useState<'regular' | '18plus'>('regular');
  const [category,     setCategory]     = useState('All');
  const [search,       setSearch]       = useState('');
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [showAgeGate,  setShowAgeGate]  = useState(false);

  const isAdult    = activeTab === '18plus';
  const categories = isAdult ? ADULT_CATEGORIES : REGULAR_CATEGORIES;

  const filtered = useMemo(() => MERCHANTS.filter(m => {
    if (m.isAdult !== isAdult) return false;
    if (category !== 'All' && m.category !== category) return false;
    if (search) {
      const q = search.toLowerCase();
      return m.name.toLowerCase().includes(q) || m.category.toLowerCase().includes(q) || m.description.toLowerCase().includes(q);
    }
    return true;
  }), [isAdult, category, search]);

  function handleAdultTabClick() {
    setCategory('All');
    if (!ageConfirmed) {
      setShowAgeGate(true);
    } else {
      setActiveTab('18plus');
    }
  }

  function handleRegularTabClick() {
    setActiveTab('regular');
    setCategory('All');
  }

  return (
    <div className="app-shell min-h-screen" style={{ background: '#FFFBF0' }}>

      {/* Age gate modal */}
      {showAgeGate && (
        <AgeGateModal
          onConfirm={() => { setAgeConfirmed(true); setShowAgeGate(false); setActiveTab('18plus'); }}
          onDecline={() => { setShowAgeGate(false); }}
        />
      )}

      {/* ── Amber Header ── */}
      <div style={{ background: 'linear-gradient(135deg, #F5A623 0%, #E8950C 100%)' }}
        className="pt-12 pb-4">

        {/* Title row */}
        <div className="flex items-center gap-3 px-5 mb-4">
          <button onClick={() => router.back()}
            className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center flex-shrink-0">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <path d="M10 3L5 8l5 5" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </button>
          <h1 className="text-xl font-bold text-white">Partner Directory</h1>
        </div>

        {/* Search bar */}
        <div className="px-5 mb-3">
          <div className="bg-white rounded-xl flex items-center gap-2.5 px-3 py-2.5">
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none" className="flex-shrink-0">
              <circle cx="8" cy="8" r="5" stroke="#9CA3AF" strokeWidth="1.5"/>
              <path d="M12 12l3 3" stroke="#9CA3AF" strokeWidth="1.5" strokeLinecap="round"/>
            </svg>
            <input
              type="text"
              placeholder="Search merchants..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="flex-1 text-sm outline-none text-gray-700 placeholder-gray-400 bg-transparent"
            />
            {search && (
              <button onClick={() => setSearch('')} className="text-gray-400 ml-1">
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                  <path d="M2 2l10 10M12 2L2 12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
                </svg>
              </button>
            )}
          </div>
        </div>

        {/* List / Map toggle */}
        <div className="px-5 flex gap-1">
          <button onClick={() => setView('list')}
            className={`px-4 py-1.5 rounded-lg text-sm font-semibold transition-all ${
              view === 'list' ? 'bg-white text-brand-500' : 'text-white/80 hover:text-white'
            }`}>
            List
          </button>
          <button onClick={() => setView('map')}
            className={`px-4 py-1.5 rounded-lg text-sm font-semibold transition-all ${
              view === 'map' ? 'bg-white text-brand-500' : 'text-white/80 hover:text-white'
            }`}>
            Map
          </button>
        </div>
      </div>

      {/* ── All Merchants / 18+ Venues tabs ── */}
      <div className="flex bg-white border-b border-gray-100">
        <button
          onClick={handleRegularTabClick}
          className={`flex-1 py-3 text-sm font-semibold border-b-2 transition-all ${
            activeTab === 'regular'
              ? 'border-brand-500 text-brand-500'
              : 'border-transparent text-gray-400'
          }`}>
          All Merchants
        </button>
        <button
          onClick={handleAdultTabClick}
          className={`flex-1 py-3 text-sm font-semibold border-b-2 transition-all flex items-center justify-center gap-2 ${
            activeTab === '18plus'
              ? 'border-brand-500 text-brand-500'
              : 'border-transparent text-gray-400'
          }`}>
          <span className="px-1.5 py-0.5 rounded bg-red-100 text-red-600 text-[10px] font-bold leading-none">18+</span>
          Venues
        </button>
      </div>

      {/* ── Category filter pills ── */}
      <div className="bg-white border-b border-gray-50 px-4 py-3">
        <div className="flex gap-2 overflow-x-auto hide-scrollbar pb-0.5">
          {categories.map(cat => (
            <button key={cat}
              onClick={() => setCategory(cat)}
              className={`flex-shrink-0 px-3.5 py-1.5 rounded-full text-sm font-medium transition-all ${
                category === cat
                  ? 'bg-brand-500 text-white shadow-sm'
                  : 'bg-white text-gray-600 border border-gray-200'
              }`}>
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* ── Content ── */}
      {view === 'map' ? (
        <MapView count={filtered.length} />
      ) : (
        <div className="px-4 py-3 space-y-3">
          {/* Results count */}
          <p className="text-xs text-gray-400 px-1">
            {filtered.length} merchant{filtered.length !== 1 ? 's' : ''} {category !== 'All' ? `in ${category}` : 'near you'}
          </p>

          {filtered.length === 0 ? (
            <div className="text-center py-16">
              <div className="w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center mx-auto mb-3">
                <svg width="28" height="28" viewBox="0 0 28 28" fill="none">
                  <circle cx="13" cy="13" r="8" stroke="#9CA3AF" strokeWidth="1.8"/>
                  <path d="M19 19l5 5" stroke="#9CA3AF" strokeWidth="1.8" strokeLinecap="round"/>
                </svg>
              </div>
              <p className="text-gray-500 font-medium">No merchants found</p>
              <p className="text-gray-400 text-sm mt-1">Try a different category or search term</p>
              <button onClick={() => { setSearch(''); setCategory('All'); }}
                className="mt-4 text-brand-500 text-sm font-medium">
                Clear filters
              </button>
            </div>
          ) : (
            filtered.map(merchant => (
              <MerchantCard key={merchant.id} merchant={merchant} />
            ))
          )}

          {/* Bottom padding for safe area */}
          <div className="h-6" />
        </div>
      )}
    </div>
  );
}
