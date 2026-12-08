import { BrowserRouter, Navigate, Outlet, Route, Routes } from "react-router-dom";
import {
  ForgotPasswordPage,
  InventoryPanel,
  PORTAL_URLS,
  ReportsPanel,
  SettlementsPanel,
  StaffHeader,
  StaffReturn,
  WalletsPanel,
} from "@cyvra/staff-web";
import { AuthProvider, useAuth } from "./auth.js";
import { LandingPage } from "./pages/LandingPage.js";
import { AccountsLoginPage, AccountsRegisterPage } from "./pages/AuthPages.js";
import { DashboardPage } from "./pages/DashboardPage.js";

function AccountsDeskGuard() {
  const { user, ready, logout } = useAuth();
  if (!ready) return <div className="staff-main">Loading accounts desk…</div>;
  if (!user) return <Navigate to="/login" replace />;
  const allowed =
    user.role === "ACCOUNTS" || (user.role === "ADMIN" && user.adminKind === "SUPER");
  if (!allowed) {
    return <StaffReturn portalName="CYVRA Accounts" user={user} onLogout={logout} />;
  }
  return <AccountsLayout />;
}

function AccountsLayout() {
  const { user, logout } = useAuth();
  const links = [
    { to: "/desk", label: "Dashboard", end: true },
    { to: "/desk/inventory", label: "Seller devices" },
    { to: "/desk/wallets", label: "Wallets & ledger" },
    { to: "/desk/settlements", label: "Settlements" },
    { to: "/desk/reports", label: "Reports" },
  ];

  return (
    <div className="staff-shell">
      <div className="staff-shell__frame">
        <StaffHeader
          brandHref="/desk"
          brandTitle="CYVRA Accounts"
          links={links}
          externalLinks={[
            { href: PORTAL_URLS.admin, label: "Admin ↗" },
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

/** Root router for the CYVRA Accounts finance portal. */
export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<AccountsLoginPage />} />
          <Route path="/register" element={<AccountsRegisterPage />} />
          <Route
            path="/forgot"
            element={
              <ForgotPasswordPage
                kicker="CYVORIQ Accounts recovery"
                title="Reset finance desk password"
                backTo="/login"
              />
            }
          />

          <Route path="/desk" element={<AccountsDeskGuard />}>
            <Route index element={<DashboardPage />} />
            <Route path="inventory" element={<InventoryPanel />} />
            <Route path="wallets" element={<WalletsPanel />} />
            <Route
              path="settlements"
              element={
                <SettlementsPanel
                  kicker="Finance Clearing Desk"
                  title="Auction settlements & Erase fees"
                  lead="Capture winning bidder escrow holds, deduct deferred CYVRA ERASE fees, and release seller payouts."
                />
              }
            />
            <Route
              path="reports"
              element={
                <ReportsPanel
                  kicker="Finance & Audit Reporting"
                  title="Accounts reports center"
                  lead="Export wallet balances, auction settlement activity, and compliance ledgers as .xls or printable PDF."
                />
              }
            />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
