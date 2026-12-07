import { Link, NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../auth/AuthContext.js";

function PortalFrame({
  brandHref,
  brandLabel,
  links,
}: {
  brandHref: string;
  brandLabel: string;
  links: Array<{ to: string; label: string; end?: boolean }>;
}) {
  const { user, logout } = useAuth();
  return (
    <div className="portal">
      <header className="portal__top">
        <div className="portal__top-inner">
          <Link to={brandHref} className="portal__brand">
            <img src="/logo.png" alt="CYVORIQ" className="portal__logo" />
            <span className="portal__brand-text">{brandLabel}</span>
          </Link>
          <nav className="portal__nav">
            {links.map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                end={l.end}
                className={({ isActive }) => `portal__nav-link${isActive ? " is-active" : ""}`}
              >
                {l.label}
              </NavLink>
            ))}
          </nav>
          <div className="portal__user">
            <div className="portal__user-meta">
              <span>{user?.email}</span>
              <em>{user?.role}</em>
            </div>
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

/** Shared navigation shell for Individual Seller, Buyer, and Home workspaces. */
export function HomePortalLayout() {
  return (
    <PortalFrame
      brandHref="/app"
      brandLabel="CYVRA BidX · Member Desk"
      links={[
        { to: "/app", label: "Overview", end: true },
        { to: "/app/devices", label: "Devices" },
        { to: "/app/tools", label: "XCQC & Erase" },
        { to: "/app/marketplace", label: "Marketplace" },
        { to: "/app/wallet", label: "Wallet" },
        { to: "/app/profile", label: "KYC Profile" },
      ]}
    />
  );
}

/** Shared navigation shell for Corporate / Enterprise ITAD workspaces. */
export function CorporatePortalLayout() {
  return (
    <PortalFrame
      brandHref="/corporate"
      brandLabel="CYVRA BidX · Enterprise Desk"
      links={[
        { to: "/corporate", label: "Overview", end: true },
        { to: "/corporate/assets", label: "Fleet Assets" },
        { to: "/corporate/tools", label: "CYVRA Erase" },
        { to: "/corporate/auctions", label: "Auctions" },
        { to: "/corporate/wallet", label: "Wallet" },
        { to: "/corporate/organization", label: "Organization" },
      ]}
    />
  );
}
