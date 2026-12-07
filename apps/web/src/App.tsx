import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { ForgotPasswordPage } from "@cyvra/staff-web";
import { AuthProvider } from "./auth/AuthContext.js";
import { RedirectIfAuthed, RequireAuth } from "./auth/RequireAuth.js";
import { CorporatePortalLayout, HomePortalLayout } from "./layouts/PortalLayout.js";
import { LandingPage } from "./pages/LandingPage.js";
import { LoginPage } from "./pages/LoginPage.js";
import { RegisterPage } from "./pages/RegisterPage.js";
import { ConsolePage } from "./pages/ConsolePage.js";
import { DisplayBidCatalogPage, DisplayBidLotPage } from "./pages/DisplayBidPage.js";
import { BidDoorPage, PrivacyPage, SellDoorPage, TermsPage } from "./pages/DoorPages.js";
import { MyWalletPage } from "./pages/WalletPage.js";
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
  CorporateAssetsPage,
  CorporateAuctionsPage,
  CorporateDashboard,
  CorporateDeviceDetailPage,
  CorporateOrgPage,
} from "./pages/corporate/CorporatePages.js";

/** Shared public-door forgot-password wrapper matching storefront auth styling. */
function WebForgotPage({ backTo, title }: { backTo: string; title: string }) {
  return (
    <ForgotPasswordPage
      kicker="CYVRA BidX recovery"
      title={title}
      backTo={backTo}
      shellClass="auth-shell"
      cardClass="auth-card"
      buttonClass="portal__btn portal__btn--primary"
      errorClass="auth-form__error"
      infoClass="portal-alert portal-alert--info"
    />
  );
}

/** Root public storefront router without staff admin or accounts doors. */
export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/display-bid" element={<DisplayBidCatalogPage />} />
          <Route path="/display-bid/:lotId" element={<DisplayBidLotPage />} />
          <Route path="/sell" element={<SellDoorPage />} />
          <Route path="/bid" element={<BidDoorPage />} />
          <Route path="/terms" element={<TermsPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />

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
          <Route path="/forgot" element={<WebForgotPage backTo="/login" title="Reset your password" />} />

          <Route
            path="/sell/individual/login"
            element={
              <RedirectIfAuthed>
                <LoginPage
                  kicker="Individual Seller Door"
                  title="Seller sign in"
                  registerTo="/sell/individual/register"
                  forgotTo="/sell/individual/forgot"
                />
              </RedirectIfAuthed>
            }
          />
          <Route
            path="/sell/individual/register"
            element={
              <RedirectIfAuthed>
                <RegisterPage
                  defaultType="INDIVIDUAL"
                  lockType
                  kicker="Individual Seller Registration"
                  title="Start selling verified devices"
                  loginTo="/sell/individual/login"
                />
              </RedirectIfAuthed>
            }
          />
          <Route
            path="/sell/individual/forgot"
            element={<WebForgotPage backTo="/sell/individual/login" title="Reset seller password" />}
          />

          <Route
            path="/sell/corporate/login"
            element={
              <RedirectIfAuthed>
                <LoginPage
                  kicker="Enterprise ITAD Door"
                  title="Corporate seller sign in"
                  registerTo="/sell/corporate/register"
                  forgotTo="/sell/corporate/forgot"
                />
              </RedirectIfAuthed>
            }
          />
          <Route
            path="/sell/corporate/register"
            element={
              <RedirectIfAuthed>
                <RegisterPage
                  defaultType="CORPORATE"
                  lockType
                  kicker="Enterprise Registration"
                  title="Onboard corporate fleet"
                  loginTo="/sell/corporate/login"
                />
              </RedirectIfAuthed>
            }
          />
          <Route
            path="/sell/corporate/forgot"
            element={<WebForgotPage backTo="/sell/corporate/login" title="Reset corporate password" />}
          />

          <Route
            path="/bid/login"
            element={
              <RedirectIfAuthed>
                <LoginPage
                  kicker="Verified Bidder Door"
                  title="Bidder sign in"
                  registerTo="/bid/register"
                  forgotTo="/bid/forgot"
                />
              </RedirectIfAuthed>
            }
          />
          <Route
            path="/bid/register"
            element={
              <RedirectIfAuthed>
                <RegisterPage
                  defaultType="BUYER"
                  lockType
                  kicker="Bidder Registration"
                  title="Register as verified buyer"
                  loginTo="/bid/login"
                />
              </RedirectIfAuthed>
            }
          />
          <Route
            path="/bid/forgot"
            element={<WebForgotPage backTo="/bid/login" title="Reset bidder password" />}
          />

          <Route
            path="/verify-email"
            element={
              <RequireAuth roles={["INDIVIDUAL", "BUYER", "SELLER", "CORPORATE"]}>
                <HomeOtpPage shell />
              </RequireAuth>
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
            <Route path="wallet" element={<MyWalletPage />} />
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
            <Route path="assets/:deviceId" element={<CorporateDeviceDetailPage />} />
            <Route path="tools" element={<HomeToolsPage />} />
            <Route path="auctions" element={<CorporateAuctionsPage />} />
            <Route path="wallet" element={<MyWalletPage />} />
            <Route path="organization" element={<CorporateOrgPage />} />
          </Route>

          <Route path="/console" element={<ConsolePage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
