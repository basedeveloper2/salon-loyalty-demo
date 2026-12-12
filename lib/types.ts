export interface SalonInfo {
  name: string;
  tagline: string;
}

export interface StampEntry {
  id: string;
  dateLabel: string;
  description: string;
}

export interface CardViewData {
  token: string;
  clientName: string;
  memberNumber: string;
  phone: string;
  birthDay: number | null;
  birthMonth: number | null;
  halves: number;
  inviteLink: string;
  whatsappShareUrl: string;
  referralsJoined: number;
  waOptIn: boolean;
  memberSinceLabel: string;
  history: StampEntry[];
}

export type PortalRole = "staff" | "admin";

export interface ServiceItem {
  id: string;
  department: string;
  name: string;
  price: number;
  active: boolean;
  sortOrder: number;
}

export interface StaffStats {
  cards: number;
  optedIn: number;
  referrals: number;
  optOuts: number;
  role?: PortalRole;
}

export interface StaffClientItem {
  id: string;
  name: string;
  phone: string;
  memberNumber: string;
  halves: number;
  firstCutDone: boolean;
  hasReferrer: boolean;
  freeAllowance: number;
}

export interface DepartmentMetric {
  department: string;
  visits: number;
  revenue: number;
  sharePercent: number;
}

export interface TopServiceMetric {
  serviceName: string;
  department: string;
  visits: number;
  revenue: number;
}

export interface AnalyticsData {
  totalVisits: number;
  totalRevenue: number;
  departments: DepartmentMetric[];
  topServices: TopServiceMetric[];
}

export interface ActionResult {
  ok?: string;
  error?: string;
}

export interface JoinRequest {
  name: string;
  phone: string;
  specialCode: string;
  birthDay: number;
  birthMonth: number;
  terms: boolean;
  wa: boolean;
  ref: string;
}

export interface LoginRequest {
  memberNumber: string;
}

export interface JoinResponse {
  token?: string;
  memberNumber?: string;
  error?: string;
}

export interface ProfileUpdateRequest {
  token: string;
  name?: string;
  waOptIn?: boolean;
}
