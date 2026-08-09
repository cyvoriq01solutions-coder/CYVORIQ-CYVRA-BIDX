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
  HomeDevicesPage,
  HomeMarketplacePage,
  HomeProfilePage,
} from "./pages/home/HomePages.js";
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
} from "./pages/admin/AdminPages.js";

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
              <RequireAuth roles={["BUYER", "SELLER"]}>
                <HomePortalLayout />
              </RequireAuth>
            }
          >
            <Route index element={<HomeDashboard />} />
            <Route path="devices" element={<HomeDevicesPage />} />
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
            <Route path="compliance" element={<AdminCompliancePage />} />
            <Route path="marketplace" element={<AdminMarketplacePage />} />
          </Route>

          {/* Dev harness — kept for manual API checks */}
          <Route path="/console" element={<ConsolePage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
