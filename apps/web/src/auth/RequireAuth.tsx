import { Navigate, useLocation } from "react-router-dom";
import type { ReactNode } from "react";
import type { UserRole } from "@cyvra/shared";
import { useAuth, portalPathFor } from "./AuthContext.js";

export function RequireAuth({
  roles,
  children,
  loginPath = "/login",
}: {
  roles?: UserRole[];
  children: ReactNode;
  loginPath?: string;
}) {
  const { user, ready } = useAuth();
  const location = useLocation();

  if (!ready) {
    return (
      <div className="portal-loading">
        <p>Loading your session…</p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to={loginPath} replace state={{ from: location.pathname }} />;
  }

  if (roles && !roles.includes(user.role)) {
    return <Navigate to={portalPathFor(user.role, user.adminKind)} replace />;
  }

  return <>{children}</>;
}

export function RedirectIfAuthed({ children }: { children: ReactNode }) {
  const { user, ready } = useAuth();
  if (!ready) {
    return (
      <div className="portal-loading">
        <p>Loading…</p>
      </div>
    );
  }
  if (user) {
    return <Navigate to={portalPathFor(user.role, user.adminKind)} replace />;
  }
  return <>{children}</>;
}
