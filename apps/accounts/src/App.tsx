import { BrowserRouter, Link, NavLink, Navigate, Outlet, Route, Routes } from "react-router-dom";
import {
  ForgotPasswordPage,
  PORTAL_URLS,
  ReportsPanel,
  SettlementsPanel,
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
    { to: "/desk/wallets", label: "Wallets & ledger" },
    { to: "/desk/settlements", label: "Settlements" },
    { to: "/desk/reports", label: "Reports" },
  ];

  return (
    <div className="staff-shell">
      <div className="staff-shell__frame">
        <header className="staff-top">
          <div className="staff-top__inner">
            <Link to="/desk" className="staff-brand">
              <img src="/logo.png" alt="CYVORIQ" />
              <span>
                CYVRA Accounts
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
              <a href={PORTAL_URLS.admin}>Admin ↗</a>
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
