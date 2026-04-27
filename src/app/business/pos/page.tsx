'use client';

import Link from 'next/link';
import { QrCode, ScanLine, Key, Ticket, ArrowRight, Zap } from 'lucide-react';

const MODES = [
  {
    href: '/business/pos/generate',
    icon: QrCode,
    title: 'Display Payment QR',
    desc: 'Show your business QR code at the till. Customers scan it with their Lifestyle Money wallet to pay you.',
    color: 'bg-amber-50 border-amber-200',
    iconColor: 'bg-amber-500',
    badge: null,
  },
  {
    href: '/business/pos/scan',
    icon: ScanLine,
    title: 'Scan Customer QR',
    desc: 'Use your device camera to scan a customer\'s wallet QR code and send them a payment request.',
    color: 'bg-indigo-50 border-indigo-200',
    iconColor: 'bg-indigo-500',
    badge: 'Camera required',
  },
  {
    href: '/business/pos/tickets',
    icon: Ticket,
    title: 'Sell Tickets',
    desc: 'Create event tickets for customers. They\'re emailed a link to add the ticket directly to their Lifestyle Wallet.',
    color: 'bg-teal-50 border-teal-200',
    iconColor: 'bg-teal-500',
    badge: null,
  },
  {
    href: '/business/pos/api-keys',
    icon: Key,
    title: 'POS API Keys',
    desc: 'Connect your existing POS system or till software via API. Generate and manage API keys here.',
    color: 'bg-slate-50 border-slate-200',
    iconColor: 'bg-slate-700',
    badge: null,
  },
];

export default function POSPage() {
  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <div className="flex items-center gap-2 mb-1">
          <Zap size={18} className="text-amber-500" />
          <h1 className="text-xl font-bold text-slate-900">Point of Sale</h1>
        </div>
        <p className="text-sm text-slate-500">
          Accept Lifestyle Money payments in person — display your QR, scan customers, or connect your POS software.
        </p>
      </div>

      {/* Mode cards */}
      <div className="space-y-3">
        {MODES.map(({ href, icon: Icon, title, desc, color, iconColor, badge }) => (
          <Link
            key={href}
            href={href}
            className={`flex items-start gap-4 p-4 rounded-2xl border ${color} hover:shadow-sm transition-shadow group`}
          >
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${iconColor}`}>
              <Icon size={18} className="text-white" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-0.5">
                <span className="font-semibold text-slate-900 text-sm">{title}</span>
                {badge && (
                  <span className="text-[10px] font-medium bg-slate-200 text-slate-600 px-1.5 py-0.5 rounded-full">
                    {badge}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">{desc}</p>
            </div>
            <ArrowRight size={16} className="text-slate-400 flex-shrink-0 mt-1 group-hover:translate-x-0.5 transition-transform" />
          </Link>
        ))}
      </div>

      {/* How it works */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4">
        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-3">How it works</p>
        <div className="space-y-3">
          {[
            { n: '1', t: 'Customer pays you', d: 'They open their Lifestyle Money wallet and scan your business QR.' },
            { n: '2', t: 'You charge a customer', d: 'Scan their wallet QR with your device camera. Enter the amount and send the request. They approve in-app.' },
            { n: '3', t: 'POS software integration', d: 'Use an API key to connect your existing till or EPOS system. Trigger payment requests programmatically.' },
          ].map(({ n, t, d }) => (
            <div key={n} className="flex gap-3">
              <div className="w-6 h-6 rounded-full bg-amber-500 flex items-center justify-center flex-shrink-0 text-white text-[11px] font-bold">{n}</div>
              <div>
                <p className="text-sm font-medium text-slate-800">{t}</p>
                <p className="text-xs text-slate-500 mt-0.5">{d}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
