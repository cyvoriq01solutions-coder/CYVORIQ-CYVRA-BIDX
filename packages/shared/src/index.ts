// Shared types consumed by both apps/api and apps/web.
// Domain-specific types (User, Device, Auction, etc.) get added here
// module by module, starting with Identity & Auth.

export interface ApiSuccess<T> {
  success: true;
  data: T;
}

export interface ApiError {
  success: false;
  error: {
    code: string;
    message: string;
  };
}

export type ApiResponse<T> = ApiSuccess<T> | ApiError;

export interface HealthStatus {
  status: "ok" | "error";
  service: string;
  timestamp: string;
}

// ---- Identity & Auth (module 1) ----

export type UserRole = "BUYER" | "SELLER" | "CORPORATE" | "ADMIN";
export type UserStatus = "PENDING" | "ACTIVE" | "SUSPENDED" | "ARCHIVED";

export interface PublicUser {
  id: string;
  email: string;
  phone: string | null;
  role: UserRole;
  status: UserStatus;
}

export interface AuthResult {
  user: PublicUser;
  accessToken: string;
  refreshToken: string;
}

// ---- Seller (module 2) ----

export type KycStatus = "NOT_SUBMITTED" | "PENDING" | "APPROVED" | "REJECTED";

export interface SellerProfile {
  id: string;
  userId: string;
  displayName: string;
  businessName: string | null;
  addressLine: string | null;
  city: string | null;
  state: string | null;
  postalCode: string | null;
  country: string | null;
  kycStatus: KycStatus;
}

// ---- Buyer (module 3) ----

export interface BuyerProfile {
  id: string;
  userId: string;
  displayName: string;
  businessName: string | null;
  gstNumber: string | null;
  addressLine: string | null;
  city: string | null;
  state: string | null;
  postalCode: string | null;
  country: string | null;
}

// ---- Corporate (module 4) ----

export type ComplianceStatus = "NOT_SUBMITTED" | "PENDING" | "APPROVED" | "REJECTED";

export interface OrganizationProfile {
  id: string;
  userId: string;
  legalName: string;
  gstNumber: string | null;
  panNumber: string | null;
  addressLine: string | null;
  city: string | null;
  state: string | null;
  postalCode: string | null;
  country: string | null;
  complianceStatus: ComplianceStatus;
}

// ---- Device (module 5, no AI yet) ----

export type DeviceCategory =
  | "LAPTOP"
  | "DESKTOP"
  | "MOBILE"
  | "TABLET"
  | "SERVER"
  | "NETWORKING"
  | "PERIPHERAL";

export type DeviceStatus = "DRAFT" | "ACTIVE" | "ARCHIVED";

export interface DeviceImage {
  id: string;
  deviceId: string;
  url: string;
  label: string | null;
}

export interface Device {
  id: string;
  ownerId: string;
  category: DeviceCategory;
  manufacturer: string;
  model: string;
  serialNumber: string | null;
  conditionNotes: string | null;
  status: DeviceStatus;
  images?: DeviceImage[];
}

// ---- Auction (module 6) ----

export type AuctionStatus = "DRAFT" | "PUBLISHED" | "CLOSED";

export interface Auction {
  id: string;
  deviceId: string;
  sellerId: string;
  reservePrice: string;
  bidIncrement: string;
  startTime: string;
  endTime: string;
  status: AuctionStatus;
  currentHighestBid: string | null;
  currentHighestBidderId: string | null;
  winningBidId: string | null;
}

export interface Bid {
  id: string;
  auctionId: string;
  bidderId: string;
  amount: string;
  createdAt: string;
}
