import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import type { UserRole } from "@cyvra/shared";
import { StaffReturn } from "@cyvra/staff-web";
import { portalPathFor, useAuth } from "./AuthContext.js";

/** Protects authenticated seller, buyer, or corporate routes and redirects staff to dedicated portals. */
export function RequireAuth({
  roles,
  loginPath = "/login",
  children,
}: {
  roles: UserRole[];
  loginPath?: string;
  children: ReactNode;
}) {
  const { user, ready, logout } = useAuth();
  if (!ready) return <div className="portal__main">Loading session…</div>;
  if (!user) return <Navigate to={loginPath} replace />;
  if (user.role === "ADMIN" || user.role === "ACCOUNTS") {
    return <StaffReturn portalName="CYVRA BidX Storefront" user={user} onLogout={logout} />;
  }
  if (!roles.includes(user.role)) {
    return <Navigate to={portalPathFor(user.role, user.adminKind)} replace />;
  }
  return <>{children}</>;
}

/** Redirects signed-in users away from public auth pages into their workspace. */
export function RedirectIfAuthed({ children }: { children: ReactNode }) {
  const { user, ready, logout } = useAuth();
  if (!ready) return <div className="portal__main">Loading…</div>;
  if (user) {
    if (user.role === "ADMIN" || user.role === "ACCOUNTS") {
      return <StaffReturn portalName="CYVRA BidX Storefront" user={user} onLogout={logout} />;
    }
    return <Navigate to={portalPathFor(user.role, user.adminKind)} replace />;
  }
  return <>{children}</>;
}
