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
export type UserRole = "INDIVIDUAL" | "BUYER" | "SELLER" | "CORPORATE" | "ADMIN" | "ACCOUNTS";
export type AdminKind = "SUPER" | "TECH" | "ACCOUNTS";
export type UserStatus = "PENDING" | "ACTIVE" | "SUSPENDED" | "ARCHIVED";
export interface PublicUser {
    id: string;
    email: string;
    phone: string | null;
    role: UserRole;
    adminKind?: AdminKind | null;
    status: UserStatus;
    otpVerified?: boolean;
}
export interface CodeDeliveryResult {
    emailSent: boolean;
    otpStub?: string;
}
export interface AuthResult {
    user: PublicUser;
    accessToken: string;
    refreshToken: string;
    emailSent?: boolean;
    /** Present only in OTP stub mode for local/demo verification */
    otpStub?: string;
}
export type KycStatus = "NOT_SUBMITTED" | "PENDING" | "APPROVED" | "REJECTED";
export interface SellerProfile {
    id: string;
    userId: string;
    displayName: string;
    businessName: string | null;
    panNumber?: string | null;
    aadhaarLast4?: string | null;
    bankAccount?: string | null;
    bankIfsc?: string | null;
    addressLine: string | null;
    city: string | null;
    state: string | null;
    postalCode: string | null;
    country: string | null;
    kycStatus: KycStatus;
    kycNotes?: string | null;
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
export type DeviceCategory = "LAPTOP" | "DESKTOP" | "MOBILE" | "TABLET" | "SERVER" | "NETWORKING" | "PERIPHERAL";
export type DeviceStatus = "DRAFT" | "MEDIA_PENDING" | "AWAITING_VERIFICATION" | "REWORK" | "VERIFIED" | "AUTHORIZED" | "ACTIVE" | "ARCHIVED" | "LIVE" | "SOLD";
export type DeviceGrade = "A_PLUS" | "A" | "B" | "C" | "SCRAP";
export type EvidenceType = "AUDIT_PDF" | "IMAGE" | "VIDEO";
export interface DeviceImage {
    id: string;
    deviceId: string;
    url: string;
    label: string | null;
}
export interface DeviceEvidence {
    id: string;
    deviceId: string;
    type: EvidenceType;
    reportKind?: EvidenceReportKind;
    fileName: string;
    contentType: string;
    url: string | null;
    label: string | null;
    certificateRef?: string | null;
    hasData: boolean;
    createdAt: string;
}
export interface Device {
    id: string;
    ownerId: string;
    category: DeviceCategory;
    manufacturer: string;
    model: string;
    serialNumber: string | null;
    conditionNotes: string | null;
    accessories?: string | null;
    status: DeviceStatus;
    grade?: DeviceGrade | null;
    priceRangeMin?: string | null;
    priceRangeMax?: string | null;
    priceRangeOverridden?: boolean;
    adminNotes?: string | null;
    physicalRequired?: boolean;
    physicalCompleted?: boolean;
    diagnosticVerified?: boolean;
    eraseCertified?: boolean;
    reviewedAt?: string | null;
    owner?: {
        id: string;
        email: string;
        role: UserRole;
    };
    images?: DeviceImage[];
    evidence?: DeviceEvidence[];
    addons?: DeviceAddonOrder[];
    applicableAddonProduct?: EraseAddonProduct | null;
}
export interface GradePriceRange {
    id: string;
    category: DeviceCategory;
    grade: DeviceGrade;
    minPrice: string;
    maxPrice: string;
    currency: string;
}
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
    settlementStatus?: SettlementStatus;
    settledAt?: string | null;
    platformFeeInr?: string | null;
    addonFeeInr?: string | null;
    sellerPayoutInr?: string | null;
}
export interface Bid {
    id: string;
    auctionId: string;
    bidderId: string;
    amount: string;
    createdAt: string;
}
export type WalletStatus = "ACTIVE" | "FROZEN";
export type WalletTxnType = "CREDIT" | "DEBIT";
export interface Wallet {
    id: string;
    userId: string;
    balance: string;
    heldBalance?: string;
    availableBalance?: string;
    currency: string;
    status: WalletStatus;
}
export interface WalletTransaction {
    id: string;
    walletId: string;
    type: WalletTxnType;
    amount: string;
    balanceAfter: string;
    reason: string;
    reference: string | null;
    createdById: string | null;
    createdAt: string;
}
export interface WalletDetail extends Wallet {
    user?: {
        id: string;
        email: string;
        role: string;
    };
    transactions?: Array<{
        id: string;
        type: WalletTxnType;
        amount: string;
        balanceAfter: string;
        reason: string;
        reference: string | null;
        createdById: string | null;
        createdAt: string;
    }>;
}
export interface PublicLot {
    id: string;
    status: AuctionStatus;
    reservePrice: string;
    currentHighestBid: string | null;
    bidIncrement: string;
    startTime: string;
    endTime: string;
    device: {
        id: string;
        category: DeviceCategory;
        manufacturer: string;
        model: string;
        serialNumber: string | null;
        conditionNotes: string | null;
        accessories: string | null;
        grade: DeviceGrade | null;
        certGrade: string;
        diagnosticVerified?: boolean;
        eraseCertified?: boolean;
        priceRangeMin: string | null;
        priceRangeMax: string | null;
        images: Array<{
            id: string;
            url: string;
            label: string | null;
        }>;
        videos: Array<{
            id: string;
            url: string | null;
            label: string | null;
            fileName: string;
        }>;
        evidence: Array<{
            id: string;
            type: EvidenceType;
            reportKind?: EvidenceReportKind;
            fileName: string;
            url: string | null;
            label: string | null;
            certificateRef?: string | null;
        }>;
    };
}
export type EraseAddonProduct = "CYVRA_ERASE_LAPTOPS" | "CYVRA_ERASE_MOBILE";
export type EraseAddonMode = "SELF_RUN" | "MANAGED_HUB" | "DECLINED";
export type EraseAddonStatus = "OFFERED" | "TOKEN_ISSUED" | "HUB_SCHEDULED" | "CERTIFICATE_RECEIVED" | "WAIVED" | "DECLINED" | "SETTLED";
export type EvidenceReportKind = "GENERAL_AUDIT" | "REPORT_A" | "REPORT_D" | "REPORT_S" | "REPORT_1" | "FINAL_REPORT";
export type SettlementStatus = "PENDING" | "SETTLED" | "FAILED" | "WAIVED";
export interface AddonPricingConfig {
    id: string;
    product: EraseAddonProduct;
    mode: EraseAddonMode;
    feeInr: string;
    currency: string;
    title: string;
    description: string;
    portalUrl: string;
    active: boolean;
}
export interface DeviceAddonOrder {
    id: string;
    deviceId: string;
    sellerId: string;
    product: EraseAddonProduct;
    mode: EraseAddonMode;
    status: EraseAddonStatus;
    billingType: "DEDUCT_AT_SETTLEMENT" | "WALLET";
    feeInr: string;
    activationToken: string | null;
    certificateRef: string | null;
    reportKind: EvidenceReportKind | null;
    notes: string | null;
    portalUrl?: string;
    createdAt: string;
    updatedAt: string;
}
