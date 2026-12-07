import { useMemo } from "react";
import { BrowserRouter, Link, NavLink, Navigate, Outlet, Route, Routes } from "react-router-dom";
import {
  ForgotPasswordPage,
  PORTAL_URLS,
  ReportsPanel,
  StaffReturn,
  WalletsPanel,
} from "@cyvra/staff-web";
import { AuthProvider, useAuth } from "./auth.js";
import { LandingPage } from "./pages/LandingPage.js";
import { AdminLoginPage, AdminRegisterPage } from "./pages/AuthPages.js";
import { DashboardPage } from "./pages/DashboardPage.js";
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
      { to: "/desk/kyc", label: "KYC queue" },
      { to: "/desk/verification", label: "Verification" },
      { to: "/desk/compliance", label: "Compliance" },
      { to: "/desk/pricing", label: "Pricing & Erase" },
      { to: "/desk/marketplace", label: "Marketplace" },
      { to: "/desk/reports", label: "Reports" },
    ];
    if (isSuper) {
      return [
        base[0]!,
        { to: "/desk/staff", label: "Staff emails" },
        ...base.slice(1),
        { to: "/desk/wallets", label: "Wallets" },
      ];
    }
    return base;
  }, [isSuper]);

  return (
    <div className="staff-shell">
      <div className="staff-shell__frame">
        <header className="staff-top">
          <div className="staff-top__inner">
            <Link to="/desk" className="staff-brand">
              <img src="/logo.png" alt="CYVORIQ" />
              <span>
                CYVRA Admin
                <em>CYVORIQ SOLUTIONS PVT LTD</em>
              </span>
            </Link>
            <nav className="staff-nav">
              {links.map((l) => (
                <NavLink
                  key={l.to}
                  to={l.to}
                  end={l.end}
                  className={({ isActive }) => (isActive ? "is-active" : undefined)}
                >
                  {l.label}
                </NavLink>
              ))}
              <a href={PORTAL_URLS.accounts}>Accounts ↗</a>
              <a href={PORTAL_URLS.web}>BidX ↗</a>
            </nav>
            <div className="staff-user">
              <span>{user?.email}</span>
              <button
                type="button"
                className="staff-btn staff-btn--ghost"
                onClick={() => void logout()}
              >
                Sign out
              </button>
            </div>
          </div>
        </header>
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
