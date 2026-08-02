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
