// ─── Admin Roles ──────────────────────────────────────────────────────────────

export type AdminRole =
  | 'SUPER_ADMIN'   // Full access — IT/founders
  | 'FINANCE'       // CRM, affiliate commissions, loyalty, transactions
  | 'COMPLIANCE'    // KYC/AML, regulated partners, audit log
  | 'OPERATIONS'    // Business portal, bulk payment approvals, user management
  | 'SUPPORT';      // Read-only: user accounts, transaction lookups

// ─── Module Permission Keys ───────────────────────────────────────────────────

export type AdminModule =
  | 'users'         // Wallet user management
  | 'business'      // Business portal oversight
  | 'affiliate'     // Affiliate programme management
  | 'loyalty'       // Loyalty points system
  | 'crm'           // CRM (HubSpot) integration
  | 'compliance'    // KYC/AML, regulatory flags
  | 'partners'      // Regulated partner API connections
  | 'reports'       // Analytics & reporting
  | 'admin_users';  // Admin user management (SUPER_ADMIN only)

export type Permission = 'read' | 'write' | 'none';

export type RolePermissions = Record<AdminModule, Permission>;

// ─── Permission Matrix ────────────────────────────────────────────────────────

export const ROLE_PERMISSIONS: Record<AdminRole, RolePermissions> = {
  SUPER_ADMIN: {
    users:       'write',
    business:    'write',
    affiliate:   'write',
    loyalty:     'write',
    crm:         'write',
    compliance:  'write',
    partners:    'write',
    reports:     'write',
    admin_users: 'write',
  },
  FINANCE: {
    users:       'read',
    business:    'read',
    affiliate:   'write',
    loyalty:     'write',
    crm:         'write',
    compliance:  'read',
    partners:    'read',
    reports:     'write',
    admin_users: 'none',
  },
  COMPLIANCE: {
    users:       'read',
    business:    'read',
    affiliate:   'read',
    loyalty:     'read',
    crm:         'read',
    compliance:  'write',
    partners:    'write',
    reports:     'read',
    admin_users: 'none',
  },
  OPERATIONS: {
    users:       'write',
    business:    'write',
    affiliate:   'read',
    loyalty:     'read',
    crm:         'read',
    compliance:  'read',
    partners:    'read',
    reports:     'read',
    admin_users: 'none',
  },
  SUPPORT: {
    users:       'read',
    business:    'read',
    affiliate:   'read',
    loyalty:     'read',
    crm:         'read',
    compliance:  'none',
    partners:    'none',
    reports:     'read',
    admin_users: 'none',
  },
};

// ─── Admin User ───────────────────────────────────────────────────────────────

export interface AdminUser {
  id: string;           // admin-<nanoid>
  email: string;        // lowercase
  passwordHash: string; // bcrypt
  name: string;
  role: AdminRole;
  active: boolean;
  createdAt: string;    // ISO
  lastLoginAt?: string; // ISO
  createdBy?: string;   // admin id who created this user
}

// ─── Admin Session (JWT payload) ─────────────────────────────────────────────

export interface AdminSession {
  adminId: string;
  email: string;
  name: string;
  role: AdminRole;
}

// ─── Audit Log Entry ──────────────────────────────────────────────────────────

export interface AdminAuditEntry {
  id: string;
  adminId: string;
  adminEmail: string;
  action: string;       // e.g. "LOGIN", "VIEW_USERS", "DEACTIVATE_USER"
  detail?: string;
  ip?: string;
  ts: string;           // ISO
}
