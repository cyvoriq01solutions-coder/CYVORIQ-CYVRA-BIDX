import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./auth/AuthContext.js";
import { RedirectIfAuthed, RequireAuth } from "./auth/RequireAuth.js";
import {
  AdminPortalLayout,
  CorporatePortalLayout,
  HomePortalLayout,
  PortalLayout,
} from "./layouts/PortalLayout.js";
import { ConsolePage } from "./pages/ConsolePage.js";
import { LandingPage } from "./pages/LandingPage.js";
import { LoginPage } from "./pages/LoginPage.js";
import { RegisterPage } from "./pages/RegisterPage.js";
import {
  HomeDashboard,
  HomeDeviceDetailPage,
  HomeDevicesPage,
  HomeMarketplacePage,
  HomeProfilePage,
} from "./pages/home/HomePages.js";
import { HomeOtpPage } from "./pages/home/HomeOtpPage.js";
import { HomeToolsPage } from "./pages/home/HomeToolsPage.js";
import {
  CorporateAuctionsPage,
  CorporateAssetsPage,
  CorporateDashboard,
  CorporateOrgPage,
} from "./pages/corporate/CorporatePages.js";
import {
  AdminCompliancePage,
  AdminDashboard,
  AdminKycPage,
  AdminMarketplacePage,
  AdminVerificationPage,
} from "./pages/admin/AdminPages.js";
import { AccountsDashboard } from "./pages/accounts/AccountsPages.js";

function AccountsPortalLayout() {
  return (
    <PortalLayout
      brand="CYVORIQ Accounts"
      basePath="/accounts"
      links={[{ to: "/accounts", label: "Wallets", end: true }]}
    />
  );
}

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route
            path="/login"
            element={
              <RedirectIfAuthed>
                <LoginPage />
              </RedirectIfAuthed>
            }
          />
          <Route
            path="/register"
            element={
              <RedirectIfAuthed>
                <RegisterPage />
              </RedirectIfAuthed>
            }
          />

          <Route
            path="/app"
            element={
              <RequireAuth roles={["INDIVIDUAL", "BUYER", "SELLER"]}>
                <HomePortalLayout />
              </RequireAuth>
            }
          >
            <Route index element={<HomeDashboard />} />
            <Route path="verify-otp" element={<HomeOtpPage />} />
            <Route path="tools" element={<HomeToolsPage />} />
            <Route path="devices" element={<HomeDevicesPage />} />
            <Route path="devices/:deviceId" element={<HomeDeviceDetailPage />} />
            <Route path="marketplace" element={<HomeMarketplacePage />} />
            <Route path="profile" element={<HomeProfilePage />} />
          </Route>

          <Route
            path="/corporate"
            element={
              <RequireAuth roles={["CORPORATE"]}>
                <CorporatePortalLayout />
              </RequireAuth>
            }
          >
            <Route index element={<CorporateDashboard />} />
            <Route path="assets" element={<CorporateAssetsPage />} />
            <Route path="auctions" element={<CorporateAuctionsPage />} />
            <Route path="organization" element={<CorporateOrgPage />} />
          </Route>

          <Route
            path="/admin"
            element={
              <RequireAuth roles={["ADMIN"]}>
                <AdminPortalLayout />
              </RequireAuth>
            }
          >
            <Route index element={<AdminDashboard />} />
            <Route path="kyc" element={<AdminKycPage />} />
            <Route path="verification" element={<AdminVerificationPage />} />
            <Route path="compliance" element={<AdminCompliancePage />} />
            <Route path="marketplace" element={<AdminMarketplacePage />} />
          </Route>

          <Route
            path="/accounts"
            element={
              <RequireAuth roles={["ACCOUNTS", "ADMIN"]}>
                <AccountsPortalLayout />
              </RequireAuth>
            }
          >
            <Route index element={<AccountsDashboard />} />
          </Route>

          <Route path="/console" element={<ConsolePage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
