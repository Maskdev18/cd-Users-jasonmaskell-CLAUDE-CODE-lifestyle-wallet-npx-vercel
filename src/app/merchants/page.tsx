'use client';

import { useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';

const LeafletMap = dynamic(() => import('./LeafletMap'), {
  ssr: false,
  loading: () => (
    <div className="w-full flex items-center justify-center bg-gray-100" style={{ height: 'calc(100dvh - 260px)' }}>
      <div className="flex flex-col items-center gap-2">
        <div className="w-8 h-8 rounded-full border-2 border-brand-500 border-t-transparent animate-spin" />
        <p className="text-sm text-gray-500">Loading map…</p>
      </div>
    </div>
  ),
});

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
  lat: number;
  lng: number;
};

// ─── Mock Data (with London coordinates) ───────────────────────────────────────

const MERCHANTS: Merchant[] = [
  { id: '1',  name: 'The Coffee Lounge',        category: 'Café',          distance: '0.3 mi', description: 'Artisan coffee and fresh pastries',             rating: 4.8, reviews: 324, offer: '10% off all drinks',          isAdult: false, lat: 51.5125, lng: -0.1402 },
  { id: '2',  name: 'StyleHub Boutique',         category: 'Fashion',       distance: '0.5 mi', description: 'Contemporary fashion and accessories',          rating: 4.6, reviews: 189, offer: 'Free shipping over £50',        isAdult: false, lat: 51.5098, lng: -0.1480 },
  { id: '3',  name: 'Bella Italia',              category: 'Restaurant',    distance: '0.8 mi', description: 'Authentic Italian cuisine since 1987',          rating: 4.7, reviews: 412, offer: '15% off your first visit',     isAdult: false, lat: 51.5034, lng: -0.1384 },
  { id: '4',  name: 'FitLife Gym',               category: 'Fitness',       distance: '0.4 mi', description: 'State-of-the-art gym and fitness classes',      rating: 4.5, reviews: 256, offer: 'First month free',              isAdult: false, lat: 51.5132, lng: -0.1298 },
  { id: '5',  name: 'The Bakehouse',             category: 'Café',          distance: '0.6 mi', description: 'Fresh baked goods and specialty coffee',        rating: 4.9, reviews: 178, offer: 'Buy 5 coffees get 1 free',     isAdult: false, lat: 51.5089, lng: -0.1522 },
  { id: '6',  name: 'SportZone',                 category: 'Fitness',       distance: '1.2 mi', description: 'Sports equipment, apparel and classes',         rating: 4.3, reviews: 134, offer: '5% cashback with Lifestyle',    isAdult: false, lat: 51.4980, lng: -0.1554 },
  { id: '7',  name: 'Verde Kitchen',             category: 'Restaurant',    distance: '0.9 mi', description: 'Healthy plant-based cuisine',                   rating: 4.6, reviews: 201, offer: 'Free dessert with any main',    isAdult: false, lat: 51.5021, lng: -0.1252 },
  { id: '8',  name: 'Bloom Florist',             category: 'Shopping',      distance: '0.7 mi', description: 'Fresh flowers and bespoke arrangements',        rating: 4.8, reviews: 67,  offer: 'Free delivery over £30',        isAdult: false, lat: 51.5081, lng: -0.1274 },
  { id: '9',  name: 'TechBazaar',                category: 'Shopping',      distance: '1.4 mi', description: 'Electronics, gadgets and accessories',          rating: 4.2, reviews: 298, offer: '0% interest on finance',        isAdult: false, lat: 51.4961, lng: -0.1180 },
  { id: '10', name: 'The Juice Bar',             category: 'Café',          distance: '0.2 mi', description: 'Fresh pressed juices and smoothies',            rating: 4.7, reviews: 145, offer: 'Free upgrade to large',         isAdult: false, lat: 51.5162, lng: -0.1382 },
  { id: '11', name: 'City Spa & Wellness',       category: 'Fitness',       distance: '1.1 mi', description: 'Premium spa treatments and wellness',           rating: 4.8, reviews: 89,  offer: '10% off all treatments',        isAdult: false, lat: 51.4992, lng: -0.1598 },
  { id: '12', name: 'The Independent Bookshop',  category: 'Shopping',      distance: '0.8 mi', description: 'Curated books and literary events',             rating: 4.9, reviews: 213, offer: 'Free bookmark with any book',   isAdult: false, lat: 51.5042, lng: -0.1452 },
  { id: '13', name: 'Sakura Japanese',           category: 'Restaurant',    distance: '1.0 mi', description: 'Authentic sushi and Japanese cuisine',          rating: 4.7, reviews: 334, offer: '£5 off orders over £25',        isAdult: false, lat: 51.5012, lng: -0.1568 },
  { id: '14', name: 'Urban Cuts Barbershop',     category: 'Shopping',      distance: '0.5 mi', description: 'Premium grooming for the modern gentleman',     rating: 4.6, reviews: 178, offer: 'Free beard trim with haircut',   isAdult: false, lat: 51.5112, lng: -0.1502 },
  { id: '15', name: 'The Corner Deli',           category: 'Café',          distance: '0.3 mi', description: 'Fresh sandwiches, salads and hot food',         rating: 4.5, reviews: 267, offer: '£1 off any lunch deal',         isAdult: false, lat: 51.5141, lng: -0.1372 },
  { id: '16', name: 'Tempo Music Store',         category: 'Shopping',      distance: '1.6 mi', description: 'Instruments, lessons and sheet music',          rating: 4.8, reviews: 91,  offer: '10% off first purchase',        isAdult: false, lat: 51.4942, lng: -0.1122 },
  { id: '17', name: 'Sunrise Yoga Studio',       category: 'Fitness',       distance: '0.7 mi', description: 'Yoga, pilates and mindfulness classes',         rating: 4.9, reviews: 142, offer: '2 weeks free trial',            isAdult: false, lat: 51.5092, lng: -0.1282 },
  { id: '18', name: 'The Pasta House',           category: 'Restaurant',    distance: '0.6 mi', description: 'Handmade pasta and Italian street food',        rating: 4.4, reviews: 289, offer: 'Free garlic bread with pasta',  isAdult: false, lat: 51.5112, lng: -0.1262 },
  { id: '19', name: 'The Velvet Lounge',         category: 'Bar',           distance: '0.4 mi', description: 'Premium cocktail bar with live jazz nightly',   rating: 4.8, reviews: 234, offer: 'Free welcome cocktail',         isAdult: true,  lat: 51.5131, lng: -0.1322 },
  { id: '20', name: 'Bottega Wine Bar',          category: 'Bar',           distance: '0.6 mi', description: 'Curated wine list and artisan charcuterie',     rating: 4.7, reviews: 156, offer: '10% off any bottle of wine',    isAdult: true,  lat: 51.5102, lng: -0.1492 },
  { id: '21', name: 'The Craft Brewery',         category: 'Bar',           distance: '1.1 mi', description: 'Locally brewed craft beers and ales on tap',    rating: 4.6, reviews: 312, offer: 'Happy hour 4–7 pm daily',       isAdult: true,  lat: 51.5002, lng: -0.1582 },
  { id: '22', name: 'Casino Royale Club',        category: 'Entertainment', distance: '0.8 mi', description: 'Gaming tables and private entertainment lounge', rating: 4.5, reviews: 189, offer: '£10 free chips on first visit', isAdult: true,  lat: 51.5041, lng: -0.1282 },
  { id: '23', name: 'Eclipse Nightclub',         category: 'Nightlife',     distance: '0.9 mi', description: 'Premier nightclub hosting world-class DJs',      rating: 4.4, reviews: 421, offer: 'Skip the queue with Lifestyle', isAdult: true,  lat: 51.5021, lng: -0.1532 },
  { id: '24', name: 'The Cigar Lounge',          category: 'Lounge',        distance: '1.3 mi', description: 'Premium cigars paired with aged whisky',         rating: 4.7, reviews: 98,  offer: 'Complimentary spirit tasting',  isAdult: true,  lat: 51.4971, lng: -0.1622 },
  { id: '25', name: 'Neon Karaoke Bar',          category: 'Nightlife',     distance: '0.7 mi', description: 'Private karaoke rooms and cocktail menu',        rating: 4.5, reviews: 267, offer: '1 free hour on booking',        isAdult: true,  lat: 51.5072, lng: -0.1532 },
  { id: '26', name: 'The Gin Palace',            category: 'Bar',           distance: '0.5 mi', description: 'Over 200 gins and tonic pairings',              rating: 4.6, reviews: 183, offer: 'Free taster flight on arrival', isAdult: true,  lat: 51.5112, lng: -0.1422 },
  { id: '27', name: 'Speakeasy Social Club',     category: 'Lounge',        distance: '1.0 mi', description: 'Members cocktail lounge with live entertainment', rating: 4.8, reviews: 145, offer: 'Guest access with Lifestyle',   isAdult: true,  lat: 51.5011, lng: -0.1601 },
  { id: '28', name: 'Skyline Rooftop Bar',       category: 'Bar',           distance: '1.2 mi', description: 'Panoramic views and craft cocktails at height',  rating: 4.9, reviews: 378, offer: '15% off all drinks Mon–Thu',    isAdult: true,  lat: 51.4981, lng: -0.1201 },
];

const REGULAR_CATEGORIES = ['All', 'Café', 'Fashion', 'Restaurant', 'Fitness', 'Shopping'];
const ADULT_CATEGORIES   = ['All', 'Bar', 'Entertainment', 'Nightlife', 'Lounge'];

// ─── Category emoji ────────────────────────────────────────────────────────────

const CAT_EMOJI: Record<string, string> = {
  Café: '☕', Fashion: '👗', Restaurant: '🍽️', Fitness: '💪',
  Shopping: '🛍️', Bar: '🍸', Entertainment: '🎰', Nightlife: '🎵', Lounge: '🥃',
};

// ─── Merchant Detail Sheet ─────────────────────────────────────────────────────

function MerchantSheet({ merchant, onClose }: { merchant: Merchant; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-[9999] flex flex-col justify-end" style={{ background: 'rgba(0,0,0,0.55)' }} onClick={onClose}>
      <div className="bg-white rounded-t-3xl p-6 pb-10" onClick={e => e.stopPropagation()}>
        {/* Drag handle */}
        <div className="w-10 h-1 bg-gray-200 rounded-full mx-auto mb-4" />

        <div className="flex items-start justify-between mb-3">
          <div className="flex-1 min-w-0 pr-3">
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xl">{CAT_EMOJI[merchant.category] ?? '📍'}</span>
              <h2 className="text-lg font-bold text-gray-900 leading-tight">{merchant.name}</h2>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full">{merchant.category}</span>
              <span className="text-xs text-gray-500">{merchant.distance} away</span>
              {merchant.isAdult && (
                <span className="px-1.5 py-0.5 rounded bg-red-100 text-red-600 text-[10px] font-bold">18+</span>
              )}
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center text-gray-500 text-lg flex-shrink-0">×</button>
        </div>

        <p className="text-gray-600 text-sm mb-3 leading-relaxed">{merchant.description}</p>

        {/* Rating */}
        <div className="flex items-center gap-1.5 mb-3">
          {[1,2,3,4,5].map(s => (
            <span key={s} className={`text-lg ${s <= Math.round(merchant.rating) ? 'text-amber-400' : 'text-gray-200'}`}>★</span>
          ))}
          <span className="text-sm font-semibold text-gray-900 ml-1">{merchant.rating}</span>
          <span className="text-sm text-gray-400">({merchant.reviews} reviews)</span>
        </div>

        {/* Offer */}
        <div className="rounded-xl px-4 py-3 flex items-center gap-2.5 mb-5"
          style={{ background: '#F0FDF4', border: '1px solid #DCFCE7' }}>
          <span className="text-xl flex-shrink-0">🎉</span>
          <div>
            <p className="text-xs text-gray-500 font-medium">Lifestyle Exclusive Offer</p>
            <p className="text-sm font-semibold text-green-700">{merchant.offer}</p>
          </div>
        </div>

        {/* Actions */}
        <div className="flex gap-2">
          <button className="flex-1 py-3 rounded-xl font-semibold text-white text-sm flex items-center justify-center gap-2"
            style={{ background: '#F5A623' }}>
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <path d="M8 2a4 4 0 100 8A4 4 0 008 2zM2 14c0-2.21 2.686-4 6-4s6 1.79 6 4" stroke="white" strokeWidth="1.5" strokeLinecap="round"/>
            </svg>
            Pay Here
          </button>
          <button className="flex-1 py-3 rounded-xl font-semibold text-gray-700 border border-gray-200 text-sm flex items-center justify-center gap-2">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <path d="M8 2C5.24 2 3 4.24 3 7c0 4.25 5 9 5 9s5-4.75 5-9c0-2.76-2.24-5-5-5z" stroke="currentColor" strokeWidth="1.5"/>
              <circle cx="8" cy="7" r="1.5" stroke="currentColor" strokeWidth="1.5"/>
            </svg>
            Directions
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Merchant Card ──────────────────────────────────────────────────────────────

function MerchantCard({ merchant, onSelect }: { merchant: Merchant; onSelect: (m: Merchant) => void }) {
  return (
    <button className="w-full text-left bg-white rounded-2xl p-4 shadow-sm border border-gray-100 active:scale-[0.99] transition-transform"
      onClick={() => onSelect(merchant)}>
      <div className="flex items-start justify-between mb-0.5">
        <div className="flex-1 min-w-0 flex items-center gap-2">
          <span className="text-lg flex-shrink-0">{CAT_EMOJI[merchant.category] ?? '📍'}</span>
          <div className="min-w-0">
            <h3 className="font-bold text-gray-900 text-base leading-tight truncate">{merchant.name}</h3>
            <p className="text-gray-400 text-sm mt-0.5">{merchant.category}</p>
          </div>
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
    </button>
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
        <p className="text-center text-xs text-gray-400 mt-4">By continuing you agree to our age verification terms</p>
      </div>
    </div>
  );
}

// ─── Map Wrapper (overlay + legend around the dynamic Leaflet component) ────────

function MapView({ merchants, onSelect }: { merchants: Merchant[]; onSelect: (m: Merchant) => void }) {
  return (
    <div className="relative" style={{ height: 'calc(100dvh - 260px)' }}>
      <LeafletMap merchants={merchants} onSelect={onSelect} height="100%" />
      {/* Count pill */}
      <div className="absolute top-3 left-3 right-3 pointer-events-none z-[999]">
        <div className="bg-white rounded-xl px-4 py-2.5 shadow-lg flex items-center gap-2">
          <div className="w-2 h-2 rounded-full animate-pulse" style={{ background: '#F5A623' }} />
          <p className="text-sm font-medium text-gray-700">{merchants.length} partner merchants nearby</p>
        </div>
      </div>
      {/* Legend */}
      <div className="absolute bottom-4 left-3 right-3 pointer-events-none z-[999]">
        <div className="bg-white rounded-xl px-4 py-2.5 shadow-lg flex items-center justify-center gap-4">
          <div className="flex items-center gap-1.5">
            <div className="w-3 h-3 rounded-full" style={{ background: '#F5A623' }} />
            <span className="text-xs text-gray-500">Regular</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-3 h-3 rounded-full bg-red-400" />
            <span className="text-xs text-gray-500">18+ Venues</span>
          </div>
          <span className="text-xs text-gray-400">Tap a pin for details</span>
        </div>
      </div>
    </div>
  );
}

// ─── Main Page ──────────────────────────────────────────────────────────────────

export default function MerchantsPage() {
  const router = useRouter();

  const [view,           setView]           = useState<'list' | 'map'>('list');
  const [activeTab,      setActiveTab]      = useState<'regular' | '18plus'>('regular');
  const [category,       setCategory]       = useState('All');
  const [search,         setSearch]         = useState('');
  const [ageConfirmed,   setAgeConfirmed]   = useState(false);
  const [showAgeGate,    setShowAgeGate]    = useState(false);
  const [selectedMerchant, setSelected]     = useState<Merchant | null>(null);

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
    if (!ageConfirmed) setShowAgeGate(true);
    else setActiveTab('18plus');
  }

  return (
    <div className="app-shell min-h-screen" style={{ background: '#FFFBF0' }}>

      {showAgeGate && (
        <AgeGateModal
          onConfirm={() => { setAgeConfirmed(true); setShowAgeGate(false); setActiveTab('18plus'); }}
          onDecline={() => setShowAgeGate(false)}
        />
      )}

      {selectedMerchant && (
        <MerchantSheet merchant={selectedMerchant} onClose={() => setSelected(null)} />
      )}

      {/* ── Header ── */}
      <div style={{ background: 'linear-gradient(135deg, #F5A623 0%, #E8950C 100%)' }} className="pt-12 pb-4">
        <div className="flex items-center gap-3 px-5 mb-4">
          <button onClick={() => router.back()}
            className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center flex-shrink-0">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <path d="M10 3L5 8l5 5" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </button>
          <h1 className="text-xl font-bold text-white">Partner Directory</h1>
        </div>

        <div className="px-5 mb-3">
          <div className="bg-white rounded-xl flex items-center gap-2.5 px-3 py-2.5">
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none" className="flex-shrink-0">
              <circle cx="8" cy="8" r="5" stroke="#9CA3AF" strokeWidth="1.5"/>
              <path d="M12 12l3 3" stroke="#9CA3AF" strokeWidth="1.5" strokeLinecap="round"/>
            </svg>
            <input type="text" placeholder="Search merchants..." value={search}
              onChange={e => setSearch(e.target.value)}
              className="flex-1 text-sm outline-none text-gray-700 placeholder-gray-400 bg-transparent" />
            {search && (
              <button onClick={() => setSearch('')} className="text-gray-400 ml-1">
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                  <path d="M2 2l10 10M12 2L2 12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
                </svg>
              </button>
            )}
          </div>
        </div>

        <div className="px-5 flex gap-1">
          {(['list', 'map'] as const).map(v => (
            <button key={v} onClick={() => setView(v)}
              className={`px-4 py-1.5 rounded-lg text-sm font-semibold transition-all capitalize ${
                view === v ? 'bg-white text-brand-500' : 'text-white/80'
              }`}>
              {v}
            </button>
          ))}
        </div>
      </div>

      {/* ── Tabs ── */}
      <div className="flex bg-white border-b border-gray-100">
        <button onClick={() => { setActiveTab('regular'); setCategory('All'); }}
          className={`flex-1 py-3 text-sm font-semibold border-b-2 transition-all ${
            activeTab === 'regular' ? 'border-brand-500 text-brand-500' : 'border-transparent text-gray-400'
          }`}>
          All Merchants
        </button>
        <button onClick={handleAdultTabClick}
          className={`flex-1 py-3 text-sm font-semibold border-b-2 transition-all flex items-center justify-center gap-2 ${
            activeTab === '18plus' ? 'border-brand-500 text-brand-500' : 'border-transparent text-gray-400'
          }`}>
          <span className="px-1.5 py-0.5 rounded bg-red-100 text-red-600 text-[10px] font-bold leading-none">18+</span>
          Venues
        </button>
      </div>

      {/* ── Category pills ── */}
      <div className="bg-white border-b border-gray-50 px-4 py-3">
        <div className="flex gap-2 overflow-x-auto hide-scrollbar pb-0.5">
          {categories.map(cat => (
            <button key={cat} onClick={() => setCategory(cat)}
              className={`flex-shrink-0 px-3.5 py-1.5 rounded-full text-sm font-medium transition-all ${
                category === cat ? 'bg-brand-500 text-white shadow-sm' : 'bg-white text-gray-600 border border-gray-200'
              }`}>
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* ── Content ── */}
      {view === 'map' ? (
        <MapView merchants={filtered} onSelect={setSelected} />
      ) : (
        <div className="px-4 py-3 space-y-3">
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
              <p className="text-gray-400 text-sm mt-1">Try a different category or search</p>
              <button onClick={() => { setSearch(''); setCategory('All'); }}
                className="mt-4 text-brand-500 text-sm font-medium">Clear filters</button>
            </div>
          ) : (
            filtered.map(merchant => (
              <MerchantCard key={merchant.id} merchant={merchant} onSelect={setSelected} />
            ))
          )}
          <div className="h-6" />
        </div>
      )}
    </div>
  );
}
