'use client';

import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import {
  Shield,
  LayoutDashboard,
  Users,
  Building2,
  GitBranch,
  Star,
  UserCheck,
  BarChart3,
  Link2,
  Send,
  Settings,
  LogOut,
  ChevronRight,
  Menu,
  X,
} from 'lucide-react';
import type { AdminRole, AdminModule, Permission } from '@/types/admin';
import { ROLE_PERMISSIONS } from '@/types/admin';

interface AdminInfo {
  id: string;
  email: string;
  name: string;
  role: AdminRole;
}

interface NavItem {
  label: string;
  href: string;
  icon: React.ReactNode;
  module: AdminModule;
  minPermission: Permission;
}

const NAV_ITEMS: NavItem[] = [
  {
    label: 'Dashboard',
    href: '/admin/dashboard',
    icon: <LayoutDashboard size={18} />,
    module: 'reports',
    minPermission: 'read',
  },
  {
    label: 'Users',
    href: '/admin/users',
    icon: <Users size={18} />,
    module: 'users',
    minPermission: 'read',
  },
  {
    label: 'Business Portal',
    href: '/admin/business',
    icon: <Building2 size={18} />,
    module: 'business',
    minPermission: 'read',
  },
  {
    label: 'Affiliates',
    href: '/admin/affiliates',
    icon: <GitBranch size={18} />,
    module: 'affiliate',
    minPermission: 'read',
  },
  {
    label: 'Loyalty',
    href: '/admin/loyalty',
    icon: <Star size={18} />,
    module: 'loyalty',
    minPermission: 'read',
  },
  {
    label: 'CRM',
    href: '/admin/crm',
    icon: <UserCheck size={18} />,
    module: 'crm',
    minPermission: 'read',
  },
  {
    label: 'Outreach',
    href: '/admin/outreach',
    icon: <Send size={18} />,
    module: 'crm',
    minPermission: 'read',
  },
  {
    label: 'Compliance',
    href: '/admin/compliance',
    icon: <Shield size={18} />,
    module: 'compliance',
    minPermission: 'read',
  },
  {
    label: 'Partners',
    href: '/admin/partners',
    icon: <Link2 size={18} />,
    module: 'partners',
    minPermission: 'read',
  },
  {
    label: 'Reports',
    href: '/admin/reports',
    icon: <BarChart3 size={18} />,
    module: 'reports',
    minPermission: 'read',
  },
  {
    label: 'Admin Users',
    href: '/admin/admins',
    icon: <Settings size={18} />,
    module: 'admin_users',
    minPermission: 'read',
  },
];

const ROLE_BADGE: Record<AdminRole, string> = {
  SUPER_ADMIN: 'bg-amber-500/20 text-amber-400',
  FINANCE:     'bg-emerald-500/20 text-emerald-400',
  COMPLIANCE:  'bg-blue-500/20 text-blue-400',
  OPERATIONS:  'bg-violet-500/20 text-violet-400',
  SUPPORT:     'bg-slate-500/20 text-slate-400',
};

const ROLE_LABEL: Record<AdminRole, string> = {
  SUPER_ADMIN: 'Super Admin',
  FINANCE:     'Finance',
  COMPLIANCE:  'Compliance',
  OPERATIONS:  'Operations',
  SUPPORT:     'Support',
};

function hasAccess(role: AdminRole, module: AdminModule, min: Permission): boolean {
  const perm = ROLE_PERMISSIONS[role][module];
  if (perm === 'none') return false;
  if (min === 'read') return perm === 'read' || perm === 'write';
  return perm === 'write';
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [admin, setAdmin] = useState<AdminInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    // Don't guard the login page itself
    if (pathname === '/admin/login') {
      setLoading(false);
      return;
    }
    fetch('/api/admin/auth/me')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.admin) {
          setAdmin(data.admin);
        } else {
          router.replace('/admin/login');
        }
      })
      .catch(() => router.replace('/admin/login'))
      .finally(() => setLoading(false));
  }, [router, pathname]);

  const handleLogout = async () => {
    await fetch('/api/admin/auth/logout', { method: 'POST' });
    router.replace('/admin/login');
  };

  // Login page renders without session — return children directly
  if (pathname === '/admin/login') {
    return <>{children}</>;
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!admin) return null;

  const visibleNav = NAV_ITEMS.filter((item) =>
    hasAccess(admin.role, item.module, item.minPermission),
  );

  const Sidebar = () => (
    <aside className="w-64 shrink-0 bg-slate-900 border-r border-slate-800 flex flex-col h-full">
      {/* Logo */}
      <div className="p-5 border-b border-slate-800">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-amber-500 rounded-xl flex items-center justify-center shrink-0">
            <Shield size={18} className="text-slate-900" />
          </div>
          <div>
            <p className="text-white font-bold text-sm leading-none">lifestyle.money</p>
            <p className="text-slate-400 text-xs mt-0.5">Admin Portal</p>
          </div>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-0.5">
        {visibleNav.map((item) => {
          const active = pathname === item.href || pathname.startsWith(item.href + '/');
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setSidebarOpen(false)}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors group ${
                active
                  ? 'bg-amber-500/10 text-amber-400'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
            >
              <span className={active ? 'text-amber-400' : 'text-slate-500 group-hover:text-slate-300'}>
                {item.icon}
              </span>
              {item.label}
              {active && <ChevronRight size={14} className="ml-auto text-amber-400/60" />}
            </Link>
          );
        })}
      </nav>

      {/* User */}
      <div className="p-4 border-t border-slate-800">
        <div className="flex items-center gap-3 mb-3">
          <div className="w-8 h-8 rounded-full bg-slate-700 flex items-center justify-center text-white text-xs font-bold shrink-0">
            {admin.name.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="text-white text-sm font-medium truncate">{admin.name}</p>
            <p className="text-slate-500 text-xs truncate">{admin.email}</p>
          </div>
        </div>
        <span
          className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${ROLE_BADGE[admin.role]} mb-3`}
        >
          {ROLE_LABEL[admin.role]}
        </span>
        <button
          onClick={handleLogout}
          className="flex items-center gap-2 text-slate-500 hover:text-red-400 text-xs font-medium transition-colors w-full"
        >
          <LogOut size={14} />
          Sign out
        </button>
      </div>
    </aside>
  );

  return (
    <div className="min-h-screen bg-slate-950 flex">
      {/* Desktop sidebar */}
      <div className="hidden lg:flex lg:flex-col lg:fixed lg:inset-y-0 lg:w-64">
        <Sidebar />
      </div>

      {/* Mobile sidebar overlay */}
      {sidebarOpen && (
        <div className="lg:hidden fixed inset-0 z-40 flex">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={() => setSidebarOpen(false)}
          />
          <div className="relative z-50 flex flex-col w-64">
            <Sidebar />
          </div>
        </div>
      )}

      {/* Main content */}
      <div className="flex-1 lg:pl-64 flex flex-col min-h-screen">
        {/* Mobile top bar */}
        <div className="lg:hidden flex items-center justify-between px-4 py-3 border-b border-slate-800 bg-slate-900">
          <button
            onClick={() => setSidebarOpen(true)}
            className="text-slate-400 hover:text-white transition"
          >
            <Menu size={20} />
          </button>
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 bg-amber-500 rounded-md flex items-center justify-center">
              <Shield size={13} className="text-slate-900" />
            </div>
            <span className="text-white text-sm font-semibold">Admin</span>
          </div>
          <button
            onClick={handleLogout}
            className="text-slate-400 hover:text-red-400 transition"
          >
            <LogOut size={18} />
          </button>
        </div>

        <main className="flex-1 p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
