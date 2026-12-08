import { useEffect, useId, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";

export interface PublicNavLink {
  label: string;
  to?: string;
  href?: string;
  cta?: boolean;
}

const SUPPORTS_POPOVER =
  typeof HTMLElement !== "undefined" && Object.hasOwn(HTMLElement.prototype, "popover");

/** Auto-fitting responsive public header for Landing, Display Bid, and Entry Door pages. */
export function PublicNav({
  links,
  surface = "solid",
}: {
  links: PublicNavLink[];
  surface?: "transparent" | "solid";
}) {
  const location = useLocation();
  const menuId = useId();
  const navBarRef = useRef<HTMLElement | null>(null);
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
    const bar = navBarRef.current;
    const menu = menuRef.current;
    if (!bar || !menu) return;

    function sync(force = false) {
      if (!bar || !menu) return;
      const w = bar.getBoundingClientRect().width;
      if (!force && !isWideRef.current && w <= lastWidthRef.current) {
        lastWidthRef.current = w;
        return;
      }
      lastWidthRef.current = w;

      const wasOpen = SUPPORTS_POPOVER && menu.matches(":popover-open");
      bar.classList.add("is-measuring", "is-wide");
      menu.removeAttribute("popover");

      const fits = bar.scrollWidth <= bar.clientWidth + 1;
      isWideRef.current = fits;
      setIsWide(fits);

      if (fits) {
        bar.classList.add("is-wide");
        menu.removeAttribute("popover");
      } else {
        bar.classList.remove("is-wide");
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

      requestAnimationFrame(() => bar.classList.remove("is-measuring"));
    }

    sync(true);
    let rafId = 0;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => sync(false));
    });
    observer.observe(bar);
    observer.observe(menu);
    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, []);

  return (
    <header
      ref={navBarRef}
      className={`landing__nav${surface === "solid" ? " landing__nav--solid" : ""}${isWide ? " is-wide" : ""}`}
    >
      <Link to="/" className="landing__nav-brand" style={{ textDecoration: "none" }}>
        <img src="/logo.png" alt="CYVORIQ" className="landing__nav-logo" />
        <span>CYVRA BidX</span>
      </Link>

      <nav className="landing__nav-region" aria-label="Primary">
        <button
          type="button"
          className="landing__menu-btn"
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
          className={`landing__nav-links${!isWide && fallbackOpen ? " is-fallback-open" : ""}`}
        >
          {links.map((item) => (
            <li key={item.label}>
              {item.to ? (
                <Link
                  to={item.to}
                  className={item.cta ? "landing__nav-cta" : undefined}
                  aria-current={location.pathname === item.to ? "page" : undefined}
                  onClick={closeMenu}
                >
                  {item.label}
                </Link>
              ) : (
                <a
                  href={item.href}
                  className={item.cta ? "landing__nav-cta" : undefined}
                  onClick={closeMenu}
                >
                  {item.label}
                </a>
              )}
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}
