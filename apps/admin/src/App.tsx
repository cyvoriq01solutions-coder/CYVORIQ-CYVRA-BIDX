import { useMemo } from "react";
import { BrowserRouter, Navigate, Outlet, Route, Routes } from "react-router-dom";
import {
  ForgotPasswordPage,
  PORTAL_URLS,
  ReportsPanel,
  StaffHeader,
  StaffReturn,
  WalletsPanel,
} from "@cyvra/staff-web";
import { AuthProvider, useAuth } from "./auth.js";
import { LandingPage } from "./pages/LandingPage.js";
import { AdminLoginPage, AdminRegisterPage } from "./pages/AuthPages.js";
import { DashboardPage } from "./pages/DashboardPage.js";
import { SellersPage } from "./pages/SellersPage.js";
import { BuyersPage } from "./pages/BuyersPage.js";
import { KycPage } from "./pages/KycPage.js";
import { VerificationPage } from "./pages/VerificationPage.js";
import { CompliancePage } from "./pages/CompliancePage.js";
import { MarketplacePage } from "./pages/MarketplacePage.js";
import { PricingPage } from "./pages/PricingPage.js";
import { StaffPage } from "./pages/StaffPage.js";

function AdminDeskGuard() {
  const { user, ready, logout } = useAuth();
  if (!ready) return <div className="staff-main">Loading staff desk…</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== "ADMIN") {
    return <StaffReturn portalName="CYVRA Admin" user={user} onLogout={logout} />;
  }
  return <AdminLayout />;
}

function AdminLayout() {
  const { user, logout } = useAuth();
  const isSuper = user?.adminKind === "SUPER";

  const links = useMemo(() => {
    const base = [
      { to: "/desk", label: "Dashboard", end: true },
      { to: "/desk/sellers", label: "Sellers" },
      { to: "/desk/buyers", label: "Buyers" },
      { to: "/desk/kyc", label: "KYC queue" },
      { to: "/desk/verification", label: "Verification" },
      { to: "/desk/compliance", label: "Compliance" },
      { to: "/desk/marketplace", label: "Auctions" },
      { to: "/desk/pricing", label: "Pricing & Erase" },
      { to: "/desk/reports", label: "Reports" },
    ];
    if (isSuper) {
      return [
        ...base,
        { to: "/desk/staff", label: "Staff" },
        { to: "/desk/wallets", label: "Wallets" },
      ];
    }
    return base;
  }, [isSuper]);

  return (
    <div className="staff-shell">
      <div className="staff-shell__frame">
        <StaffHeader
          brandHref="/desk"
          brandTitle="CYVRA Admin"
          links={links}
          externalLinks={[
            { href: PORTAL_URLS.accounts, label: "Accounts ↗" },
            { href: PORTAL_URLS.web, label: "BidX ↗" },
          ]}
          userEmail={user?.email}
          onLogout={logout}
        />
        <main className="staff-main">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

/** Root router for the CYVRA Admin staff portal. */
export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<AdminLoginPage />} />
          <Route path="/register" element={<AdminRegisterPage />} />
          <Route
            path="/forgot"
            element={
              <ForgotPasswordPage
                kicker="CYVORIQ Admin recovery"
                title="Reset staff password"
                backTo="/login"
              />
            }
          />

          <Route path="/desk" element={<AdminDeskGuard />}>
            <Route index element={<DashboardPage />} />
            <Route path="sellers" element={<SellersPage />} />
            <Route path="buyers" element={<BuyersPage />} />
            <Route path="kyc" element={<KycPage />} />
            <Route path="verification" element={<VerificationPage />} />
            <Route path="compliance" element={<CompliancePage />} />
            <Route path="pricing" element={<PricingPage />} />
            <Route path="marketplace" element={<MarketplacePage />} />
            <Route path="reports" element={<ReportsPanel />} />
            <Route path="staff" element={<StaffPage />} />
            <Route path="wallets" element={<WalletsPanel />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
