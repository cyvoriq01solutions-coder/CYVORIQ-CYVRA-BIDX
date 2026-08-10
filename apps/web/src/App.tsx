import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./auth/AuthContext.js";
import { RedirectIfAuthed, RequireAuth } from "./auth/RequireAuth.js";
import {
  AdminPortalLayout,
  CorporatePortalLayout,
  HomePortalLayout,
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
  AdminReportsPage,
  AdminStaffPage,
  AdminVerificationPage,
  AdminWalletsPage,
} from "./pages/admin/AdminPages.js";
import { AdminLoginPage, AdminRegisterPage } from "./pages/admin/AdminAuthPages.js";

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
            path="/admin/login"
            element={
              <RedirectIfAuthed>
                <AdminLoginPage />
              </RedirectIfAuthed>
            }
          />
          <Route
            path="/admin/register"
            element={
              <RedirectIfAuthed>
                <AdminRegisterPage />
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
              <RequireAuth roles={["ADMIN", "ACCOUNTS"]} loginPath="/admin/login">
                <AdminPortalLayout />
              </RequireAuth>
            }
          >
            <Route index element={<AdminDashboard />} />
            <Route path="staff" element={<AdminStaffPage />} />
            <Route path="kyc" element={<AdminKycPage />} />
            <Route path="verification" element={<AdminVerificationPage />} />
            <Route path="compliance" element={<AdminCompliancePage />} />
            <Route path="marketplace" element={<AdminMarketplacePage />} />
            <Route path="wallets" element={<AdminWalletsPage />} />
            <Route path="reports" element={<AdminReportsPage />} />
          </Route>

          <Route path="/accounts" element={<Navigate to="/admin" replace />} />
          <Route path="/console" element={<ConsolePage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
