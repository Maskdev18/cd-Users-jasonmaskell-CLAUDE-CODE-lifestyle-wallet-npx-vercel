'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import {
  LayoutDashboard,
  CreditCard,
  Upload,
  Settings,
  LogOut,
  Bell,
  Building2,
  ChevronDown,
  Menu,
  X,
  User,
  Send,
  Zap,
  Shield,
  Gift,
} from 'lucide-react';

interface BusinessInfo {
  businessName: string;
  email: string;
  status: string;
}

const NAV_ITEMS = [
  { href: '/business/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/business/accounts', label: 'Accounts', icon: CreditCard },
  { href: '/business/payments/new', label: 'New Payment', icon: Send },
  { href: '/business/payments', label: 'Payment History', icon: CreditCard },
  { href: '/business/payments/bulk-upload', label: 'Bulk Upload', icon: Upload },
  { href: '/business/pos', label: 'Point of Sale', icon: Zap },
  { href: '/business/compliance', label: 'Compliance', icon: Shield },
  { href: '/business/referrals', label: 'Refer & Earn', icon: Gift },
];

export default function BusinessLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [business, setBusiness] = useState<BusinessInfo | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notificationCount, setNotificationCount] = useState(0);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown on outside click
  useEffect(() => {
    function handler(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const isLoginPage = pathname === '/business/login' || pathname === '/business/register';

  useEffect(() => {
    if (isLoginPage) return;
    fetch('/api/business/auth/me')
      .then((r) => r.json())
      .then((d) => {
        if (d.business) setBusiness(d.business);
        else router.push('/business/login');
      })
      .catch(() => router.push('/business/login'));
  }, [pathname, isLoginPage, router]);

  // Poll for pending approvals count (shown as badge in wallet notifications)
  useEffect(() => {
    if (isLoginPage) return;
    const fetchNotifs = async () => {
      try {
        const r = await fetch('/api/wallet/business-notifications');
        if (r.ok) {
          const d = await r.json();
          setNotificationCount(d.unreadCount || 0);
        }
      } catch {}
    };
    fetchNotifs();
    const interval = setInterval(fetchNotifs, 30000);
    return () => clearInterval(interval);
  }, [isLoginPage]);

  const handleLogout = async () => {
    await fetch('/api/business/auth/logout', { method: 'POST' });
    router.push('/business/login');
  };

  if (isLoginPage) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-amber-900">
        {children}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Mobile sidebar overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-20 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed top-0 left-0 h-full w-64 bg-slate-900 text-white z-30 transform transition-transform duration-200 lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Logo */}
        <div className="p-6 border-b border-slate-700">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-amber-500 rounded-lg flex items-center justify-center">
              <Building2 size={16} className="text-slate-900" />
            </div>
            <div>
              <p className="font-bold text-sm">lifestyle.money</p>
              <p className="text-xs text-slate-400">Business Portal</p>
            </div>
          </div>
        </div>

        {/* Business name */}
        {business && (
          <div className="px-4 py-3 border-b border-slate-700">
            <p className="text-xs text-slate-400">Logged in as</p>
            <p className="text-sm font-medium truncate">{business.businessName}</p>
          </div>
        )}

        {/* Navigation */}
        <nav className="p-4 space-y-1">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              onClick={() => setSidebarOpen(false)}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                pathname === href || (href !== '/business/dashboard' && pathname.startsWith(href))
                  ? 'bg-amber-500 text-slate-900'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <Icon size={16} />
              {label}
            </Link>
          ))}
        </nav>

        {/* Bottom actions */}
        <div className="absolute bottom-0 left-0 right-0 p-4 border-t border-slate-700 space-y-1">
          <Link
            href="/business/settings"
            className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
          >
            <Settings size={16} />
            Settings
          </Link>
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-slate-300 hover:bg-red-900/40 hover:text-red-400 transition-colors"
          >
            <LogOut size={16} />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex-1 lg:ml-64">
        {/* Top bar */}
        <header className="sticky top-0 z-10 bg-white border-b border-slate-200 px-4 lg:px-6 py-3 flex items-center justify-between">
          <button
            className="lg:hidden p-1.5 rounded-lg hover:bg-slate-100"
            onClick={() => setSidebarOpen(!sidebarOpen)}
          >
            {sidebarOpen ? <X size={20} /> : <Menu size={20} />}
          </button>

          <div className="hidden lg:block">
            <h1 className="text-sm font-medium text-slate-600">Business Portal</h1>
          </div>

          <div className="flex items-center gap-3 ml-auto">
            {/* Notification badge */}
            <Link
              href="/dashboard"
              className="relative p-2 rounded-lg hover:bg-slate-100 transition-colors"
              title="Open Wallet App"
            >
              <Bell size={18} className="text-slate-600" />
              {notificationCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-red-500 text-white text-[9px] font-bold rounded-full flex items-center justify-center">
                  {notificationCount > 9 ? '9+' : notificationCount}
                </span>
              )}
            </Link>

            {business && (
              <div className="relative" ref={dropdownRef}>
                <button
                  onClick={() => setDropdownOpen((o) => !o)}
                  className="flex items-center gap-2 text-sm px-2 py-1.5 rounded-lg hover:bg-slate-100 transition-colors"
                >
                  <div className="w-7 h-7 bg-amber-100 rounded-full flex items-center justify-center">
                    <span className="text-amber-800 font-bold text-xs">
                      {business.businessName.charAt(0).toUpperCase()}
                    </span>
                  </div>
                  <span className="hidden sm:block text-slate-700 font-medium truncate max-w-[120px]">
                    {business.businessName}
                  </span>
                  <ChevronDown size={14} className={`text-slate-400 transition-transform ${dropdownOpen ? 'rotate-180' : ''}`} />
                </button>

                {dropdownOpen && (
                  <div className="absolute right-0 top-full mt-1.5 w-52 bg-white border border-slate-200 rounded-xl shadow-lg z-50 py-1.5 overflow-hidden">
                    <div className="px-3 py-2 border-b border-slate-100 mb-1">
                      <p className="text-xs font-semibold text-slate-900 truncate">{business.businessName}</p>
                      <p className="text-[11px] text-slate-400 truncate">{business.email}</p>
                    </div>
                    <Link
                      href="/business/profile"
                      onClick={() => setDropdownOpen(false)}
                      className="flex items-center gap-2.5 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 transition-colors"
                    >
                      <User size={14} className="text-slate-400" />
                      Account Profile
                    </Link>
                    <Link
                      href="/business/settings"
                      onClick={() => setDropdownOpen(false)}
                      className="flex items-center gap-2.5 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 transition-colors"
                    >
                      <Settings size={14} className="text-slate-400" />
                      Settings
                    </Link>
                    <div className="border-t border-slate-100 mt-1 pt-1">
                      <button
                        onClick={async () => { setDropdownOpen(false); await handleLogout(); }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-red-600 hover:bg-red-50 transition-colors"
                      >
                        <LogOut size={14} />
                        Sign Out
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </header>

        {/* Page content */}
        <main className="p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
}
