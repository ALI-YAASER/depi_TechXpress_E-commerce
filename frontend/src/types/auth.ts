export interface UserDto {
  id: string;
  fullName: string;
  email: string;
  roles: string[];
  permissions?: string[];
  phoneNumber?: string;
}

export interface AuthResponse {
  token: string;
  expiresAt: string;
  user: UserDto;
  refreshToken?: string;
  refreshTokenExpiresAt?: string;
}

export interface RoleInfoDto {
  name: string;
  permissions: string[];
}

export interface StaffMemberDto {
  id: string;
  fullName: string;
  email: string;
  phoneNumber?: string | null;
  isActive: boolean;
  roles: string[];
  createdAt: string;
  lastLoginAt?: string | null;
}

export interface CustomerSummaryDto {
  id: string;
  fullName: string;
  email: string;
  phoneNumber?: string | null;
  isActive: boolean;
  suspendedReason?: string | null;
  createdAt: string;
  lastLoginAt?: string | null;
  ordersCount: number;
  totalSpent: number;
}

export interface AuditLogDto {
  id: number;
  actorUserId?: string | null;
  actorEmail?: string | null;
  actorRole?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  beforeJson?: string | null;
  afterJson?: string | null;
  reason?: string | null;
  ipAddress?: string | null;
  createdAt: string;
}
