'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { QRCodeSVG } from 'qrcode.react';
import type { WalletUser, Transaction, Currency } from '@/types/wallet';
import type { SaltEdgeAccount } from '@/types/open-banking';

// ─── Utility ──────────────────────────────────────────────────────────────────

const MOCK_TRANSACTIONS: Transaction[] = [
  { id: '1', walletUserId: 'u1', reference: 'TX001', type: 'payment',     description: 'The Coffee Lounge', amount: 4599,  currency: 'GBP', status: 'completed', createdAt: new Date(Date.now() - 3600000).toISOString(),   loyaltyPointsEarned: 45 },
  { id: '2', walletUserId: 'u1', reference: 'TX002', type: 'deposit',      description: 'Salary Deposit',    amount: 20000, currency: 'EUR', status: 'completed', createdAt: new Date(Date.now() - 86400000).toISOString(),  loyaltyPointsEarned: 0 },
  { id: '3', walletUserId: 'u1', reference: 'TX003', type: 'payment',     description: 'StyleHub Boutique',  amount: 3250,  currency: 'GBP', status: 'completed', createdAt: new Date(Date.now() - 172800000).toISOString(), loyaltyPointsEarned: 32 },
  { id: '4', walletUserId: 'u1', reference: 'TX004', type: 'transfer_in', description: 'USD Freelance Pay', amount: 85000, currency: 'USD', status: 'completed', createdAt: new Date(Date.now() - 259200000).toISOString(),  loyaltyPointsEarned: 0 },
];

const BUSINESS_TRANSACTIONS: Transaction[] = [
  { id: 'b1', walletUserId: 'b1', reference: 'BX001', type: 'transfer_in', description: 'Client Invoice #0042',    amount: 450000, currency: 'GBP', status: 'completed', createdAt: new Date(Date.now() - 7200000).toISOString(),   loyaltyPointsEarned: 0 },
  { id: 'b2', walletUserId: 'b1', reference: 'BX002', type: 'payment',     description: 'Office Supplies Ltd',     amount: 18750,  currency: 'GBP', status: 'completed', createdAt: new Date(Date.now() - 86400000).toISOString(),  loyaltyPointsEarned: 18 },
  { id: 'b3', walletUserId: 'b1', reference: 'BX003', type: 'transfer_in', description: 'EU Partner Payment',      amount: 320000, currency: 'EUR', status: 'completed', createdAt: new Date(Date.now() - 172800000).toISOString(), loyaltyPointsEarned: 0 },
  { id: 'b4', walletUserId: 'b1', reference: 'BX004', type: 'payment',     description: 'Software Subscription',   amount: 9900,   currency: 'USD', status: 'completed', createdAt: new Date(Date.now() - 259200000).toISOString(), loyaltyPointsEarned: 0 },
  { id: 'b5', walletUserId: 'b1', reference: 'BX005', type: 'payment',     description: 'Contractor Payment — AJ', amount: 250000, currency: 'GBP', status: 'completed', createdAt: new Date(Date.now() - 345600000).toISOString(), loyaltyPointsEarned: 0 },
];

const BUSINESS_BALANCES: Balances = { GBP: 18340.50, EUR: 12420.00, USD: 8750.00, GOLD: 24600.00 };

const FX: Record<string, Record<string, number>> = {
  GBP: { EUR: 1.17, USD: 1.27 },
  EUR: { GBP: 0.855, USD: 1.085 },
  USD: { GBP: 0.787, EUR: 0.922 },
};

const SYM: Record<string, string> = { GBP: '£', EUR: '€', USD: '$', GOLD: '£' };
const FLAG: Record<string, string> = { GBP: '🇬🇧', EUR: '🇪🇺', USD: '🇺🇸', GOLD: '🥇' };

function sym(c: string) { return SYM[c] ?? c; }
function fmt(n: number) { return n.toFixed(2); }

function isIncoming(type: Transaction['type']) {
  return ['deposit', 'transfer_in', 'refund'].includes(type);
}
function fmtAmt(tx: Transaction) {
  const sign = isIncoming(tx.type) ? '+' : '-';
  return `${sign}${sym(tx.currency)}${(tx.amount / 100).toFixed(2)}`;
}
function fmtDate(iso: string) {
  const d = new Date(iso);
  const diffH = Math.floor((Date.now() - d.getTime()) / 3600000);
  if (diffH < 1)  return 'Just now';
  if (diffH < 24) return `${diffH}h ago`;
  if (diffH < 48) return 'Yesterday';
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

// ─── Types ────────────────────────────────────────────────────────────────────

type Balances = { GBP: number; EUR: number; USD: number; GOLD: number };
type MenuInfo = { currency: string };
type ActiveSheet =
  | { type: 'menu'; currency: string }
  | { type: 'moveMoney'; currency: string }
  | { type: 'statements'; currency: string }
  | { type: 'accountDetails'; currency: string }
  | { type: 'manageAccount'; currency: string }
  | { type: 'scheduled'; currency: string }
  | { type: 'fees'; currency: string };

// ─── Bottom Sheet Wrapper ─────────────────────────────────────────────────────

function Sheet({ onClose, children }: { onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-end" style={{ background: 'rgba(0,0,0,0.55)' }} onClick={onClose}>
      <div className="bg-white rounded-t-3xl max-h-[92vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
        {children}
      </div>
    </div>
  );
}

// ─── Currency Menu ─────────────────────────────────────────────────────────────

function CurrencyMenu({
  currency, balances, onAction, onClose, displayCurrency,
}: {
  currency: string;
  balances: Balances;
  onAction: (action: ActiveSheet['type']) => void;
  onClose: () => void;
  displayCurrency?: string;
}) {
  const rawBal = (balances as any)[currency] as number;
  const dispCur = displayCurrency ?? currency;
  const bal = currency === 'GOLD' && displayCurrency
    ? (displayCurrency === 'GBP' ? rawBal
      : displayCurrency === 'EUR' ? rawBal * FX.GBP.EUR
      : rawBal * FX.GBP.USD)
    : rawBal;
  const items = [
    { label: 'Move Money',            action: 'moveMoney',       bg: '#EDE9FE', color: '#7C3AED',
      icon: <path d="M3 7h14M3 7l3-3M3 7l3 3M17 13H3M17 13l-3-3M17 13l-3 3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/> },
    { label: 'Statements',            action: 'statements',      bg: '#DBEAFE', color: '#3B82F6',
      icon: <><rect x="4" y="2" width="12" height="16" rx="2" stroke="currentColor" strokeWidth="1.5"/><path d="M7 7h6M7 10h6M7 13h4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></> },
    { label: 'Share Account Details', action: 'accountDetails',  bg: '#DCFCE7', color: '#16A34A',
      icon: <><circle cx="15" cy="4" r="2" stroke="currentColor" strokeWidth="1.5"/><circle cx="15" cy="16" r="2" stroke="currentColor" strokeWidth="1.5"/><circle cx="5" cy="10" r="2" stroke="currentColor" strokeWidth="1.5"/><path d="M7 9l6-4M7 11l6 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></> },
    { label: 'Manage Account',        action: 'manageAccount',   bg: '#F3E8FF', color: '#9333EA',
      icon: <><circle cx="10" cy="10" r="2.5" stroke="currentColor" strokeWidth="1.5"/><path d="M10 3v1.5M10 15.5V17M3 10h1.5M15.5 10H17M5.05 5.05l1.06 1.06M13.9 13.9l1.05 1.05M5.05 14.95l1.06-1.06M13.9 6.1l1.05-1.05" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></> },
    { label: 'Scheduled Payments',    action: 'scheduled',       bg: '#FEE2E2', color: '#EF4444',
      icon: <><rect x="3" y="4" width="14" height="13" rx="2" stroke="currentColor" strokeWidth="1.5"/><path d="M3 8h14M7 2v3M13 2v3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></> },
    { label: 'Fees',                  action: 'fees',            bg: '#FEF3C7', color: '#D97706',
      icon: <><circle cx="10" cy="10" r="7" stroke="currentColor" strokeWidth="1.5"/><path d="M10 6.5v1M10 12.5v1M8 8.5a2 2 0 114 0c0 1.5-2 2-2 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></> },
  ] as const;

  return (
    <Sheet onClose={onClose}>
      <div className="p-6 pb-10">
        <div className="flex items-center justify-between mb-5">
          <div>
            <p className="text-2xl font-bold text-gray-900">{sym(dispCur)}{fmt(bal)}</p>
            <p className="text-gray-400 text-sm mt-0.5">{currency === 'GOLD' ? 'Gold Account' : `${currency} Account`}</p>
          </div>
          <span className="text-2xl">{FLAG[currency]}</span>
        </div>
        <div className="space-y-0.5">
          {items.map(item => (
            <button key={item.label}
              className="w-full flex items-center gap-3 p-3 rounded-xl text-left transition-colors active:bg-gray-50"
              onClick={() => onAction(item.action as ActiveSheet['type'])}>
              <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                style={{ background: item.bg, color: item.color }}>
                <svg width="20" height="20" viewBox="0 0 20 20" fill="none">{item.icon}</svg>
              </div>
              <span className="text-gray-900 font-medium text-sm">{item.label}</span>
              <svg className="ml-auto text-gray-300" width="16" height="16" viewBox="0 0 16 16" fill="none">
                <path d="M6 3l5 5-5 5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </button>
          ))}
        </div>
      </div>
    </Sheet>
  );
}

// ─── Move Money (FX Exchange) ─────────────────────────────────────────────────

function MoveMoney({
  fromCurrency, balances, onExchange, onClose,
}: {
  fromCurrency: string;
  balances: Balances;
  onExchange: (from: string, to: string, amount: number) => void;
  onClose: () => void;
}) {
  const others = Object.keys(balances).filter(c => c !== fromCurrency);
  const [toCurrency, setTo] = useState(others[0]);
  const [rawAmt, setRawAmt] = useState('');
  const [step, setStep] = useState<'input' | 'confirm' | 'done'>('input');

  const fromBal = (balances as any)[fromCurrency] as number;
  const rate = FX[fromCurrency]?.[toCurrency] ?? 1;
  const amount = parseFloat(rawAmt) || 0;
  const converted = amount * rate;
  const insufficient = amount > fromBal;

  function confirm() {
    if (amount <= 0 || insufficient) return;
    setStep('confirm');
  }
  function execute() {
    onExchange(fromCurrency, toCurrency, amount);
    setStep('done');
  }

  if (step === 'done') return (
    <Sheet onClose={onClose}>
      <div className="p-6 pb-10 text-center">
        <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-4">
          <svg width="32" height="32" viewBox="0 0 32 32" fill="none">
            <path d="M7 16l6 6 12-12" stroke="#16A34A" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </div>
        <h2 className="text-xl font-bold text-gray-900 mb-1">Exchange Complete</h2>
        <p className="text-gray-500 text-sm mb-2">
          {sym(fromCurrency)}{fmt(amount)} → {sym(toCurrency)}{fmt(converted)}
        </p>
        <p className="text-xs text-gray-400 mb-6">Rate: 1 {fromCurrency} = {rate} {toCurrency}</p>
        <button className="w-full py-3 rounded-xl bg-gray-900 text-white font-semibold" onClick={onClose}>Done</button>
      </div>
    </Sheet>
  );

  if (step === 'confirm') return (
    <Sheet onClose={onClose}>
      <div className="p-6 pb-10">
        <button className="flex items-center gap-1.5 text-gray-500 text-sm mb-5" onClick={() => setStep('input')}>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M10 3L5 8l5 5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/></svg>
          Back
        </button>
        <h2 className="text-xl font-bold text-gray-900 mb-5">Confirm Exchange</h2>
        <div className="bg-gray-50 rounded-2xl p-4 mb-4 space-y-3">
          <div className="flex justify-between text-sm">
            <span className="text-gray-500">You send</span>
            <span className="font-semibold text-gray-900">{sym(fromCurrency)}{fmt(amount)}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-gray-500">You receive</span>
            <span className="font-semibold text-green-600">{sym(toCurrency)}{fmt(converted)}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-gray-500">Exchange rate</span>
            <span className="font-medium text-gray-700">1 {fromCurrency} = {rate} {toCurrency}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-gray-500">Fee</span>
            <span className="font-medium text-green-600">Free</span>
          </div>
        </div>
        <button className="w-full py-3.5 rounded-xl font-semibold text-white mb-2"
          style={{ background: '#7C3AED' }} onClick={execute}>
          Confirm Exchange
        </button>
        <button className="w-full py-3.5 rounded-xl font-semibold text-gray-700 border border-gray-200" onClick={onClose}>Cancel</button>
      </div>
    </Sheet>
  );

  return (
    <Sheet onClose={onClose}>
      <div className="p-6 pb-10">
        <h2 className="text-xl font-bold text-gray-900 mb-1">Move Money</h2>
        <p className="text-gray-400 text-sm mb-5">Exchange between your accounts</p>

        {/* From */}
        <div className="bg-gray-50 rounded-2xl p-4 mb-3">
          <p className="text-xs text-gray-400 mb-2">From</p>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-xl">{FLAG[fromCurrency]}</span>
              <div>
                <p className="font-semibold text-gray-900">{fromCurrency}</p>
                <p className="text-xs text-gray-400">Balance: {sym(fromCurrency)}{fmt(fromBal)}</p>
              </div>
            </div>
            <input
              type="number"
              placeholder="0.00"
              value={rawAmt}
              onChange={e => setRawAmt(e.target.value)}
              className="text-right text-2xl font-bold text-gray-900 bg-transparent w-32 outline-none"
            />
          </div>
          {insufficient && <p className="text-red-500 text-xs mt-2">Insufficient balance</p>}
        </div>

        {/* Swap arrow */}
        <div className="flex justify-center mb-3">
          <div className="w-8 h-8 rounded-full bg-white shadow flex items-center justify-center border border-gray-100">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <path d="M8 3v10M4 9l4 4 4-4" stroke="#7C3AED" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </div>
        </div>

        {/* To */}
        <div className="bg-gray-50 rounded-2xl p-4 mb-5">
          <p className="text-xs text-gray-400 mb-2">To</p>
          <div className="flex items-center justify-between">
            <div className="flex gap-2">
              {others.map(c => (
                <button key={c}
                  onClick={() => setTo(c)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-sm font-semibold border-2 transition-all ${toCurrency === c ? 'border-purple-500 bg-purple-50 text-purple-700' : 'border-gray-200 text-gray-600'}`}>
                  {FLAG[c]} {c}
                </button>
              ))}
            </div>
            <div className="text-right">
              <p className="text-2xl font-bold text-green-600">{amount > 0 ? fmt(converted) : '0.00'}</p>
              <p className="text-xs text-gray-400">{sym(toCurrency)}</p>
            </div>
          </div>
        </div>

        {/* Rate */}
        {amount > 0 && (
          <div className="flex items-center justify-between text-xs text-gray-400 mb-5 px-1">
            <span>Rate: 1 {fromCurrency} = {rate} {toCurrency}</span>
            <span className="text-green-600 font-medium">No fees</span>
          </div>
        )}

        {/* Quick amounts */}
        <div className="flex gap-2 mb-5">
          {[50, 100, 250, 500].map(n => (
            <button key={n}
              onClick={() => setRawAmt(String(Math.min(n, fromBal)))}
              className="flex-1 py-2 rounded-xl bg-gray-100 text-gray-700 text-sm font-medium active:bg-gray-200">
              {sym(fromCurrency)}{n}
            </button>
          ))}
        </div>

        <button
          className="w-full py-3.5 rounded-xl font-semibold text-white disabled:opacity-40"
          style={{ background: '#7C3AED' }}
          disabled={amount <= 0 || insufficient}
          onClick={confirm}>
          Review Exchange
        </button>
      </div>
    </Sheet>
  );
}

// ─── Statements ────────────────────────────────────────────────────────────────

function Statements({
  currency, transactions, onClose,
}: {
  currency: string;
  transactions: Transaction[];
  onClose: () => void;
}) {
  const filtered = transactions.filter(tx => tx.currency === currency);
  return (
    <Sheet onClose={onClose}>
      <div className="p-6 pb-10">
        <div className="flex items-center gap-3 mb-5">
          <span className="text-2xl">{FLAG[currency]}</span>
          <div>
            <h2 className="text-xl font-bold text-gray-900">{currency} Statements</h2>
            <p className="text-gray-400 text-sm">{filtered.length} transaction{filtered.length !== 1 ? 's' : ''}</p>
          </div>
          <button className="ml-auto w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center text-gray-500 text-lg" onClick={onClose}>×</button>
        </div>

        {/* Month filter chips */}
        <div className="flex gap-2 mb-4 overflow-x-auto pb-1">
          {['Mar 2026', 'Feb 2026', 'Jan 2026'].map((m, i) => (
            <button key={m} className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap ${i === 0 ? 'bg-gray-900 text-white' : 'bg-gray-100 text-gray-600'}`}>{m}</button>
          ))}
        </div>

        {filtered.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-gray-400 text-sm">No {currency} transactions yet</p>
          </div>
        ) : (
          <div className="space-y-1">
            {filtered.map(tx => (
              <div key={tx.id} className="flex items-center gap-3 p-3 rounded-xl hover:bg-gray-50">
                <div className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${isIncoming(tx.type) ? 'bg-green-100' : 'bg-orange-100'}`}>
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                    {isIncoming(tx.type)
                      ? <path d="M8 2v12M2 8l6 6 6-6" stroke="#22C55E" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
                      : <path d="M8 14V2M2 8l6-6 6 6" stroke="#F5A623" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
                    }
                  </svg>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-900 truncate">{tx.description}</p>
                  <p className="text-xs text-gray-400">{fmtDate(tx.createdAt)}</p>
                </div>
                <div className="text-right">
                  <p className={`text-sm font-semibold ${isIncoming(tx.type) ? 'text-green-600' : 'text-red-500'}`}>{fmtAmt(tx)}</p>
                  <p className="text-[10px] text-gray-400 capitalize">{tx.status}</p>
                </div>
              </div>
            ))}
          </div>
        )}

        <button className="w-full mt-5 py-3 rounded-xl border border-gray-200 text-gray-700 font-medium text-sm flex items-center justify-center gap-2">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M3 8h10M8 3l5 5-5 5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
          Download PDF Statement
        </button>
      </div>
    </Sheet>
  );
}

// ─── Account Details ──────────────────────────────────────────────────────────

function AccountDetails({ currency, onClose }: { currency: string; onClose: () => void }) {
  const details: Record<string, { label: string; value: string }[]> = {
    GBP: [
      { label: 'Account Name',  value: 'Jason Maskell' },
      { label: 'Sort Code',     value: '20-47-91' },
      { label: 'Account No.',   value: '83741294' },
      { label: 'Bank',          value: 'Lifestyle Financial Ltd' },
      { label: 'IBAN',          value: 'GB29LIFX20479183741294' },
      { label: 'SWIFT / BIC',   value: 'LIFXGB2L' },
    ],
    EUR: [
      { label: 'Account Name',  value: 'Jason Maskell' },
      { label: 'IBAN',          value: 'DE89370400440532013000' },
      { label: 'SWIFT / BIC',   value: 'LIFXDE2F' },
      { label: 'Bank',          value: 'Lifestyle Financial Ltd' },
      { label: 'Reference',     value: 'LIFESTYLEEUR' },
    ],
    USD: [
      { label: 'Account Name',  value: 'Jason Maskell' },
      { label: 'Routing No.',   value: '026009593' },
      { label: 'Account No.',   value: '8374129401' },
      { label: 'Bank',          value: 'Lifestyle Financial Ltd' },
      { label: 'SWIFT / BIC',   value: 'LIFXUS33' },
      { label: 'Reference',     value: 'LIFESTYLEUSD' },
    ],
  };
  const rows = details[currency] ?? [];

  return (
    <Sheet onClose={onClose}>
      <div className="p-6 pb-10">
        <div className="flex items-center gap-3 mb-5">
          <span className="text-2xl">{FLAG[currency]}</span>
          <div>
            <h2 className="text-xl font-bold text-gray-900">{currency} Account Details</h2>
            <p className="text-gray-400 text-sm">Share to receive payments</p>
          </div>
          <button className="ml-auto w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center text-gray-500 text-lg" onClick={onClose}>×</button>
        </div>

        <div className="bg-gray-50 rounded-2xl p-4 mb-4 space-y-3">
          {rows.map(r => (
            <div key={r.label} className="flex items-center justify-between">
              <span className="text-xs text-gray-400 w-32">{r.label}</span>
              <div className="flex items-center gap-2 flex-1 justify-end">
                <span className="text-sm font-semibold text-gray-900 text-right">{r.value}</span>
                <button
                  className="text-gray-300 active:text-brand-500"
                  onClick={() => { navigator.clipboard.writeText(r.value); toast.success(`${r.label} copied`); }}>
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                    <rect x="5" y="5" width="8" height="9" rx="1.5" stroke="currentColor" strokeWidth="1.3"/>
                    <path d="M3 11V3.5A1.5 1.5 0 014.5 2H11" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round"/>
                  </svg>
                </button>
              </div>
            </div>
          ))}
        </div>

        <button
          className="w-full py-3.5 rounded-xl font-semibold text-white mb-2"
          style={{ background: '#16A34A' }}
          onClick={() => {
            const text = rows.map(r => `${r.label}: ${r.value}`).join('\n');
            navigator.clipboard.writeText(text);
            toast.success('All details copied');
          }}>
          Copy All Details
        </button>
        <button className="w-full py-3 rounded-xl border border-gray-200 text-gray-700 font-medium text-sm">
          Share via Message
        </button>
      </div>
    </Sheet>
  );
}

// ─── Manage Account ───────────────────────────────────────────────────────────

function ManageAccount({ currency, onClose }: { currency: string; onClose: () => void }) {
  const [frozen, setFrozen] = useState(false);
  const [notifs, setNotifs] = useState(true);
  const [limit, setLimit] = useState('5000');

  return (
    <Sheet onClose={onClose}>
      <div className="p-6 pb-10">
        <div className="flex items-center gap-3 mb-5">
          <span className="text-2xl">{FLAG[currency]}</span>
          <div>
            <h2 className="text-xl font-bold text-gray-900">Manage {currency} Account</h2>
          </div>
          <button className="ml-auto w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center text-gray-500 text-lg" onClick={onClose}>×</button>
        </div>

        {/* Freeze toggle */}
        <div className={`rounded-2xl p-4 mb-3 border-2 transition-colors ${frozen ? 'border-blue-400 bg-blue-50' : 'bg-gray-50 border-transparent'}`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${frozen ? 'bg-blue-100' : 'bg-gray-100'}`}>
                <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                  <path d="M10 2v16M2 10h16M4.93 4.93l10.14 10.14M15.07 4.93L4.93 15.07" stroke={frozen ? '#3B82F6' : '#9CA3AF'} strokeWidth="1.5" strokeLinecap="round"/>
                </svg>
              </div>
              <div>
                <p className="font-semibold text-gray-900 text-sm">{frozen ? 'Account Frozen' : 'Freeze Account'}</p>
                <p className="text-xs text-gray-400">{frozen ? 'Tap to unfreeze' : 'Temporarily block all activity'}</p>
              </div>
            </div>
            <button
              onClick={() => { setFrozen(f => !f); toast(frozen ? 'Account unfrozen' : 'Account frozen'); }}
              className={`w-12 h-6 rounded-full transition-colors relative ${frozen ? 'bg-blue-500' : 'bg-gray-300'}`}>
              <div className={`w-5 h-5 bg-white rounded-full shadow absolute top-0.5 transition-transform ${frozen ? 'translate-x-6' : 'translate-x-0.5'}`} />
            </button>
          </div>
        </div>

        {/* Daily limit */}
        <div className="bg-gray-50 rounded-2xl p-4 mb-3">
          <p className="text-sm font-semibold text-gray-900 mb-2">Daily Spending Limit</p>
          <div className="flex items-center gap-2">
            <span className="text-gray-500 font-medium">{sym(currency)}</span>
            <input
              type="number"
              value={limit}
              onChange={e => setLimit(e.target.value)}
              className="flex-1 text-lg font-bold text-gray-900 bg-transparent outline-none"
            />
            <button
              className="px-3 py-1.5 rounded-lg bg-gray-900 text-white text-xs font-semibold"
              onClick={() => toast.success(`Daily limit set to ${sym(currency)}${limit}`)}>
              Save
            </button>
          </div>
          <p className="text-xs text-gray-400 mt-1">Current limit: {sym(currency)}5,000 / day</p>
        </div>

        {/* Notifications */}
        <div className="bg-gray-50 rounded-2xl p-4 mb-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-semibold text-gray-900 text-sm">Transaction Alerts</p>
              <p className="text-xs text-gray-400">Get notified on every payment</p>
            </div>
            <button
              onClick={() => setNotifs(n => !n)}
              className={`w-12 h-6 rounded-full transition-colors relative ${notifs ? 'bg-green-500' : 'bg-gray-300'}`}>
              <div className={`w-5 h-5 bg-white rounded-full shadow absolute top-0.5 transition-transform ${notifs ? 'translate-x-6' : 'translate-x-0.5'}`} />
            </button>
          </div>
        </div>

        {/* Close account */}
        <button className="w-full py-3 rounded-xl border border-red-200 text-red-500 font-medium text-sm mt-2">
          Close {currency} Account
        </button>
      </div>
    </Sheet>
  );
}

// ─── Scheduled Payments ───────────────────────────────────────────────────────

function ScheduledPayments({ currency, onClose }: { currency: string; onClose: () => void }) {
  const scheduled = [
    { id: 's1', name: 'Netflix', amount: 1599, freq: 'Monthly', next: 'Apr 1', logo: '🎬' },
    { id: 's2', name: 'Spotify', amount: 999,  freq: 'Monthly', next: 'Mar 28', logo: '🎵' },
    { id: 's3', name: 'Gym Membership', amount: 4500, freq: 'Monthly', next: 'Apr 5', logo: '🏋️' },
  ].filter(() => currency === 'GBP'); // Only GBP has scheduled payments in demo

  return (
    <Sheet onClose={onClose}>
      <div className="p-6 pb-10">
        <div className="flex items-center gap-3 mb-5">
          <span className="text-2xl">{FLAG[currency]}</span>
          <div>
            <h2 className="text-xl font-bold text-gray-900">Scheduled Payments</h2>
            <p className="text-gray-400 text-sm">{currency} account</p>
          </div>
          <button className="ml-auto w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center text-gray-500 text-lg" onClick={onClose}>×</button>
        </div>

        {scheduled.length === 0 ? (
          <div className="text-center py-12">
            <div className="w-14 h-14 rounded-full bg-gray-100 flex items-center justify-center mx-auto mb-3">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                <rect x="3" y="4" width="18" height="17" rx="2" stroke="#9CA3AF" strokeWidth="1.5"/>
                <path d="M3 9h18M8 2v3M16 2v3" stroke="#9CA3AF" strokeWidth="1.5" strokeLinecap="round"/>
              </svg>
            </div>
            <p className="text-gray-400 text-sm">No scheduled payments for {currency}</p>
          </div>
        ) : (
          <div className="space-y-2">
            {scheduled.map(s => (
              <div key={s.id} className="flex items-center gap-3 bg-gray-50 rounded-2xl p-3.5">
                <span className="text-2xl">{s.logo}</span>
                <div className="flex-1">
                  <p className="font-semibold text-gray-900 text-sm">{s.name}</p>
                  <p className="text-xs text-gray-400">{s.freq} · Next: {s.next}</p>
                </div>
                <div className="text-right">
                  <p className="font-bold text-gray-900 text-sm">{sym(currency)}{(s.amount / 100).toFixed(2)}</p>
                  <button className="text-red-400 text-xs mt-0.5" onClick={() => toast('Cancelled')}>Cancel</button>
                </div>
              </div>
            ))}
          </div>
        )}

        <button className="w-full mt-5 py-3.5 rounded-xl font-semibold text-white" style={{ background: '#EF4444' }}>
          + Set Up New Scheduled Payment
        </button>
      </div>
    </Sheet>
  );
}

// ─── Fees ─────────────────────────────────────────────────────────────────────

function FeesSheet({ currency, onClose }: { currency: string; onClose: () => void }) {
  const feeRows = [
    { label: 'Account maintenance', value: 'Free' },
    { label: `${currency} payments`, value: 'Free' },
    { label: 'Currency exchange', value: 'Free' },
    { label: 'Incoming transfers', value: 'Free' },
    { label: 'Outgoing international', value: '0.5% (min £1)' },
    { label: 'ATM withdrawals (UK)', value: currency === 'GBP' ? 'Free up to £300/mo' : '1%' },
    { label: 'Card replacement', value: 'Free' },
  ] as { label: string; value: string }[];

  return (
    <Sheet onClose={onClose}>
      <div className="p-6 pb-10">
        <div className="flex items-center gap-3 mb-5">
          <span className="text-2xl">{FLAG[currency]}</span>
          <div>
            <h2 className="text-xl font-bold text-gray-900">{currency} Fees</h2>
            <p className="text-gray-400 text-sm">Transparent pricing</p>
          </div>
          <button className="ml-auto w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center text-gray-500 text-lg" onClick={onClose}>×</button>
        </div>

        <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 mb-4 flex gap-2">
          <span className="text-amber-500 text-lg">✓</span>
          <p className="text-amber-800 text-xs">Most transactions with Lifestyle are completely free. We only charge for a few specific services.</p>
        </div>

        <div className="space-y-0.5">
          {feeRows.map(r => (
            <div key={r.label} className="flex items-center justify-between p-3.5 rounded-xl hover:bg-gray-50">
              <span className="text-sm text-gray-600">{r.label}</span>
              <span className={`text-sm font-semibold ${r.value === 'Free' ? 'text-green-600' : 'text-gray-900'}`}>{r.value}</span>
            </div>
          ))}
        </div>
      </div>
    </Sheet>
  );
}

// ─── Tickets Sheet ────────────────────────────────────────────────────────────

interface WalletTicket {
  id: string;
  eventName: string;
  eventDate: string;
  eventVenue: string;
  businessName: string;
  price: number;
  currency: string;
  ticketRef: string;
  status: 'claimed' | 'used' | 'unclaimed' | 'expired';
}

const SYM_T: Record<string, string> = { GBP: '£', EUR: '€', USD: '$' };

function fmtEventDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' });
}

const MOCK_TICKETS: WalletTicket[] = [
  {
    id: 't1',
    eventName: 'Summer Music Festival',
    eventDate: '2026-07-12',
    eventVenue: 'Victoria Park, London',
    businessName: 'Festival Events Ltd',
    price: 8500,
    currency: 'GBP',
    ticketRef: 'TKT-M1A2B3',
    status: 'claimed',
  },
  {
    id: 't2',
    eventName: 'Rooftop Comedy Night',
    eventDate: '2026-05-03',
    eventVenue: 'The Skylark Bar, Manchester',
    businessName: 'Laugh Out Loud Ltd',
    price: 2500,
    currency: 'GBP',
    ticketRef: 'TKT-N4C5D6',
    status: 'claimed',
  },
];

function TicketDetail({ ticket, onBack, onClose }: { ticket: WalletTicket; onBack: () => void; onClose: () => void }) {
  const qrValue = `lifestyle://ticket?ref=${ticket.ticketRef}&id=${ticket.id}`;
  const isUsed  = ticket.status === 'used';

  return (
    <div
      className="fixed inset-0 z-[60] flex flex-col justify-end"
      style={{ background: 'rgba(0,0,0,0.65)' }}
      onClick={onClose}
    >
      <div
        className="bg-white rounded-t-3xl flex flex-col overflow-y-auto"
        style={{ maxHeight: '95vh' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 pt-5 pb-3 shrink-0">
          <div className="w-10 h-1 rounded-full bg-gray-200 mx-auto mb-4" />
          <div className="flex items-center gap-3">
            <button
              onClick={onBack}
              className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center shrink-0"
            >
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                <path d="M10 3L5 8l5 5" stroke="#374151" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </button>
            <h2 className="text-lg font-bold text-gray-900 flex-1 truncate">{ticket.eventName}</h2>
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center text-gray-500 text-lg shrink-0"
            >×</button>
          </div>
        </div>

        {/* Full ticket */}
        <div className="px-5 pb-24">
          <div className="rounded-3xl overflow-hidden shadow-lg border border-gray-100">
            {/* Top band */}
            <div
              className="px-6 py-6"
              style={{
                background: isUsed
                  ? 'linear-gradient(135deg, #6B7280 0%, #9CA3AF 100%)'
                  : 'linear-gradient(135deg, #0d9488 0%, #0f766e 60%, #065f46 100%)',
              }}
            >
              <p className="text-white/60 text-xs font-semibold uppercase tracking-widest mb-1">{ticket.businessName}</p>
              <p className="text-white font-bold text-2xl leading-tight mb-3">{ticket.eventName}</p>
              <span className={`inline-flex px-3 py-1 rounded-full text-xs font-bold ${isUsed ? 'bg-white/20 text-white' : 'bg-white text-teal-700'}`}>
                {isUsed ? 'Used' : '✓ Valid'}
              </span>
            </div>

            {/* Perforation */}
            <div className="relative bg-white">
              <div className="absolute -left-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-gray-100" />
              <div className="absolute -right-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-gray-100" />
              <div className="mx-4 border-t-2 border-dashed border-gray-200" />
            </div>

            {/* QR — large, centre stage */}
            <div className="bg-white pt-6 pb-4 flex flex-col items-center">
              <div className={`p-3 rounded-2xl border-2 ${isUsed ? 'border-gray-200 opacity-40' : 'border-gray-100 shadow-sm'}`}>
                <QRCodeSVG value={qrValue} size={200} level="H" includeMargin={false} />
              </div>
              <p className="text-xs text-gray-400 mt-3 font-medium">
                {isUsed ? 'This ticket has been used' : 'Show this QR to gain entry'}
              </p>
            </div>

            {/* Perforation 2 */}
            <div className="relative bg-white">
              <div className="absolute -left-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-gray-100" />
              <div className="absolute -right-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-gray-100" />
              <div className="mx-4 border-t-2 border-dashed border-gray-200" />
            </div>

            {/* Details grid */}
            <div className="bg-white px-6 py-5 grid grid-cols-2 gap-4">
              <div>
                <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider">Date</p>
                <p className="text-sm font-bold text-gray-900 mt-1">{fmtEventDate(ticket.eventDate)}</p>
              </div>
              {ticket.eventVenue && (
                <div>
                  <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider">Venue</p>
                  <p className="text-sm font-bold text-gray-900 mt-1">{ticket.eventVenue}</p>
                </div>
              )}
              <div>
                <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider">Price Paid</p>
                <p className="text-sm font-bold text-gray-900 mt-1">
                  {SYM_T[ticket.currency] ?? ticket.currency}{(ticket.price / 100).toFixed(2)}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider">Ticket Ref</p>
                <p className="text-sm font-mono font-bold text-gray-900 mt-1">{ticket.ticketRef}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function TicketsSheet({ tickets, onClose }: { tickets: WalletTicket[]; onClose: () => void }) {
  const [selected, setSelected] = useState<WalletTicket | null>(null);
  const active = tickets.filter((t) => t.status === 'claimed');
  const used   = tickets.filter((t) => t.status === 'used');

  if (selected) {
    return <TicketDetail ticket={selected} onBack={() => setSelected(null)} onClose={onClose} />;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col justify-end"
      style={{ background: 'rgba(0,0,0,0.55)' }}
      onClick={onClose}
    >
      {/* Sheet — flex column so header is fixed and list scrolls independently */}
      <div
        className="bg-white rounded-t-3xl flex flex-col"
        style={{ maxHeight: '95vh' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Fixed header */}
        <div className="px-6 pt-5 pb-4 shrink-0">
          <div className="w-10 h-1 rounded-full bg-gray-200 mx-auto mb-5" />
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold text-gray-900">My Tickets</h2>
              <p className="text-sm text-gray-400 mt-0.5">{active.length} active · {used.length} used</p>
            </div>
            <button
              className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center text-gray-500 text-lg"
              onClick={onClose}
            >×</button>
          </div>
        </div>

        {/* Scrollable ticket list — pb-28 ensures last card clears the bottom nav */}
        <div className="overflow-y-auto flex-1 px-6 pb-28">
          {tickets.length === 0 && (
            <div className="text-center py-12">
              <div className="w-14 h-14 rounded-full bg-gray-100 flex items-center justify-center mx-auto mb-3">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                  <path d="M15 5l1.5-1.5A2.121 2.121 0 0119.5 6.5L18 8m-3-3l-9 9m3-3l-3 3m0 0L4.5 19.5 9 18l9-9m-6 0l3 3" stroke="#9CA3AF" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              </div>
              <p className="text-gray-400 text-sm">No tickets yet</p>
              <p className="text-gray-300 text-xs mt-1">Tickets you purchase will appear here</p>
            </div>
          )}

          <div className="space-y-4">
            {tickets.map((ticket) => {
              const qrValue = `lifestyle://ticket?ref=${ticket.ticketRef}&id=${ticket.id}`;
              const isUsed  = ticket.status === 'used';
              return (
                <button
                  key={ticket.id}
                  className="w-full text-left rounded-2xl overflow-hidden border border-gray-100 shadow-sm active:scale-[0.98] transition-transform"
                  onClick={() => setSelected(ticket)}
                >
                  {/* Header band */}
                  <div
                    className="px-4 py-3"
                    style={{
                      background: isUsed
                        ? 'linear-gradient(135deg, #6B7280 0%, #9CA3AF 100%)'
                        : 'linear-gradient(135deg, #0d9488 0%, #10b981 100%)',
                    }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-white/70 text-[10px] font-medium uppercase tracking-wide">{ticket.businessName}</p>
                        <p className="text-white font-bold text-base leading-tight mt-0.5">{ticket.eventName}</p>
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-white/20 text-white text-[10px] font-semibold shrink-0">
                        {isUsed ? 'Used' : 'Valid'}
                      </span>
                    </div>
                  </div>

                  {/* Perforation */}
                  <div className="relative bg-white">
                    <div className="absolute -left-2 top-1/2 -translate-y-1/2 w-4 h-4 rounded-full bg-gray-50" />
                    <div className="absolute -right-2 top-1/2 -translate-y-1/2 w-4 h-4 rounded-full bg-gray-50" />
                    <div className="mx-3 border-t border-dashed border-gray-200" />
                  </div>

                  {/* Body: details left, QR right */}
                  <div className="bg-white px-4 py-4 flex gap-4 items-start">
                    {/* Details */}
                    <div className="flex-1 space-y-2.5 min-w-0">
                      <div>
                        <p className="text-[10px] text-gray-400 uppercase tracking-wide">Date</p>
                        <p className="text-xs font-semibold text-gray-800 mt-0.5">{fmtEventDate(ticket.eventDate)}</p>
                      </div>
                      {ticket.eventVenue && (
                        <div>
                          <p className="text-[10px] text-gray-400 uppercase tracking-wide">Venue</p>
                          <p className="text-xs font-semibold text-gray-800 mt-0.5">{ticket.eventVenue}</p>
                        </div>
                      )}
                      <div className="flex gap-4">
                        <div>
                          <p className="text-[10px] text-gray-400 uppercase tracking-wide">Price</p>
                          <p className="text-xs font-semibold text-gray-800 mt-0.5">
                            {SYM_T[ticket.currency] ?? ticket.currency}{(ticket.price / 100).toFixed(2)}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] text-gray-400 uppercase tracking-wide">Ref</p>
                          <p className="text-xs font-mono font-semibold text-gray-800 mt-0.5">{ticket.ticketRef}</p>
                        </div>
                      </div>
                    </div>

                    {/* QR code */}
                    <div className="flex flex-col items-center shrink-0">
                      <div className={`p-1.5 rounded-xl border ${isUsed ? 'border-gray-200 opacity-40' : 'border-gray-100'}`}>
                        <QRCodeSVG value={qrValue} size={76} level="M" />
                      </div>
                      <p className="text-[9px] text-gray-400 mt-1 text-center">
                        {isUsed ? 'Used' : 'Tap to expand'}
                      </p>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── QR Scanner Modal ─────────────────────────────────────────────────────────

function MyQRModal({ user, onClose }: { user: WalletUser; onClose: () => void }) {
  const qrValue = `lifestyle://wallet?userId=${user.id}&name=${encodeURIComponent(user.firstName + ' ' + user.lastName)}`;

  function copyLink() {
    navigator.clipboard.writeText(qrValue);
    toast.success('Payment link copied!');
  }

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-end" style={{ background: 'rgba(0,0,0,0.65)' }} onClick={onClose}>
      <div className="bg-white rounded-t-3xl p-6 pb-10" onClick={(e) => e.stopPropagation()}>
        <div className="w-10 h-1 rounded-full bg-gray-200 mx-auto mb-5" />
        <h2 className="text-center text-lg font-bold text-gray-900 mb-1">My Payment QR</h2>
        <p className="text-center text-xs text-gray-400 mb-5">A business can scan this to request payment from you</p>
        <div className="flex justify-center mb-4">
          <div className="p-3 rounded-2xl bg-white shadow-lg border border-gray-100">
            <QRCodeSVG value={qrValue} size={220} level="H" includeMargin />
          </div>
        </div>
        <p className="text-center font-semibold text-gray-900 mb-4">{user.firstName} {user.lastName}</p>
        <button
          onClick={copyLink}
          className="w-full py-3 rounded-xl border border-gray-200 text-gray-700 font-semibold text-sm mb-3"
        >
          Copy Payment Link
        </button>
        <button onClick={onClose} className="w-full py-3 rounded-xl bg-gray-100 text-gray-700 font-semibold text-sm">
          Close
        </button>
      </div>
    </div>
  );
}

function QrScanModal({ onClose }: { onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-end" style={{ background: 'rgba(0,0,0,0.7)' }}>
      <div className="bg-white rounded-t-3xl p-6 pb-8">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
              <rect x="2" y="2" width="6" height="6" rx="1" stroke="#1A1A1A" strokeWidth="1.5"/>
              <rect x="12" y="2" width="6" height="6" rx="1" stroke="#1A1A1A" strokeWidth="1.5"/>
              <rect x="2" y="12" width="6" height="6" rx="1" stroke="#1A1A1A" strokeWidth="1.5"/>
              <path d="M12 12h2v2h-2zM16 12v2M14 16h2v2h2" stroke="#1A1A1A" strokeWidth="1.5" strokeLinecap="round"/>
            </svg>
            <span className="font-semibold text-gray-900">Scan QR Code</span>
          </div>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-full bg-gray-100 text-gray-600 text-lg">×</button>
        </div>
        <div className="border-2 border-dashed border-gray-300 rounded-xl h-20 mb-4" />
        <button className="w-full py-3 rounded-xl bg-gray-900 text-white font-semibold flex items-center justify-center gap-2 mb-3">
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
            <circle cx="9" cy="9" r="3.5" stroke="white" strokeWidth="1.5"/>
            <path d="M9 2v1M9 15v1M2 9h1M15 9h1" stroke="white" strokeWidth="1.5" strokeLinecap="round"/>
          </svg>
          Start Camera
        </button>
        <button className="w-full py-3 rounded-xl border border-gray-200 text-gray-700 font-semibold mb-3">Demo Scan (Test Payment)</button>
        <p className="text-center text-xs text-gray-400">Point your camera at a payment QR code to scan</p>
      </div>
    </div>
  );
}

// ─── Dashboard ────────────────────────────────────────────────────────────────

export default function DashboardPage() {
  const router = useRouter();
  const [user, setUser]       = useState<WalletUser | null>(null);
  const [transactions, setTx] = useState<Transaction[]>(MOCK_TRANSACTIONS);
  const [loading, setLoading] = useState(true);
  const [activeTab, setTab]   = useState<'home' | 'payments' | 'spending' | 'cards'>('home');
  const [showQr, setShowQr]   = useState(false);
  const [showMyQR, setShowMyQR] = useState(false);
  const [addCount, setAddCount] = useState(0);
  const [sheet, setSheet]     = useState<ActiveSheet | null>(null);
  const [accountType] = useState<'personal' | 'business'>(() =>
    (typeof window !== 'undefined'
      ? (localStorage.getItem('lw_active_account') as 'personal' | 'business' | null) ?? 'personal'
      : 'personal')
  );

  // Business payment approval badge
  const [pendingApprovals, setPendingApprovals] = useState(0);
  useEffect(() => {
    const fetchApprovals = async () => {
      try {
        const res = await fetch('/api/wallet/business-approvals');
        if (res.ok) {
          const d = await res.json();
          setPendingApprovals(d.approvals?.filter((a: { status: string; expiresAt: string }) =>
            a.status === 'pending' && new Date(a.expiresAt) > new Date()
          ).length || 0);
        }
      } catch {}
    };
    fetchApprovals();
    const interval = setInterval(fetchApprovals, 30000);
    return () => clearInterval(interval);
  }, []);

  // Live balances — updated by FX exchanges
  const [balances, setBalances] = useState<Balances>(() =>
    accountType === 'business' ? BUSINESS_BALANCES : { GBP: 0, EUR: 0, USD: 1500, GOLD: 2850.00 }
  );

  const [totalCurrency, setTotalCurrency] = useState<'GBP' | 'EUR' | 'USD'>('GBP');
  const [showTotalPicker, setShowTotalPicker] = useState(false);
  const [showLoyalty, setShowLoyalty] = useState(false);
  const [showTickets, setShowTickets] = useState(false);
  const [walletTickets, setWalletTickets] = useState<WalletTicket[]>(MOCK_TICKETS);

  // ── Loyalty ──────────────────────────────────────────────────────────────────
  const [loyaltyPoints, setLoyaltyPoints]   = useState(8094);
  const MIN_REDEEM = 200;   // 200 pts minimum = £1.00 gross
  const FEE_RATE   = 0.05;  // 5% platform fee on redemptions

  const loyaltyGBP   = loyaltyPoints * 0.005; // 100 pts = £0.50
  const loyaltyCash  = fmt(
    totalCurrency === 'GBP' ? loyaltyGBP
    : totalCurrency === 'EUR' ? loyaltyGBP * FX.GBP.EUR
    : loyaltyGBP * FX.GBP.USD
  );

  // Redemption flow
  const [loyaltyView, setLoyaltyView]         = useState<'card' | 'redeem' | 'confirm' | 'done'>('card');
  const [redeemInput, setRedeemInput]         = useState('');
  const [redeemCurrency, setRedeemCurrency]   = useState<'GBP' | 'EUR' | 'USD'>('GBP');
  const [redeemLoading, setRedeemLoading]     = useState(false);
  const [redeemResult, setRedeemResult]       = useState<{
    pointsRedeemed: number; feePoints: number; netPoints: number;
    currencyValue: number; currency: string;
  } | null>(null);
  const [redeemError, setRedeemError]         = useState('');

  const redeemPts      = parseInt(redeemInput || '0', 10);
  const redeemFee      = Math.ceil(redeemPts * FEE_RATE);
  const redeemNet      = redeemPts - redeemFee;
  const redeemFxRate   = redeemCurrency === 'GBP' ? 1 : redeemCurrency === 'EUR' ? FX.GBP.EUR : FX.GBP.USD;
  const redeemValue    = redeemNet * 0.005 * redeemFxRate;
  const redeemValid    = !isNaN(redeemPts) && redeemPts >= MIN_REDEEM && redeemPts <= loyaltyPoints;

  function openLoyalty() {
    setLoyaltyView('card');
    setRedeemInput('');
    setRedeemError('');
    setRedeemResult(null);
    setShowLoyalty(true);
  }

  async function submitRedeem() {
    setRedeemLoading(true);
    setRedeemError('');
    try {
      const res  = await fetch('/api/wallet/loyalty/redeem', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ pointsToRedeem: redeemPts, currency: redeemCurrency }),
      });
      const data = await res.json();
      if (!res.ok) { setRedeemError(data.error ?? 'Redemption failed'); return; }
      setRedeemResult(data.redemption);
      setLoyaltyPoints(data.redemption.newPointsBalance);
      // Update local wallet balance display
      const creditMajor = data.redemption.currencyValue as number;
      setBalances(prev => ({
        ...prev,
        [redeemCurrency]: parseFloat((prev[redeemCurrency as keyof Balances] + creditMajor).toFixed(2)),
      }));
      setLoyaltyView('done');
    } catch {
      setRedeemError('Something went wrong. Please try again.');
    } finally {
      setRedeemLoading(false);
    }
  }

  useEffect(() => {
    if (accountType === 'business') {
      setTx(BUSINESS_TRANSACTIONS);
      setLoading(false);
      return;
    }
    (async () => {
      try {
        const res = await fetch('/api/wallet/me');
        if (res.status === 401) { router.push('/'); return; }
        const data = await res.json();
        setUser(data.user);
        setBalances(b => ({
          ...b,
          GBP: data.user.gbpBalance / 100,
          EUR: data.user.eurBalance / 100,
        }));
        const txRes = await fetch('/api/wallet/transactions?limit=10');
        if (txRes.ok) {
          const txData = await txRes.json();
          if (txData.transactions?.length) setTx(txData.transactions);
        }
      } catch {
        toast.error('Could not load your wallet');
      } finally {
        setLoading(false);
      }
    })();
  }, [router]);

  useEffect(() => {
    fetch('/api/wallet/tickets')
      .then((r) => r.ok ? r.json() : null)
      .then((d) => { if (d?.tickets?.length) setWalletTickets(d.tickets); })
      .catch(() => {});
  }, []);

  // ── Open Banking ──────────────────────────────────────────────────────────────
  const [obAccounts, setObAccounts] = useState<SaltEdgeAccount[]>([]);
  const [obLoading, setObLoading]   = useState(false);
  const [obConnecting, setObConnecting] = useState(false);

  useEffect(() => {
    if (accountType === 'business') return;
    setObLoading(true);
    fetch('/api/wallet/open-banking/accounts')
      .then((r) => r.ok ? r.json() : null)
      .then((d) => { if (d?.accounts) setObAccounts(d.accounts); })
      .catch(() => {})
      .finally(() => setObLoading(false));
  }, [accountType]);

  async function connectBank() {
    setObConnecting(true);
    try {
      const res = await fetch('/api/wallet/open-banking/connect', { method: 'POST' });
      const data = await res.json() as { connectUrl?: string; error?: string };
      if (!res.ok || !data.connectUrl) throw new Error(data.error ?? 'Failed');
      window.location.href = data.connectUrl;
    } catch (err) {
      toast.error('Could not start bank connection');
      setObConnecting(false);
    }
  }

  function handleExchange(from: string, to: string, amount: number) {
    const rate = FX[from]?.[to] ?? 1;
    setBalances(prev => ({
      ...prev,
      [from]: parseFloat(fmt(prev[from as keyof Balances] - amount)),
      [to]:   parseFloat(fmt(prev[to   as keyof Balances] + amount * rate)),
    }));
    setTx(prev => [
      {
        id: String(Date.now()),
        walletUserId: 'u1',
        reference: `FX${Date.now()}`,
        type: 'transfer_in',
        description: `${from} → ${to} Exchange`,
        amount: Math.round(amount * 100),
        currency: from as Currency,
        status: 'completed',
        createdAt: new Date().toISOString(),
        loyaltyPointsEarned: 0,
      },
      ...prev,
    ]);
    toast.success(`${sym(from)}${fmt(amount)} → ${sym(to)}${fmt(amount * rate)}`);
    setSheet(null);
  }

  const gbpBal  = fmt(balances.GBP + addCount * 100);
  const eurBal  = fmt(balances.EUR);
  const usdBal  = fmt(balances.USD);
  const adjGBP  = balances.GBP + addCount * 100;
  // Gold stored as GBP equivalent; display in totalCurrency
  const goldInGBP = balances.GOLD;
  const goldDisplay = fmt(
    totalCurrency === 'GBP' ? goldInGBP
    : totalCurrency === 'EUR' ? goldInGBP * FX.GBP.EUR
    : goldInGBP * FX.GBP.USD
  );
  const totalBal = fmt(
    totalCurrency === 'GBP' ? adjGBP + balances.EUR * FX.EUR.GBP + balances.USD * FX.USD.GBP + goldInGBP
    : totalCurrency === 'EUR' ? balances.EUR + adjGBP * FX.GBP.EUR + balances.USD * FX.USD.EUR + goldInGBP * FX.GBP.EUR
    : balances.USD + adjGBP * FX.GBP.USD + balances.EUR * FX.EUR.USD + goldInGBP * FX.GBP.USD
  );

  if (loading) return (
    <div className="app-shell flex items-center justify-center min-h-screen">
      <div className="flex flex-col items-center gap-3">
        <div className="w-10 h-10 rounded-full border-2 border-brand-500 border-t-transparent animate-spin" />
        <p className="text-gray-500 text-sm">Loading wallet…</p>
      </div>
    </div>
  );

  if (accountType === 'personal' && !user) return null;

  const displayName = accountType === 'business' ? 'JM Digital Ltd' : (user?.firstName ?? '');

  function openMenu(currency: string) { setSheet({ type: 'menu', currency }); }
  function openAction(type: ActiveSheet['type'], currency: string) { setSheet({ type, currency } as ActiveSheet); }

  return (
    <div className="app-shell min-h-screen pb-20">

      {showQr && <QrScanModal onClose={() => setShowQr(false)} />}
      {showMyQR && user && <MyQRModal user={user} onClose={() => setShowMyQR(false)} />}
      {showTickets && <TicketsSheet tickets={walletTickets} onClose={() => setShowTickets(false)} />}

      {/* ── Sheets ── */}
      {sheet?.type === 'menu' && (
        <CurrencyMenu
          currency={sheet.currency}
          balances={balances}
          onAction={action => openAction(action, sheet.currency)}
          onClose={() => setSheet(null)}
          displayCurrency={sheet.currency === 'GOLD' ? totalCurrency : undefined}
        />
      )}
      {sheet?.type === 'moveMoney' && (
        <MoveMoney
          fromCurrency={sheet.currency}
          balances={balances}
          onExchange={handleExchange}
          onClose={() => setSheet(null)}
        />
      )}
      {sheet?.type === 'statements' && (
        <Statements currency={sheet.currency} transactions={transactions} onClose={() => setSheet(null)} />
      )}
      {sheet?.type === 'accountDetails' && (
        <AccountDetails currency={sheet.currency} onClose={() => setSheet(null)} />
      )}
      {sheet?.type === 'manageAccount' && (
        <ManageAccount currency={sheet.currency} onClose={() => setSheet(null)} />
      )}
      {sheet?.type === 'scheduled' && (
        <ScheduledPayments currency={sheet.currency} onClose={() => setSheet(null)} />
      )}
      {sheet?.type === 'fees' && (
        <FeesSheet currency={sheet.currency} onClose={() => setSheet(null)} />
      )}

      {/* ── HOME TAB ── */}
      {activeTab === 'home' && (
        <div onClick={() => showTotalPicker && setShowTotalPicker(false)}>
          {/* Header */}
          <div className="flex items-center justify-between px-5 pt-12 pb-4">
            <div className="flex flex-col gap-1">
              <button className="px-4 py-1.5 rounded-full bg-brand-500 text-white text-sm font-semibold self-start">
                {accountType === 'business' ? '🏢 ' + displayName : 'Welcome back ' + displayName}
              </button>
              {accountType === 'business' && (
                <span className="px-3 py-0.5 rounded-full text-[11px] font-semibold self-start"
                  style={{ background: 'rgba(245,166,35,0.15)', color: '#E8950C' }}>
                  Business Account
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button className="text-gray-600 text-sm font-medium">Help</button>
              {/* Business approval notifications */}
              <button
                onClick={() => router.push('/approvals')}
                className="relative w-9 h-9 flex items-center justify-center rounded-full bg-white shadow-card"
                title="Business payment approvals"
              >
                <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
                  <path d="M9 2a5 5 0 00-5 5v3l-1.5 2h13L14 10V7a5 5 0 00-5-5z" stroke="#1A1A1A" strokeWidth="1.5" strokeLinejoin="round"/>
                  <path d="M7 14a2 2 0 004 0" stroke="#1A1A1A" strokeWidth="1.5" strokeLinecap="round"/>
                </svg>
                {pendingApprovals > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-red-500 text-white text-[9px] font-bold rounded-full flex items-center justify-center">
                    {pendingApprovals > 9 ? '9+' : pendingApprovals}
                  </span>
                )}
              </button>
              <button onClick={() => router.push('/profile')}
                className="w-9 h-9 flex items-center justify-center rounded-full bg-white shadow-card">
                <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
                  <circle cx="9" cy="7" r="3" stroke="#1A1A1A" strokeWidth="1.5"/>
                  <path d="M3 16c0-3.314 2.686-6 6-6s6 2.686 6 6" stroke="#1A1A1A" strokeWidth="1.5" strokeLinecap="round"/>
                </svg>
              </button>
            </div>
          </div>

          {/* Total Balance */}
          <div className="mx-5 surface p-5 mb-3">
            <div className="flex items-center justify-between mb-1">
              <p className="text-gray-500 text-sm">Total Balance</p>
              <div className="relative">
                <button
                  className="w-7 h-7 rounded-full flex items-center justify-center text-gray-400 active:bg-gray-100"
                  onClick={() => setShowTotalPicker(v => !v)}>
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                    <circle cx="3" cy="8" r="1.5" fill="currentColor"/>
                    <circle cx="8" cy="8" r="1.5" fill="currentColor"/>
                    <circle cx="13" cy="8" r="1.5" fill="currentColor"/>
                  </svg>
                </button>
                {showTotalPicker && (
                  <div className="absolute right-0 top-8 bg-white rounded-2xl shadow-lg border border-gray-100 z-10 overflow-hidden w-40"
                    onClick={e => e.stopPropagation()}>
                    {(['GBP', 'EUR', 'USD'] as const).map(c => (
                      <button key={c}
                        className="w-full flex items-center justify-between px-4 py-3 text-sm hover:bg-gray-50 active:bg-gray-100"
                        onClick={() => { setTotalCurrency(c); setShowTotalPicker(false); }}>
                        <span className="flex items-center gap-2">
                          <span>{FLAG[c]}</span>
                          <span className="font-medium text-gray-900">{c}</span>
                        </span>
                        {totalCurrency === c && (
                          <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                            <path d="M2 7l3.5 3.5L12 3" stroke="#F5A623" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
                          </svg>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
            <p className="text-brand-500 text-3xl font-bold">{sym(totalCurrency)}{totalBal}</p>
          </div>

          {/* Currency Cards */}
          <div className="px-5 space-y-3 mb-4">
            {/* GBP */}
            <div className="surface p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="text-2xl">🇬🇧</span>
                <div>
                  <p className="font-semibold text-gray-900">GBP</p>
                  <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-bold text-white" style={{ background: '#3B82F6' }}>UK</span>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <p className="font-bold text-gray-900 text-lg">£{gbpBal}</p>
                <button className="text-gray-400 p-1" onClick={() => openMenu('GBP')}>
                  <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
                    <circle cx="4" cy="9" r="1.5" fill="currentColor"/>
                    <circle cx="9" cy="9" r="1.5" fill="currentColor"/>
                    <circle cx="14" cy="9" r="1.5" fill="currentColor"/>
                  </svg>
                </button>
              </div>
            </div>

            {/* EUR */}
            <div className="surface p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="text-2xl">🇪🇺</span>
                <div>
                  <p className="font-semibold text-gray-900">EUR</p>
                  <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-bold text-white" style={{ background: '#3B82F6' }}>EU</span>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <p className="font-bold text-gray-900 text-lg">€{eurBal}</p>
                <button className="text-gray-400 p-1" onClick={() => openMenu('EUR')}>
                  <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
                    <circle cx="4" cy="9" r="1.5" fill="currentColor"/>
                    <circle cx="9" cy="9" r="1.5" fill="currentColor"/>
                    <circle cx="14" cy="9" r="1.5" fill="currentColor"/>
                  </svg>
                </button>
              </div>
            </div>

            {/* USD */}
            <div className="p-4 flex items-center justify-between rounded-2xl border-2 border-brand-400"
              style={{ background: 'rgba(245,166,35,0.05)' }}>
              <div className="flex items-center gap-3">
                <span className="text-2xl">🇺🇸</span>
                <div>
                  <p className="font-semibold text-gray-900">USD</p>
                  <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-bold text-white" style={{ background: '#22C55E' }}>US</span>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <p className="font-bold text-gray-900 text-lg">${usdBal}</p>
                <button className="text-gray-400 p-1" onClick={() => openMenu('USD')}>
                  <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
                    <circle cx="4" cy="9" r="1.5" fill="currentColor"/>
                    <circle cx="9" cy="9" r="1.5" fill="currentColor"/>
                    <circle cx="14" cy="9" r="1.5" fill="currentColor"/>
                  </svg>
                </button>
              </div>
            </div>

            {/* GOLD */}
            <div className="p-4 flex items-center justify-between rounded-2xl border-2"
              style={{ background: 'linear-gradient(135deg, rgba(212,160,23,0.08) 0%, rgba(245,210,50,0.08) 100%)', borderColor: '#D4A017' }}>
              <div className="flex items-center gap-3">
                <span className="text-2xl">🥇</span>
                <div>
                  <p className="font-semibold text-gray-900">Gold</p>
                  <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-bold text-white" style={{ background: '#D4A017' }}>XAU</span>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <p className="font-bold text-gray-900 text-lg">{sym(totalCurrency)}{goldDisplay}</p>
                <button className="text-gray-400 p-1" onClick={() => openMenu('GOLD')}>
                  <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
                    <circle cx="4" cy="9" r="1.5" fill="currentColor"/>
                    <circle cx="9" cy="9" r="1.5" fill="currentColor"/>
                    <circle cx="14" cy="9" r="1.5" fill="currentColor"/>
                  </svg>
                </button>
              </div>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="px-5 grid grid-cols-2 gap-3 mb-4">
            <ActionTile
              icon={<svg width="22" height="22" viewBox="0 0 22 22" fill="none"><path d="M11 4v14M4 11l7-7 7 7" stroke="#F5A623" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>}
              label="Send Payment"
              onClick={() => setShowQr(true)}
            />
            <ActionTile
              icon={<svg width="22" height="22" viewBox="0 0 22 22" fill="none"><path d="M11 4v14M4 11l7 7 7-7" stroke="#22C55E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>}
              label="Add Money"
              highlight
              onClick={() => { setAddCount(c => c + 1); setBalances(b => ({ ...b, GBP: b.GBP + 100 })); toast.success('+£100 added'); }}
            />
            <ActionTile
              icon={<svg width="22" height="22" viewBox="0 0 22 22" fill="none"><path d="M11 18V4M4 11l7 7 7-7" stroke="#EF4444" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>}
              label="Request Payment"
              onClick={() => setShowMyQR(true)}
            />
            <ActionTile
              icon={<svg width="22" height="22" viewBox="0 0 22 22" fill="none"><rect x="3" y="3" width="6" height="6" rx="1" stroke="#F5A623" strokeWidth="1.8"/><rect x="13" y="3" width="6" height="6" rx="1" stroke="#F5A623" strokeWidth="1.8"/><rect x="3" y="13" width="6" height="6" rx="1" stroke="#F5A623" strokeWidth="1.8"/><path d="M13 13h2v2h-2zM17 13v2M15 17h2v2h2" stroke="#F5A623" strokeWidth="1.5" strokeLinecap="round"/></svg>}
              label="Scan QR"
              highlight
              onClick={() => setShowQr(true)}
            />
          </div>

          {/* Recent Transactions */}
          <div className="px-5 mb-4">
            <div className="surface p-4">
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-semibold text-gray-900">Recent Transactions</h2>
                <Link href="#" className="text-brand-500 text-sm flex items-center gap-1">
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M2 7h10M7 2l5 5-5 5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
                  View All
                </Link>
              </div>
              {transactions.slice(0, 3).map((tx) => (
                <div key={tx.id} className="tx-row">
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${isIncoming(tx.type) ? 'bg-green-100' : 'bg-orange-100'}`}>
                    <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
                      {isIncoming(tx.type)
                        ? <path d="M9 3v12M3 9l6 6 6-6" stroke="#22C55E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                        : <path d="M9 15V3M3 9l6-6 6 6" stroke="#F5A623" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                      }
                    </svg>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate">{tx.description}</p>
                    <p className="text-xs text-gray-400">{fmtDate(tx.createdAt)}</p>
                  </div>
                  <p className={`text-sm font-semibold ${isIncoming(tx.type) ? 'text-green-600' : 'text-red-500'}`}>
                    {fmtAmt(tx)}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Discover Partner Merchants */}
          <div className="px-5 mb-4">
            <button className="btn-primary" onClick={() => router.push('/merchants')}>
              Discover Partner Merchants
            </button>
          </div>

          {/* Loyalty Card banner */}
          <div className="px-5 mb-6">
            <button
              className="w-full rounded-2xl p-4 flex items-center justify-between"
              style={{ background: 'linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%)' }}
              onClick={() => openLoyalty()}
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full flex items-center justify-center" style={{ background: 'rgba(245,166,35,0.2)' }}>
                  <span className="text-xl">⭐</span>
                </div>
                <div className="text-left">
                  <p className="font-bold text-white text-sm">Loyalty Card</p>
                  <p className="text-xs" style={{ color: 'rgba(255,255,255,0.6)' }}>{loyaltyPoints.toLocaleString()} pts • Tap to view</p>
                </div>
              </div>
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
                <path d="M7 5l4 4-4 4" stroke="rgba(255,255,255,0.5)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </button>
          </div>

          {/* My Tickets banner */}
          <div className="px-5 mb-6">
            <button
              className="w-full rounded-2xl p-4 flex items-center justify-between"
              style={{ background: 'linear-gradient(135deg, #0d9488 0%, #0f766e 50%, #065f46 100%)' }}
              onClick={() => setShowTickets(true)}
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full flex items-center justify-center" style={{ background: 'rgba(255,255,255,0.2)' }}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M15 5l1.5-1.5A2.121 2.121 0 0119.5 6.5L18 8m-3-3l-9 9m3-3l-3 3m0 0L4.5 19.5 9 18l9-9m-6 0l3 3"/>
                  </svg>
                </div>
                <div className="text-left">
                  <p className="font-bold text-white text-sm">My Tickets</p>
                  <p className="text-xs" style={{ color: 'rgba(255,255,255,0.65)' }}>
                    {walletTickets.filter(t => t.status === 'claimed').length > 0
                      ? `${walletTickets.filter(t => t.status === 'claimed').length} active ticket${walletTickets.filter(t => t.status === 'claimed').length !== 1 ? 's' : ''} · Tap to view`
                      : 'View & manage your event tickets'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {walletTickets.filter(t => t.status === 'claimed').length > 0 && (
                  <span className="w-6 h-6 rounded-full bg-white text-teal-700 text-xs font-bold flex items-center justify-center">
                    {walletTickets.filter(t => t.status === 'claimed').length}
                  </span>
                )}
                <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
                  <path d="M7 5l4 4-4 4" stroke="rgba(255,255,255,0.5)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              </div>
            </button>
          </div>

          {/* ── Open Banking ── */}
          {accountType === 'personal' && (
            <div className="px-5 mb-6">
              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                {/* Header */}
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-8 h-8 rounded-xl bg-slate-100 flex items-center justify-center flex-shrink-0">
                    <svg width="18" height="18" viewBox="0 0 20 20" fill="none">
                      <rect x="2" y="7" width="16" height="11" rx="2" stroke="#64748B" strokeWidth="1.5"/>
                      <path d="M5 7V6a5 5 0 0110 0v1" stroke="#64748B" strokeWidth="1.5" strokeLinecap="round"/>
                      <path d="M7 12h2m2 0h2" stroke="#64748B" strokeWidth="1.5" strokeLinecap="round"/>
                    </svg>
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-gray-900">Open Banking</p>
                    <p className="text-xs text-gray-400">View all your accounts in one place</p>
                  </div>
                </div>

                {obLoading ? (
                  /* Loading skeleton */
                  <div className="space-y-2">
                    {[1, 2].map((i) => (
                      <div key={i} className="h-10 rounded-xl bg-slate-100 animate-pulse" />
                    ))}
                  </div>
                ) : obAccounts.length === 0 ? (
                  /* Empty state */
                  <div className="text-center py-3">
                    <p className="text-xs text-gray-400 mb-3">Connect your bank to see live balances here</p>
                    <button
                      onClick={connectBank}
                      disabled={obConnecting}
                      className="px-4 py-2 rounded-xl text-sm font-semibold text-white disabled:opacity-50"
                      style={{ background: '#F5A623' }}
                    >
                      {obConnecting ? 'Connecting…' : 'Connect Bank'}
                    </button>
                  </div>
                ) : (
                  /* Account list */
                  <div className="space-y-2">
                    {obAccounts.map((acc) => (
                      <div key={acc.id} className="flex items-center justify-between bg-slate-50 rounded-xl px-3 py-2.5">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-full bg-white border border-slate-200 flex items-center justify-center text-[11px] font-bold text-slate-500">
                            {acc.currency_code}
                          </div>
                          <div>
                            <p className="text-xs font-semibold text-gray-800 leading-tight">{acc.name}</p>
                            <p className="text-[10px] text-gray-400 capitalize">{acc.nature}</p>
                          </div>
                        </div>
                        <p className="text-sm font-bold text-gray-900">
                          {acc.currency_code === 'GBP' ? '£' : acc.currency_code === 'EUR' ? '€' : '$'}
                          {acc.balance.toFixed(2)}
                        </p>
                      </div>
                    ))}
                    <button
                      onClick={connectBank}
                      disabled={obConnecting}
                      className="w-full mt-1 py-2 rounded-xl text-xs font-semibold text-slate-600 border border-slate-200 hover:bg-slate-50 disabled:opacity-50"
                    >
                      {obConnecting ? 'Connecting…' : '+ Add another bank'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Refer & Earn banner */}
          <div className="px-5 mb-6">
            <Link
              href="/referrals"
              className="w-full rounded-2xl p-4 flex items-center justify-between block"
              style={{ background: 'linear-gradient(135deg, #312e81 0%, #4c1d95 50%, #6d28d9 100%)' }}
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full flex items-center justify-center" style={{ background: 'rgba(167,139,250,0.25)' }}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.9)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/>
                    <line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/>
                  </svg>
                </div>
                <div className="text-left">
                  <p className="font-bold text-white text-sm">Refer & Earn</p>
                  <p className="text-xs" style={{ color: 'rgba(255,255,255,0.65)' }}>Earn 5% of fees from friends you invite</p>
                </div>
              </div>
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
                <path d="M7 5l4 4-4 4" stroke="rgba(255,255,255,0.5)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </Link>
          </div>

          {/* Loyalty modal */}
          {showLoyalty && (
            <div className="fixed inset-0 z-50 flex items-end justify-center" style={{ background: 'rgba(0,0,0,0.5)' }}
              onClick={() => { setShowLoyalty(false); setLoyaltyView('card'); }}>
              <div className="w-full max-w-sm rounded-t-3xl pb-8 pt-6 px-6" style={{ background: '#fff' }} onClick={e => e.stopPropagation()}>
                <div className="w-10 h-1 rounded-full bg-gray-200 mx-auto mb-5" />

                {/* ── CARD VIEW ── */}
                {loyaltyView === 'card' && (
                  <>
                    {/* Card visual */}
                    <div className="rounded-2xl p-5 mb-5" style={{ background: 'linear-gradient(135deg, #1a1a2e 0%, #0f3460 100%)' }}>
                      <div className="flex items-center justify-between mb-5">
                        <div>
                          <p className="text-xs font-medium" style={{ color: 'rgba(255,255,255,0.6)' }}>LIFESTYLE WALLET</p>
                          <p className="text-white font-bold text-lg">Loyalty Card</p>
                        </div>
                        <span className="text-3xl">⭐</span>
                      </div>
                      <div className="flex items-end justify-between">
                        <div>
                          <p className="text-xs mb-1" style={{ color: 'rgba(255,255,255,0.5)' }}>Points Balance</p>
                          <p className="text-white text-3xl font-bold">{loyaltyPoints.toLocaleString()}</p>
                          <p className="text-xs mt-0.5" style={{ color: 'rgba(255,255,255,0.5)' }}>points</p>
                        </div>
                        <div className="text-right">
                          <p className="text-xs mb-1" style={{ color: 'rgba(255,255,255,0.5)' }}>Cash Value</p>
                          <p className="text-2xl font-bold" style={{ color: '#F5A623' }}>{sym(totalCurrency)}{loyaltyCash}</p>
                          <p className="text-xs mt-0.5" style={{ color: 'rgba(255,255,255,0.5)' }}>{totalCurrency}</p>
                        </div>
                      </div>
                    </div>

                    {/* Rate info */}
                    <div className="rounded-xl bg-amber-50 border border-amber-100 p-3 mb-4 flex items-start gap-3">
                      <span className="text-sm mt-0.5">💡</span>
                      <p className="text-xs text-gray-600 leading-relaxed">
                        <span className="font-semibold text-gray-900">100 points = £0.50.</span> Your {loyaltyPoints.toLocaleString()} points are worth <span className="font-semibold text-gray-900">{sym(totalCurrency)}{loyaltyCash}</span>. Min. redemption 200 pts. A 5% platform fee applies.
                      </p>
                    </div>

                    <div className="flex gap-2">
                      <button className="flex-1 py-3 rounded-2xl border border-gray-200 text-gray-600 font-semibold text-sm"
                        onClick={() => { setShowLoyalty(false); setLoyaltyView('card'); }}>
                        Close
                      </button>
                      <button className="flex-1 py-3 rounded-2xl font-semibold text-white text-sm"
                        style={{ background: '#F5A623' }}
                        onClick={() => { setRedeemCurrency(totalCurrency as 'GBP'|'EUR'|'USD'); setLoyaltyView('redeem'); }}>
                        Spend Points
                      </button>
                    </div>
                  </>
                )}

                {/* ── REDEEM VIEW ── */}
                {loyaltyView === 'redeem' && (
                  <>
                    <div className="flex items-center gap-2 mb-4">
                      <button onClick={() => setLoyaltyView('card')} className="w-7 h-7 rounded-full bg-gray-100 flex items-center justify-center">
                        <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M9 2L4 7l5 5" stroke="#374151" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>
                      </button>
                      <p className="font-bold text-gray-900 text-base">Spend Points</p>
                    </div>

                    {/* Balance pill */}
                    <div className="flex items-center justify-between bg-gray-50 rounded-xl px-4 py-2.5 mb-4">
                      <span className="text-xs text-gray-500">Available</span>
                      <span className="text-sm font-bold text-gray-900">{loyaltyPoints.toLocaleString()} pts</span>
                    </div>

                    {/* Currency selector */}
                    <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1.5">Redeem into</p>
                    <div className="flex gap-2 mb-4">
                      {(['GBP','EUR','USD'] as const).map(c => (
                        <button key={c} onClick={() => setRedeemCurrency(c)}
                          className={`flex-1 py-2 rounded-xl text-xs font-semibold border transition-colors ${redeemCurrency === c ? 'text-white border-transparent' : 'text-gray-500 border-gray-200 bg-white'}`}
                          style={redeemCurrency === c ? { background: '#1a1a2e' } : {}}>
                          {sym(c)} {c}
                        </button>
                      ))}
                    </div>

                    {/* Points input */}
                    <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1.5">Points to spend</p>
                    <div className="flex items-center gap-2 mb-1">
                      <input
                        type="number" min={MIN_REDEEM} max={loyaltyPoints} step={MIN_REDEEM}
                        value={redeemInput}
                        onChange={e => setRedeemInput(e.target.value.replace(/\D/g,''))}
                        placeholder={`Min ${MIN_REDEEM}`}
                        className="flex-1 border border-gray-200 rounded-xl px-4 py-3 text-sm font-semibold text-gray-900 outline-none focus:border-amber-400"
                      />
                      <button onClick={() => setRedeemInput(String(loyaltyPoints))}
                        className="px-3 py-3 rounded-xl text-xs font-bold border border-gray-200 text-gray-600 hover:bg-gray-50">
                        Max
                      </button>
                    </div>
                    <p className="text-xs text-gray-400 mb-4">Min {MIN_REDEEM} pts · multiples of any amount</p>

                    {/* Live breakdown */}
                    {redeemPts >= MIN_REDEEM && (
                      <div className="rounded-xl bg-slate-50 border border-slate-100 p-3 mb-4 space-y-1.5 text-xs">
                        <div className="flex justify-between text-gray-500">
                          <span>Points to redeem</span><span className="font-medium text-gray-900">{redeemPts.toLocaleString()} pts</span>
                        </div>
                        <div className="flex justify-between text-gray-500">
                          <span>Platform fee (5%)</span><span className="font-medium text-red-500">−{redeemFee} pts</span>
                        </div>
                        <div className="border-t border-slate-200 pt-1.5 flex justify-between font-semibold">
                          <span className="text-gray-700">You receive</span>
                          <span style={{ color: '#F5A623' }}>{sym(redeemCurrency)}{redeemValue.toFixed(2)}</span>
                        </div>
                      </div>
                    )}

                    {redeemError && <p className="text-xs text-red-500 mb-3">{redeemError}</p>}

                    <button
                      disabled={!redeemValid}
                      onClick={() => setLoyaltyView('confirm')}
                      className="w-full py-3.5 rounded-2xl font-semibold text-white text-sm disabled:opacity-40 transition-opacity"
                      style={{ background: '#F5A623' }}>
                      Review Redemption
                    </button>
                  </>
                )}

                {/* ── CONFIRM VIEW ── */}
                {loyaltyView === 'confirm' && (
                  <>
                    <p className="font-bold text-gray-900 text-base mb-4">Confirm Redemption</p>

                    <div className="rounded-2xl p-4 mb-4 space-y-3" style={{ background: 'linear-gradient(135deg, #1a1a2e 0%, #0f3460 100%)' }}>
                      <div className="flex justify-between text-xs" style={{ color: 'rgba(255,255,255,0.6)' }}>
                        <span>Spending</span><span className="text-white font-bold">{redeemPts.toLocaleString()} points</span>
                      </div>
                      <div className="flex justify-between text-xs" style={{ color: 'rgba(255,255,255,0.6)' }}>
                        <span>Platform fee (5%)</span><span style={{ color: '#f87171' }}>−{redeemFee} pts</span>
                      </div>
                      <div className="border-t pt-3 flex justify-between" style={{ borderColor: 'rgba(255,255,255,0.1)' }}>
                        <span className="text-xs font-medium" style={{ color: 'rgba(255,255,255,0.7)' }}>Wallet credit</span>
                        <span className="text-xl font-bold" style={{ color: '#F5A623' }}>{sym(redeemCurrency)}{redeemValue.toFixed(2)}</span>
                      </div>
                    </div>

                    <p className="text-xs text-gray-400 text-center mb-5 leading-relaxed">
                      {redeemPts.toLocaleString()} pts redeemed · {redeemFee} pts fee · {sym(redeemCurrency)}{redeemValue.toFixed(2)} added to your {redeemCurrency} balance
                    </p>

                    {redeemError && <p className="text-xs text-red-500 mb-3 text-center">{redeemError}</p>}

                    <div className="flex gap-2">
                      <button className="flex-1 py-3 rounded-2xl border border-gray-200 text-gray-600 font-semibold text-sm"
                        onClick={() => setLoyaltyView('redeem')}>
                        Back
                      </button>
                      <button
                        disabled={redeemLoading}
                        onClick={submitRedeem}
                        className="flex-1 py-3 rounded-2xl font-semibold text-white text-sm disabled:opacity-60"
                        style={{ background: '#F5A623' }}>
                        {redeemLoading ? 'Processing…' : 'Confirm'}
                      </button>
                    </div>
                  </>
                )}

                {/* ── DONE VIEW ── */}
                {loyaltyView === 'done' && redeemResult && (
                  <>
                    <div className="text-center mb-6">
                      <div className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-3" style={{ background: 'rgba(245,166,35,0.12)' }}>
                        <svg width="32" height="32" viewBox="0 0 32 32" fill="none">
                          <circle cx="16" cy="16" r="13" stroke="#F5A623" strokeWidth="2"/>
                          <path d="M10 16l4 4 8-8" stroke="#F5A623" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                        </svg>
                      </div>
                      <p className="font-bold text-gray-900 text-lg">Points Redeemed!</p>
                      <p className="text-3xl font-bold mt-1" style={{ color: '#F5A623' }}>
                        {sym(redeemResult.currency)}{redeemResult.currencyValue.toFixed(2)}
                      </p>
                      <p className="text-xs text-gray-400 mt-1">added to your {redeemResult.currency} wallet</p>
                    </div>

                    <div className="rounded-xl bg-gray-50 p-3 mb-5 space-y-1.5 text-xs">
                      <div className="flex justify-between text-gray-500">
                        <span>Points redeemed</span><span className="font-medium text-gray-900">{redeemResult.pointsRedeemed.toLocaleString()}</span>
                      </div>
                      <div className="flex justify-between text-gray-500">
                        <span>Platform fee</span><span className="font-medium text-gray-500">−{redeemResult.feePoints} pts</span>
                      </div>
                      <div className="flex justify-between text-gray-500">
                        <span>Remaining balance</span><span className="font-medium text-gray-900">{loyaltyPoints.toLocaleString()} pts</span>
                      </div>
                    </div>

                    <button className="w-full py-3.5 rounded-2xl font-semibold text-white text-sm"
                      style={{ background: '#F5A623' }}
                      onClick={() => { setShowLoyalty(false); setLoyaltyView('card'); }}>
                      Done
                    </button>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── PAYMENTS TAB ── */}
      {activeTab === 'payments' && (
        <div>
          <div className="page-header">
            <h1 className="text-2xl font-bold">Payments</h1>
            <p className="text-white/80 text-sm mt-0.5">Send and receive money</p>
          </div>
          <div className="px-5 mt-5">
            <div className="surface p-4">
              <h2 className="font-semibold text-gray-900 mb-3">Transaction History</h2>
              {transactions.map((tx) => (
                <div key={tx.id} className="tx-row">
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${isIncoming(tx.type) ? 'bg-green-100' : 'bg-orange-100'}`}>
                    <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
                      {isIncoming(tx.type)
                        ? <path d="M9 3v12M3 9l6 6 6-6" stroke="#22C55E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                        : <path d="M9 15V3M3 9l6-6 6 6" stroke="#F5A623" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                      }
                    </svg>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate">{tx.description}</p>
                    <p className="text-xs text-gray-400">{fmtDate(tx.createdAt)}</p>
                  </div>
                  <div className="text-right">
                    <p className={`text-sm font-semibold ${isIncoming(tx.type) ? 'text-green-600' : 'text-red-500'}`}>{fmtAmt(tx)}</p>
                    <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold text-white bg-gray-900 mt-0.5">{tx.status}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ── SPENDING TAB ── */}
      {activeTab === 'spending' && (
        <div>
          <div className="page-header">
            <h1 className="text-2xl font-bold">Spending Insights</h1>
            <p className="text-white/80 text-sm mt-0.5">Track where your money goes</p>
          </div>
          <div className="px-5 mt-5 space-y-4">
            <div className="surface flex p-1 gap-1">
              {(['Overview', 'Categories', 'Merchants'] as const).map((t) => (
                <button key={t} className={`flex-1 py-2 rounded-xl text-sm font-medium transition-all ${t === 'Overview' ? 'bg-gray-900 text-white' : 'text-gray-500'}`}>{t}</button>
              ))}
            </div>
            <div className="surface p-5">
              <p className="font-semibold text-gray-900 mb-4">This Month</p>
              <p className="text-xs text-gray-400 text-center">Total Spent</p>
              <p className="text-3xl font-bold text-gray-900 text-center mt-1">£1,276.80</p>
              <p className="text-center text-sm text-green-600 flex items-center justify-center gap-1 mt-1.5">
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M2 9l4-4 3 3 3-5" stroke="#22C55E" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
                12% less than last month
              </p>
            </div>
            <div className="surface p-4">
              <h2 className="font-semibold text-gray-900 mb-4">Top Categories</h2>
              {[
                { label: 'Food & Drink', amount: '£234.50', pct: 35, icon: <path d="M6 3v4a3 3 0 006 0V3M9 10v5" stroke="#F5A623" strokeWidth="1.5" strokeLinecap="round"/> },
                { label: 'Shopping',    amount: '£456.80', pct: 65, icon: <><path d="M3 6h12l-1.5 7H4.5L3 6z" stroke="#F5A623" strokeWidth="1.5"/><path d="M6 6V5a3 3 0 016 0v1" stroke="#F5A623" strokeWidth="1.5"/></> },
                { label: 'Transport',   amount: '£89.20',  pct: 20, icon: <><rect x="3" y="7" width="12" height="7" rx="2" stroke="#F5A623" strokeWidth="1.5"/><path d="M6 7V5a3 3 0 016 0v2" stroke="#F5A623" strokeWidth="1.5"/><circle cx="6" cy="14" r="1.5" fill="#F5A623"/><circle cx="12" cy="14" r="1.5" fill="#F5A623"/></> },
              ].map((cat) => (
                <div key={cat.label} className="mb-4">
                  <div className="flex items-center justify-between mb-1.5">
                    <div className="flex items-center gap-2">
                      <svg width="18" height="18" viewBox="0 0 18 18" fill="none">{cat.icon}</svg>
                      <span className="text-sm font-medium text-gray-700">{cat.label}</span>
                    </div>
                    <span className="text-sm font-semibold text-gray-900">{cat.amount}</span>
                  </div>
                  <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                    <div className="h-full bg-brand-500 rounded-full" style={{ width: `${cat.pct}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ── CARDS TAB ── */}
      {activeTab === 'cards' && (
        <div>
          <div className="page-header">
            <h1 className="text-2xl font-bold">My Cards</h1>
            <p className="text-white/80 text-sm mt-0.5">Manage your virtual debit cards</p>
          </div>
          <div className="px-5 mt-5 space-y-4">
            <div className="rounded-2xl p-5" style={{ background: 'linear-gradient(135deg, #4472F0, #5B86F8)', minHeight: 160 }}>
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-2">
                  <svg width="22" height="18" viewBox="0 0 22 18" fill="none"><rect x="1" y="2" width="20" height="14" rx="2" stroke="white" strokeWidth="1.5"/><path d="M1 7h20" stroke="white" strokeWidth="1.5"/></svg>
                  <span className="text-white font-semibold text-sm">Virtual Card</span>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-white/20 text-white text-xs font-medium">active</span>
              </div>
              <p className="text-white/60 text-xs mb-1">Card Number</p>
              <p className="text-white font-mono tracking-widest text-sm mb-4">•••• •••• •••• ••••</p>
              <div className="flex items-end justify-between">
                <div>
                  <p className="text-white/60 text-xs">Balance</p>
                  <p className="text-white text-xl font-bold">£{gbpBal}</p>
                </div>
                <div className="flex gap-4 text-white/70">
                  <button><svg width="20" height="20" viewBox="0 0 20 20" fill="none"><path d="M2 10s3-6 8-6 8 6 8 6-3 6-8 6-8-6-8-6z" stroke="currentColor" strokeWidth="1.5"/><circle cx="10" cy="10" r="2.5" stroke="currentColor" strokeWidth="1.5"/></svg></button>
                  <button><svg width="20" height="20" viewBox="0 0 20 20" fill="none"><rect x="6" y="3" width="8" height="12" rx="1.5" stroke="currentColor" strokeWidth="1.5"/><path d="M8 6h4M8 9h4M8 12h2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg></button>
                </div>
              </div>
            </div>
            <div className="rounded-2xl p-5" style={{ background: 'linear-gradient(135deg, #F5A623, #E8950C)', minHeight: 160 }}>
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-2">
                  <svg width="22" height="18" viewBox="0 0 22 18" fill="none"><rect x="1" y="2" width="20" height="14" rx="2" stroke="white" strokeWidth="1.5"/><path d="M1 7h20" stroke="white" strokeWidth="1.5"/></svg>
                  <span className="text-white font-semibold text-sm">Virtual Card</span>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-white/20 text-white text-xs font-medium">active</span>
              </div>
              <p className="text-white/60 text-xs mb-1">Card Number</p>
              <p className="text-white font-mono tracking-widest text-sm mb-4">•••• •••• •••• ••••</p>
              <div className="flex items-end justify-between">
                <div>
                  <p className="text-white/60 text-xs">Balance</p>
                  <p className="text-white text-xl font-bold">€{eurBal}</p>
                </div>
                <div className="flex gap-4 text-white/70">
                  <button><svg width="20" height="20" viewBox="0 0 20 20" fill="none"><path d="M2 10s3-6 8-6 8 6 8 6-3 6-8 6-8-6-8-6z" stroke="currentColor" strokeWidth="1.5"/><circle cx="10" cy="10" r="2.5" stroke="currentColor" strokeWidth="1.5"/></svg></button>
                  <button><svg width="20" height="20" viewBox="0 0 20 20" fill="none"><rect x="6" y="3" width="8" height="12" rx="1.5" stroke="currentColor" strokeWidth="1.5"/><path d="M8 6h4M8 9h4M8 12h2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg></button>
                </div>
              </div>
            </div>
            <div className="surface p-4 flex items-center justify-center border-2 border-dashed border-gray-200 cursor-pointer min-h-[80px]">
              <div className="flex flex-col items-center gap-1.5">
                <div className="w-9 h-9 rounded-full bg-brand-100 flex items-center justify-center">
                  <svg width="18" height="18" viewBox="0 0 18 18" fill="none"><path d="M9 3v12M3 9h12" stroke="#F5A623" strokeWidth="2" strokeLinecap="round"/></svg>
                </div>
                <span className="text-sm text-gray-500 font-medium">Add new card</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── BOTTOM NAV ── */}
      <nav className="bottom-nav">
        {[
          { key: 'home',     label: 'Home',
            icon: <svg width="22" height="22" viewBox="0 0 22 22" fill="none"><path d="M3 9.5L11 3l8 6.5V19a1 1 0 01-1 1H14v-5H8v5H4a1 1 0 01-1-1V9.5z" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/></svg> },
          { key: 'payments', label: 'Payments',
            icon: <svg width="22" height="22" viewBox="0 0 22 22" fill="none"><path d="M4 15l7-12 7 12" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/><path d="M6.5 11h9" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/></svg> },
          { key: 'spending', label: 'Spending',
            icon: <svg width="22" height="22" viewBox="0 0 22 22" fill="none"><path d="M3 17l5-6 4 3 4-7 4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/></svg> },
          { key: 'cards',    label: 'Cards',
            icon: <svg width="22" height="22" viewBox="0 0 22 22" fill="none"><rect x="2" y="5" width="18" height="14" rx="2" stroke="currentColor" strokeWidth="1.6"/><path d="M2 9h18" stroke="currentColor" strokeWidth="1.6"/></svg> },
        ].map(({ key, label, icon }) => (
          <button key={key}
            className={`nav-item ${activeTab === key ? 'active' : ''}`}
            onClick={() => setTab(key as typeof activeTab)}>
            {icon}
            <span>{label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}

function ActionTile({ icon, label, onClick, highlight = false }: {
  icon: React.ReactNode; label: string; onClick?: () => void; highlight?: boolean;
}) {
  return (
    <button className={`action-tile ${highlight ? 'active' : ''}`} onClick={onClick}>
      <span className="flex items-center justify-center w-10 h-10 rounded-full bg-gray-50">{icon}</span>
      <span className="text-xs font-medium text-gray-700 text-center">{label}</span>
    </button>
  );
}
