'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { shortAddress, isValidEthAddress } from '@/lib/coinbase';
import type { CryptoQuote, CryptoAsset } from '@/lib/coinbase';
import type { WalletUser } from '@/types/wallet';

function PriceCard({ quote }: { quote: CryptoQuote }) {
  const isPositive = quote.change24h >= 0;
  const icons: Record<CryptoAsset, string> = { BTC: '₿', ETH: 'Ξ', USDC: '$', USDT: '$' };

  return (
    <div className="glass rounded-xl p-4 flex items-center gap-4">
      <div className="w-10 h-10 rounded-full bg-orange-500/20 flex items-center justify-center text-lg font-bold">
        {icons[quote.asset]}
      </div>
      <div className="flex-1">
        <p className="font-semibold text-sm">{quote.asset}</p>
        <p className={`text-xs ${isPositive ? 'text-green-400' : 'text-red-400'}`}>
          {isPositive ? '▲' : '▼'} {Math.abs(quote.change24h).toFixed(2)}% (24h)
        </p>
      </div>
      <div className="text-right">
        <p className="font-semibold">£{quote.priceGbp.toLocaleString('en-GB', { maximumFractionDigits: 2 })}</p>
        <p className="text-xs text-slate-400">€{quote.priceEur.toLocaleString('en-GB', { maximumFractionDigits: 2 })}</p>
      </div>
    </div>
  );
}

export default function CryptoPage() {
  const router = useRouter();
  const [user, setUser] = useState<WalletUser | null>(null);
  const [prices, setPrices] = useState<CryptoQuote[]>([]);
  const [ethAddress, setEthAddress] = useState('');
  const [connecting, setConnecting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [buyAsset, setBuyAsset] = useState<CryptoAsset>('ETH');
  const [buyAmount, setBuyAmount] = useState('');
  const [buyQuote, setBuyQuote] = useState<null | { cryptoAmount: number; fee: number }>(null);
  const [quotingBuy, setQuotingBuy] = useState(false);

  useEffect(() => {
    Promise.all([
      fetch('/api/wallet/me').then((r) => r.json()),
      fetch('/api/crypto/prices').then((r) => r.json()),
    ])
      .then(([userData, priceData]) => {
        setUser(userData.user);
        setPrices(priceData.prices ?? []);
        if (userData.user?.cryptoWalletAddress) {
          setEthAddress(userData.user.cryptoWalletAddress);
        }
      })
      .catch(() => router.push('/'))
      .finally(() => setLoading(false));
  }, [router]);

  const connectWallet = async () => {
    if (!isValidEthAddress(ethAddress)) {
      toast.error('Please enter a valid Ethereum address (0x...)');
      return;
    }
    setConnecting(true);
    try {
      const res = await fetch('/api/crypto/connect-wallet', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ethAddress }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      toast.success('Crypto wallet connected!');
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Connection failed');
    } finally {
      setConnecting(false);
    }
  };

  const getBuyQuote = async () => {
    const amount = parseFloat(buyAmount);
    if (isNaN(amount) || amount <= 0) { toast.error('Enter a valid amount'); return; }
    setQuotingBuy(true);
    try {
      const res = await fetch(`/api/crypto/quote?asset=${buyAsset}&amount=${amount}&currency=${user?.preferredCurrency}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setBuyQuote(data.quote);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Quote failed');
    } finally {
      setQuotingBuy(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 rounded-full border-2 border-brand-500 border-t-transparent animate-spin" />
      </div>
    );
  }

  return (
    <main className="min-h-screen pb-24">
      <div className="px-4 pt-12 pb-6 flex items-center gap-4">
        <button onClick={() => router.back()} className="glass w-9 h-9 rounded-full flex items-center justify-center">←</button>
        <h1 className="text-xl font-bold">Crypto</h1>
        <span className="text-xs text-slate-500 ml-1">Powered by Coinbase</span>
      </div>

      <div className="px-4 space-y-4">

        {/* Live prices */}
        <div>
          <h2 className="text-sm font-medium text-slate-400 mb-2">Live Prices</h2>
          <div className="space-y-2">
            {prices.length > 0
              ? prices.map((q) => <PriceCard key={q.asset} quote={q} />)
              : ['BTC', 'ETH', 'USDC'].map((a) => (
                  <div key={a} className="glass rounded-xl p-4 animate-pulse h-16" />
                ))
            }
          </div>
        </div>

        {/* Connect wallet */}
        <div className="glass rounded-2xl p-5">
          <h2 className="font-semibold mb-1">
            {user?.cryptoEnabled ? '✅ Ethereum Wallet Connected' : '🔗 Connect Ethereum Wallet'}
          </h2>
          <p className="text-xs text-slate-400 mb-4">
            {user?.cryptoEnabled
              ? 'Your external wallet is linked for NFT ticket management and crypto transactions.'
              : 'Link your Ethereum address to receive NFT tickets and access crypto features.'}
          </p>

          {user?.cryptoEnabled && user.cryptoWalletAddress ? (
            <div className="flex items-center gap-3 bg-green-900/20 border border-green-500/20 rounded-xl px-4 py-3">
              <span className="text-green-400">Ξ</span>
              <span className="font-mono text-sm text-green-300">
                {shortAddress(user.cryptoWalletAddress)}
              </span>
              <button
                onClick={() => navigator.clipboard.writeText(user.cryptoWalletAddress!)}
                className="ml-auto text-xs text-slate-500 hover:text-white"
              >
                Copy
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <input
                type="text"
                value={ethAddress}
                onChange={(e) => setEthAddress(e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2.5 text-sm font-mono text-white placeholder-slate-500 focus:border-brand-500 transition-colors"
                placeholder="0x... your Ethereum address"
              />
              <button
                onClick={connectWallet}
                disabled={connecting}
                className="w-full py-2.5 rounded-xl bg-brand-600 hover:bg-brand-500 disabled:opacity-50 font-semibold text-sm transition-all"
              >
                {connecting ? 'Connecting...' : 'Connect Wallet'}
              </button>
              <p className="text-xs text-slate-500 text-center">
                Supports MetaMask, Coinbase Wallet, and any EIP-55 address
              </p>
            </div>
          )}
        </div>

        {/* Buy crypto */}
        <div className="glass rounded-2xl p-5">
          <h2 className="font-semibold mb-3">Buy Crypto</h2>
          <div className="grid grid-cols-2 gap-3 mb-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Amount ({user?.preferredCurrency})</label>
              <input
                type="number"
                min="10"
                step="1"
                value={buyAmount}
                onChange={(e) => { setBuyAmount(e.target.value); setBuyQuote(null); }}
                className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2.5 text-sm text-white placeholder-slate-500 focus:border-brand-500 transition-colors"
                placeholder="50"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Asset</label>
              <select
                value={buyAsset}
                onChange={(e) => { setBuyAsset(e.target.value as CryptoAsset); setBuyQuote(null); }}
                className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2.5 text-sm text-white focus:border-brand-500 transition-colors"
              >
                <option value="BTC">Bitcoin (BTC)</option>
                <option value="ETH">Ethereum (ETH)</option>
                <option value="USDC">USDC</option>
              </select>
            </div>
          </div>

          {buyQuote && (
            <div className="bg-brand-900/30 border border-brand-500/20 rounded-xl p-3 mb-3 text-sm space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-400">You receive</span>
                <span className="font-semibold">{buyQuote.cryptoAmount.toFixed(8)} {buyAsset}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Fee (1.5%)</span>
                <span>£{buyQuote.fee.toFixed(2)}</span>
              </div>
            </div>
          )}

          <button
            onClick={buyQuote ? () => toast('Connect your micro wallet partner to complete purchase') : getBuyQuote}
            disabled={quotingBuy}
            className="w-full py-2.5 rounded-xl bg-orange-600 hover:bg-orange-500 disabled:opacity-50 font-semibold text-sm transition-all"
          >
            {quotingBuy ? 'Getting quote...' : buyQuote ? 'Buy Now (via Coinbase)' : 'Get Quote'}
          </button>
          <p className="text-xs text-slate-500 text-center mt-2">
            Powered by Coinbase Advanced Trade API
          </p>
        </div>

      </div>
    </main>
  );
}
