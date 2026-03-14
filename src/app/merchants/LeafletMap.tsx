'use client';

import { useEffect, useRef } from 'react';
import type L from 'leaflet';

type Merchant = {
  id: string; name: string; category: string; distance: string;
  description: string; rating: number; reviews: number; offer: string;
  isAdult: boolean; lat: number; lng: number;
};

export default function LeafletMap({ merchants, onSelect, height }: {
  merchants: Merchant[];
  onSelect: (m: Merchant) => void;
  height: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef       = useRef<ReturnType<typeof L.map> | null>(null);

  // Initialise map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    import('leaflet').then(({ default: Leaflet }) => {
      if (!containerRef.current || mapRef.current) return;

      // Fix webpack-broken default icons
      (Leaflet.Icon.Default.prototype as any)._getIconUrl = undefined;
      Leaflet.Icon.Default.mergeOptions({
        iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
        iconUrl:       'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
        shadowUrl:     'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
      });

      const map = Leaflet.map(containerRef.current, {
        center: [51.507, -0.135],
        zoom: 14,
      });

      Leaflet.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap contributors',
        maxZoom: 19,
      }).addTo(map);

      merchants.forEach(m => {
        const color = m.isAdult ? '#EF4444' : '#F5A623';
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="28" height="36" viewBox="0 0 28 36">
          <path d="M14 0C6.268 0 0 6.268 0 14c0 9.75 14 22 14 22S28 23.75 28 14C28 6.268 21.732 0 14 0z" fill="${color}"/>
          <circle cx="14" cy="14" r="6" fill="white"/>
        </svg>`;
        const icon = Leaflet.divIcon({ html: svg, className: '', iconSize: [28, 36], iconAnchor: [14, 36] });
        Leaflet.marker([m.lat, m.lng], { icon }).addTo(map).on('click', () => onSelect(m));
      });

      mapRef.current = map;
    });

    return () => {
      mapRef.current?.remove();
      mapRef.current = null;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Refresh markers when filter changes
  useEffect(() => {
    if (!mapRef.current) return;
    import('leaflet').then(({ default: Leaflet }) => {
      const map = mapRef.current!;
      map.eachLayer(layer => { if ((layer as any).options?.icon) map.removeLayer(layer); });
      merchants.forEach(m => {
        const color = m.isAdult ? '#EF4444' : '#F5A623';
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="28" height="36" viewBox="0 0 28 36">
          <path d="M14 0C6.268 0 0 6.268 0 14c0 9.75 14 22 14 22S28 23.75 28 14C28 6.268 21.732 0 14 0z" fill="${color}"/>
          <circle cx="14" cy="14" r="6" fill="white"/>
        </svg>`;
        const icon = Leaflet.divIcon({ html: svg, className: '', iconSize: [28, 36], iconAnchor: [14, 36] });
        Leaflet.marker([m.lat, m.lng], { icon }).addTo(map).on('click', () => onSelect(m));
      });
    });
  }, [merchants, onSelect]);

  return <div ref={containerRef} style={{ height, width: '100%' }} />;
}
