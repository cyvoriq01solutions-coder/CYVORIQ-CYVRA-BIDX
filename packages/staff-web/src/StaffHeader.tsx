import { useEffect, useId, useRef, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";

export interface StaffNavLink {
  to: string;
  label: string;
  end?: boolean;
}

export interface StaffExternalLink {
  href: string;
  label: string;
}

const SUPPORTS_POPOVER =
  typeof HTMLElement !== "undefined" && Object.hasOwn(HTMLElement.prototype, "popover");

/** Auto-fitting responsive navigation header shared by CYVRA Admin and CYVRA Accounts desks. */
export function StaffHeader({
  brandHref,
  brandTitle,
  brandSubtitle = "CYVORIQ SOLUTIONS PVT LTD",
  links,
  externalLinks,
  userEmail,
  onLogout,
}: {
  brandHref: string;
  brandTitle: string;
  brandSubtitle?: string;
  links: StaffNavLink[];
  externalLinks: StaffExternalLink[];
  userEmail?: string | null;
  onLogout: () => void | Promise<void>;
}) {
  const location = useLocation();
  const menuId = useId();
  const headerRef = useRef<HTMLElement | null>(null);
  const innerRef = useRef<HTMLDivElement | null>(null);
  const menuRef = useRef<HTMLUListElement | null>(null);

  const [isWide, setIsWide] = useState(true);
  const [fallbackOpen, setFallbackOpen] = useState(false);
  const isWideRef = useRef(true);
  const lastWidthRef = useRef(0);

  function closeMenu() {
    setFallbackOpen(false);
    if (SUPPORTS_POPOVER && menuRef.current?.matches(":popover-open")) {
      try {
        menuRef.current.hidePopover();
      } catch {
        // ignore
      }
    }
  }

  useEffect(() => {
    closeMenu();
  }, [location.pathname]);

  useEffect(() => {
    const header = headerRef.current;
    const inner = innerRef.current;
    const menu = menuRef.current;
    if (!header || !inner || !menu) return;

    function sync(force = false) {
      if (!header || !inner || !menu) return;
      const w = header.getBoundingClientRect().width;
      if (!force && !isWideRef.current && w <= lastWidthRef.current) {
        lastWidthRef.current = w;
        return;
      }
      lastWidthRef.current = w;

      const wasOpen = SUPPORTS_POPOVER && menu.matches(":popover-open");
      header.classList.add("is-measuring", "is-wide");
      menu.removeAttribute("popover");

      const fits = inner.scrollWidth <= inner.clientWidth + 1;
      isWideRef.current = fits;
      setIsWide(fits);

      if (fits) {
        header.classList.add("is-wide");
        menu.removeAttribute("popover");
      } else {
        header.classList.remove("is-wide");
        if (SUPPORTS_POPOVER) {
          menu.setAttribute("popover", "auto");
          if (wasOpen) {
            try {
              menu.showPopover();
            } catch {
              // ignore
            }
          }
        }
      }

      requestAnimationFrame(() => header.classList.remove("is-measuring"));
    }

    sync(true);
    let rafId = 0;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => sync(false));
    });
    observer.observe(header);
    observer.observe(inner);
    observer.observe(menu);
    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, [links.length, userEmail]);

  return (
    <header ref={headerRef} className={`staff-top${isWide ? " is-wide" : ""}`}>
      <div ref={innerRef} className="staff-top__inner">
        <Link to={brandHref} className="staff-brand">
          <img src="/logo.png" alt="CYVORIQ" />
          <span>
            {brandTitle}
            <em>{brandSubtitle}</em>
          </span>
        </Link>

        <nav className="staff-nav-region" aria-label="Staff navigation">
          <button
            type="button"
            className="staff-menu-btn"
            aria-controls={menuId}
            aria-expanded={!isWide && fallbackOpen}
            {...(SUPPORTS_POPOVER
              ? ({ popovertarget: menuId, popovertargetaction: "toggle" } as Record<string, string>)
              : {})}
            onClick={() => {
              if (!SUPPORTS_POPOVER) setFallbackOpen((v) => !v);
            }}
          >
            <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M3 5h14M3 10h14M3 15h14" strokeLinecap="round" />
            </svg>
            <span>Menu</span>
          </button>

          <ul
            ref={menuRef}
            id={menuId}
            className={`staff-nav${!isWide && fallbackOpen ? " is-fallback-open" : ""}`}
          >
            {links.map((l) => (
              <li key={l.to}>
                <NavLink
                  to={l.to}
                  end={l.end}
                  className={({ isActive }) => (isActive ? "is-active" : undefined)}
                  onClick={closeMenu}
                >
                  {l.label}
                </NavLink>
              </li>
            ))}
            {externalLinks.map((ext) => (
              <li key={ext.href}>
                <a href={ext.href} onClick={closeMenu}>
                  {ext.label}
                </a>
              </li>
            ))}
            <li className="staff-nav__mobile-account">
              {userEmail && <span className="staff-nav__mobile-email">{userEmail}</span>}
              <button
                type="button"
                className="staff-btn staff-btn--ghost"
                onClick={() => {
                  closeMenu();
                  void onLogout();
                }}
              >
                Sign out
              </button>
            </li>
          </ul>
        </nav>

        <div className="staff-user">
          <span>{userEmail}</span>
          <button
            type="button"
            className="staff-btn staff-btn--ghost"
            onClick={() => void onLogout()}
          >
            Sign out
          </button>
        </div>
      </div>
    </header>
  );
}
