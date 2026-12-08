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
export type AdminRangeKey = "7d" | "30d" | "90d" | "all";
export interface AdminExtremeSale {
    auctionId: string;
    deviceId: string;
    title: string;
    category: DeviceCategory;
    grade: DeviceGrade | null;
    soldPriceInr: string;
    reservePriceInr: string;
    sellerLabel: string;
    buyerLabel: string | null;
}
export interface AdminAuctionIntelligenceRow {
    auctionId: string;
    deviceId: string;
    category: DeviceCategory;
    manufacturer: string;
    model: string;
    serialNumber: string | null;
    grade: DeviceGrade | null;
    diagnosticVerified: boolean;
    eraseCertified: boolean;
    sellerId: string;
    sellerName: string;
    sellerEmail: string;
    sellerRole: UserRole;
    status: AuctionStatus;
    outcome: "LIVE" | "SOLD" | "UNSOLD" | "DRAFT";
    settlementStatus: SettlementStatus;
    reservePrice: string;
    bidIncrement: string;
    lowestBid: string | null;
    highestBid: string | null;
    soldPrice: string | null;
    spreadPct: number | null;
    bidCount: number;
    winningBuyerId: string | null;
    winningBuyerName: string | null;
    winningBuyerEmail: string | null;
    platformFeeInr: string | null;
    addonFeeInr: string | null;
    sellerPayoutInr: string | null;
    startTime: string;
    endTime: string;
    settledAt: string | null;
}
export interface AdminBidLadderItem {
    id: string;
    rank: number;
    amount: string;
    incrementFromPrev: string | null;
    bidderId: string;
    bidderName: string;
    bidderEmail: string;
    bidderRole: UserRole;
    isWinning: boolean;
    isLeading: boolean;
    createdAt: string;
}
export interface AdminCategoryMetric {
    category: DeviceCategory;
    listedCount: number;
    soldCount: number;
    gmvInr: string;
    minSoldInr: string | null;
    avgSoldInr: string | null;
    maxSoldInr: string | null;
}
export interface AdminAnalyticsData {
    me: {
        email: string;
        role: UserRole;
        adminKind: AdminKind | null;
    };
    range: AdminRangeKey;
    financialsVisible: boolean;
    sla: {
        kycPending: number;
        compliancePending: number;
        devicesAwaiting: number;
        devicesRework: number;
        hubWipesPending: number;
        settlementsPending: number;
        walletsFrozen: number;
        allowlistPending: number;
        totalApprovalsPending: number;
    };
    kpis: {
        totalGmvInr: string | null;
        soldCount: number;
        liveAuctions: number;
        closedAuctions: number;
        unsoldCount: number;
        sellThroughPct: number;
        avgRecoveryPct: number | null;
        avgSalePriceInr: string | null;
        avgBidsPerLot: number;
        totalBidsPlaced: number;
        highestBidInr: string | null;
        lowestBidInr: string | null;
        highestSold: AdminExtremeSale | null;
        lowestSold: AdminExtremeSale | null;
        platformFeeInr: string | null;
        addonRevenueInr: string | null;
        totalRevenueInr: string | null;
        sellerPayoutsInr: string | null;
        eraseAttachmentPct: number;
        sellersTotal: number;
        sellersIndividual: number;
        sellersCorporate: number;
        sellersApproved: number;
        buyersTotal: number;
        buyersFunded: number;
        buyersActiveBidders: number;
        walletAvailableTotalInr: string | null;
        walletHeldTotalInr: string | null;
        devicesTotal: number;
        devicesAuthorized: number;
    };
    categories: AdminCategoryMetric[];
    funnel: {
        registeredSellers: number;
        verifiedSellers: number;
        devicesListed: number;
        devicesAuthorized: number;
        auctionsPublished: number;
        auctionsSold: number;
    };
    eraseImpact: {
        certifiedSoldCount: number;
        certifiedAvgSoldInr: string | null;
        nonCertifiedSoldCount: number;
        nonCertifiedAvgSoldInr: string | null;
        liftPct: number | null;
        selfRunOrders: number;
        hubOrders: number;
    };
    leaderboard: AdminAuctionIntelligenceRow[];
}
export interface AdminSellerRow {
    userId: string;
    profileId: string | null;
    profileKind: "INDIVIDUAL" | "CORPORATE";
    displayName: string;
    businessName: string | null;
    email: string;
    phone: string | null;
    role: UserRole;
    accountStatus: UserStatus;
    otpVerified: boolean;
    verificationStatus: string;
    panNumber: string | null;
    gstNumber: string | null;
    aadhaarLast4: string | null;
    bankIfsc: string | null;
    city: string | null;
    state: string | null;
    devicesTotal: number;
    devicesDraftOrMedia: number;
    devicesAwaiting: number;
    devicesAuthorized: number;
    devicesLive: number;
    devicesSold: number;
    eraseOrdersCount: number;
    soldGmvInr: string;
    sellerPayoutsInr: string;
    walletBalanceInr: string;
    walletStatus: WalletStatus | null;
    createdAt: string;
}
export interface AdminSellerDetail {
    summary: AdminSellerRow;
    kycNotes: string | null;
    bankAccount: string | null;
    addressLine: string | null;
    postalCode: string | null;
    country: string | null;
    devices: Array<{
        id: string;
        category: DeviceCategory;
        manufacturer: string;
        model: string;
        serialNumber: string | null;
        conditionNotes: string | null;
        accessories: string | null;
        status: DeviceStatus;
        grade: DeviceGrade | null;
        priceRangeMin: string | null;
        priceRangeMax: string | null;
        diagnosticVerified: boolean;
        eraseCertified: boolean;
        addonSummary: string | null;
        addonToken: string | null;
        createdAt: string;
    }>;
    auctions: AdminAuctionIntelligenceRow[];
}
export interface AdminBuyerRow {
    userId: string;
    buyerProfileId: string | null;
    displayName: string;
    businessName: string | null;
    email: string;
    phone: string | null;
    role: UserRole;
    accountStatus: UserStatus;
    otpVerified: boolean;
    gstNumber: string | null;
    city: string | null;
    state: string | null;
    walletId: string | null;
    walletAvailableInr: string;
    walletHeldInr: string;
    walletBalanceInr: string;
    walletStatus: WalletStatus | null;
    totalBids: number;
    lowestBidInr: string | null;
    highestBidInr: string | null;
    lotsWon: number;
    totalSpendInr: string;
    createdAt: string;
}
export interface AdminBuyerDetail {
    summary: AdminBuyerRow;
    addressLine: string | null;
    postalCode: string | null;
    country: string | null;
    recentTransactions: Array<{
        id: string;
        type: WalletTxnType;
        amount: string;
        balanceAfter: string;
        reason: string;
        reference: string | null;
        createdAt: string;
    }>;
    bids: Array<{
        bidId: string;
        auctionId: string;
        deviceTitle: string;
        serialNumber: string | null;
        sellerName: string;
        reservePrice: string;
        amount: string;
        highestBid: string | null;
        auctionStatus: AuctionStatus;
        outcome: "WON" | "LEADING" | "OUTBID";
        createdAt: string;
    }>;
    wonAuctions: AdminAuctionIntelligenceRow[];
}
export interface StaffInventoryRow {
    deviceId: string;
    category: DeviceCategory;
    manufacturer: string;
    model: string;
    serialNumber: string | null;
    conditionNotes: string | null;
    accessories: string | null;
    status: DeviceStatus;
    grade: DeviceGrade | null;
    priceRangeMin: string | null;
    priceRangeMax: string | null;
    diagnosticVerified: boolean;
    eraseCertified: boolean;
    eraseAddonSummary: string | null;
    eraseAddonFeeInr: string | null;
    eraseAddonStatus: EraseAddonStatus | null;
    customerUserId: string;
    customerName: string;
    customerType: "INDIVIDUAL" | "CORPORATE";
    customerEmail: string;
    customerPhone: string | null;
    customerCityState: string | null;
    customerTaxId: string | null;
    customerVerification: string;
    customerWalletBalance: string;
    auctionId: string | null;
    auctionStatus: AuctionStatus | null;
    reservePrice: string | null;
    highestBid: string | null;
    settlementStatus: SettlementStatus | null;
    createdAt: string;
}
export interface BuyerDeviceFeedItem {
    deviceId: string;
    category: DeviceCategory;
    manufacturer: string;
    model: string;
    serialNumber: string | null;
    conditionNotes: string | null;
    accessories: string | null;
    status: DeviceStatus;
    grade: DeviceGrade | null;
    priceRangeMin: string | null;
    priceRangeMax: string | null;
    diagnosticVerified: boolean;
    eraseCertified: boolean;
    sellerName: string;
    sellerType: "Individual Seller" | "Corporate Fleet";
    sellerCity: string | null;
    sellerState: string | null;
    sellerVerified: boolean;
    sellerGstVerified: boolean;
    auctionId: string | null;
    auctionStatus: AuctionStatus | null;
    reservePrice: string | null;
    currentHighestBid: string | null;
    bidIncrement: string | null;
    endTime: string | null;
    createdAt: string;
}
