import { Link, NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../auth/AuthContext.js";
import { useAdminNavLinks } from "../pages/admin/AdminPages.js";
import "../admin.css";

export function PortalLayout({
  brand,
  basePath,
  links,
}: {
  brand: string;
  basePath: string;
  links: { to: string; label: string; end?: boolean }[];
}) {
  const { user, logout } = useAuth();

  return (
    <div className="portal">
      <header className="portal__top">
        <div className="portal__top-inner">
          <Link to={basePath} className="portal__brand">
            <img src="/logo.png" alt="CYVORIQ Solutions" className="portal__logo" />
            <span className="portal__brand-text">{brand}</span>
          </Link>
          <nav className="portal__nav">
            {links.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.end}
                className={({ isActive }) =>
                  isActive ? "portal__nav-link is-active" : "portal__nav-link"
                }
              >
                {link.label}
              </NavLink>
            ))}
          </nav>
          <div className="portal__user">
            <span className="portal__user-meta">
              {user?.email}
              <em>{user?.role}</em>
            </span>
            <button type="button" className="portal__btn portal__btn--ghost" onClick={() => void logout()}>
              Sign out
            </button>
          </div>
        </div>
      </header>
      <main className="portal__main">
        <Outlet />
      </main>
    </div>
  );
}

export function HomePortalLayout() {
  return (
    <PortalLayout
      brand="Home portal"
      basePath="/app"
      links={[
        { to: "/app", label: "Dashboard", end: true },
        { to: "/app/devices", label: "My devices" },
        { to: "/app/tools", label: "Tools" },
        { to: "/app/marketplace", label: "Marketplace" },
        { to: "/app/profile", label: "Profile" },
      ]}
    />
  );
}

export function CorporatePortalLayout() {
  return (
    <PortalLayout
      brand="Enterprise portal"
      basePath="/corporate"
      links={[
        { to: "/corporate", label: "Command center", end: true },
        { to: "/corporate/assets", label: "Assets" },
        { to: "/corporate/auctions", label: "Auctions" },
        { to: "/corporate/organization", label: "Organization" },
      ]}
    />
  );
}

export function AdminPortalLayout() {
  const { user, logout } = useAuth();
  const links = useAdminNavLinks();

  return (
    <div className="admin-shell">
      <div className="admin-shell__frame">
        <header className="admin-top">
          <div className="admin-top__inner">
            <Link to="/admin" className="admin-brand">
              <img src="/logo.png" alt="CYVORIQ" />
              <span>
                CYVRA BidX Admin
                <em>
                  {user?.adminKind ?? user?.role} · CYVORIQ SOLUTIONS PVT LTD
                </em>
              </span>
            </Link>
            <nav className="admin-nav">
              {links.map((link) => (
                <NavLink
                  key={link.to}
                  to={link.to}
                  end={link.end}
                  className={({ isActive }) => (isActive ? "is-active" : undefined)}
                >
                  {link.label}
                </NavLink>
              ))}
            </nav>
            <div className="admin-user">
              <span>{user?.email}</span>
              <button type="button" className="admin-btn admin-btn--ghost" onClick={() => void logout()}>
                Sign out
              </button>
            </div>
          </div>
        </header>
        <main className="admin-main">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
