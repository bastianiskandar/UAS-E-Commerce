/** Roles and what each may do. Every server action checks these; the UI only hides what a role cannot use. */

export type Role = 'admin' | 'validator' | 'operator' | 'farmer' | 'customer';

export const ROLE_LABELS: Record<Role, string> = {
  admin: 'Admin',
  validator: 'Validator',
  operator: 'Petugas Gudang',
  farmer: 'Petani',
  customer: 'Pelanggan',
};

export const ROLE_DESCRIPTIONS: Record<Role, string> = {
  admin: 'Akses penuh: pengguna, produk, setoran, pembayaran ke petani, laporan, dan pengaturan.',
  validator: 'Memeriksa pesanan yang sudah dibayar dan memvalidasi pengiriman.',
  operator: 'Mencatat setoran petani, mengelola produk dan stok, serta mengirim pesanan.',
  farmer: 'Melihat setoran dan pendapatan dari koperasi, dan bisa berbelanja.',
  customer: 'Berbelanja dan memantau pesanan sendiri.',
};

export const STAFF_ROLES: readonly Role[] = ['admin', 'validator', 'operator'];

const PERMISSIONS = {
  'orders:view_all': ['admin', 'validator', 'operator'],
  'orders:validate': ['admin', 'validator'],
  'orders:ship': ['admin', 'operator'],
  'orders:complete': ['admin', 'validator'],
  'products:manage': ['admin', 'operator'],
  'deposits:manage': ['admin', 'operator'],
  'deposits:payout': ['admin'],
  'farmers:manage': ['admin', 'operator'],
  'users:manage': ['admin'],
  'settings:manage': ['admin'],
  'reports:view': ['admin', 'validator'],
} as const satisfies Record<string, readonly Role[]>;

export type Permission = keyof typeof PERMISSIONS;

export function can(role: Role, permission: Permission): boolean {
  return (PERMISSIONS[permission] as readonly Role[]).includes(role);
}

export function isStaff(role: Role): boolean {
  return STAFF_ROLES.includes(role);
}
