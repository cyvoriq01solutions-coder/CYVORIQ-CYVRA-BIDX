import { useEffect, useId, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../auth/AuthContext.js";

interface NavItem {
  to: string;
  label: string;
  end?: boolean;
}

const SUPPORTS_POPOVER =
  typeof HTMLElement !== "undefined" && Object.hasOwn(HTMLElement.prototype, "popover");

function supportsAnchorArea(): boolean {
  return (
    typeof CSS !== "undefined" &&
    typeof CSS.supports === "function" &&
    CSS.supports("position-area", "block-end")
  );
}

function positionBelowTrigger(trigger: HTMLElement, panel: HTMLElement) {
  const rect = trigger.getBoundingClientRect();
  const size = panel.getBoundingClientRect();
  const gap = 8;
  let top = rect.bottom + gap;
  if (top + size.height > window.innerHeight - 8 && rect.top - size.height - gap >= 8) {
    top = rect.top - size.height - gap;
  }
  const maxLeft = Math.max(8, window.innerWidth - size.width - 8);
  const left = Math.min(Math.max(8, rect.left), maxLeft);
  panel.style.top = `${top}px`;
  panel.style.left = `${left}px`;
}

function PortalFrame({
  brandHref,
  brandLabel,
  linksBeforeErase,
  linksAfterErase,
  eraseStatusTo,
}: {
  brandHref: string;
  brandLabel: string;
  linksBeforeErase: NavItem[];
  linksAfterErase: NavItem[];
  eraseStatusTo: string;
}) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const menuId = useId();
  const eraseMenuId = useId();

  const headerRef = useRef<HTMLElement | null>(null);
  const innerRef = useRef<HTMLDivElement | null>(null);
  const menuRef = useRef<HTMLUListElement | null>(null);
  const eraseItemRef = useRef<HTMLLIElement | null>(null);
  const eraseTriggerRef = useRef<HTMLButtonElement | null>(null);
  const eraseListRef = useRef<HTMLUListElement | null>(null);

  const [isWide, setIsWide] = useState(true);
  const [menuOpenFallback, setMenuOpenFallback] = useState(false);
  const [eraseExpanded, setEraseExpanded] = useState(false);
  const hoverPreviewRef = useRef(false);
  const lastHeaderWidthRef = useRef(0);
  const isWideRef = useRef(true);

  const onEraseStatusRoute = location.pathname === eraseStatusTo;

  // Close open popovers / mobile disclosures whenever route changes.
  useEffect(() => {
    setMenuOpenFallback(false);
    setEraseExpanded(false);
    const menuEl = menuRef.current;
    const eraseEl = eraseListRef.current;
    if (SUPPORTS_POPOVER) {
      if (menuEl?.matches(":popover-open")) {
        try {
          menuEl.hidePopover();
        } catch {
          // ignore
        }
      }
      if (eraseEl?.matches(":popover-open")) {
        try {
          eraseEl.hidePopover();
        } catch {
          // ignore
        }
      }
    }
    if (!isWideRef.current && eraseEl) {
      eraseEl.hidden = true;
    }
  }, [location.pathname]);

  // Measure whether inline navigation row fits; collapse to native popover Menu otherwise.
  useEffect(() => {
    const header = headerRef.current;
    const inner = innerRef.current;
    const menu = menuRef.current;
    const eraseList = eraseListRef.current;
    if (!header || !inner || !menu || !eraseList) return;

    function syncLayout(force = false) {
      if (!header || !inner || !menu || !eraseList) return;
      const currentWidth = header.getBoundingClientRect().width;
      if (!force && !isWideRef.current && currentWidth <= lastHeaderWidthRef.current) {
        lastHeaderWidthRef.current = currentWidth;
        return;
      }
      lastHeaderWidthRef.current = currentWidth;

      const wasMenuOpen = SUPPORTS_POPOVER && menu.matches(":popover-open");
      header.classList.add("is-measuring");
      header.classList.add("is-wide");
      menu.removeAttribute("popover");
      eraseList.removeAttribute("popover");
      eraseList.hidden = true;

      const fits = inner.scrollWidth <= inner.clientWidth + 1;

      isWideRef.current = fits;
      setIsWide(fits);
      setEraseExpanded(false);
      hoverPreviewRef.current = false;

      if (fits) {
        header.classList.add("is-wide");
        menu.removeAttribute("popover");
        if (SUPPORTS_POPOVER) {
          eraseList.setAttribute("popover", "auto");
        }
        eraseList.hidden = false;
      } else {
        header.classList.remove("is-wide");
        if (SUPPORTS_POPOVER) {
          menu.setAttribute("popover", "auto");
        }
        eraseList.removeAttribute("popover");
        eraseList.hidden = true;
        if (wasMenuOpen && SUPPORTS_POPOVER) {
          try {
            menu.showPopover();
          } catch {
            // ignore
          }
        }
      }

      requestAnimationFrame(() => {
        header.classList.remove("is-measuring");
      });
    }

    syncLayout(true);

    let rafId = 0;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => syncLayout(false));
    });
    observer.observe(header);
    observer.observe(inner);
    observer.observe(menu);

    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, [user?.email, user?.role]);

  // Sync aria-expanded and anchor positioning fallback on the wide CYVRA Erase popover.
  useEffect(() => {
    const eraseList = eraseListRef.current;
    const trigger = eraseTriggerRef.current;
    if (!eraseList || !trigger) return;

    function onToggle(event: Event) {
      const toggleEvent = event as ToggleEvent;
      const opened = toggleEvent.newState === "open";
      setEraseExpanded(opened);
      if (!opened) {
        hoverPreviewRef.current = false;
      } else if (isWideRef.current && !supportsAnchorArea() && eraseList && trigger) {
        requestAnimationFrame(() => positionBelowTrigger(trigger, eraseList));
      }
    }

    eraseList.addEventListener("toggle", onToggle);
    return () => eraseList.removeEventListener("toggle", onToggle);
  }, []);

  function closeMenus() {
    setMenuOpenFallback(false);
    setEraseExpanded(false);
    hoverPreviewRef.current = false;
    if (SUPPORTS_POPOVER) {
      for (const el of [eraseListRef.current, menuRef.current]) {
        if (el?.matches(":popover-open")) {
          try {
            el.hidePopover();
          } catch {
            // ignore
          }
        }
      }
    }
    if (!isWideRef.current && eraseListRef.current) {
      eraseListRef.current.hidden = true;
    }
  }

  function handleEraseTriggerClick(e: React.MouseEvent<HTMLButtonElement>) {
    const eraseList = eraseListRef.current;
    if (!eraseList) return;

    if (isWide) {
      if (SUPPORTS_POPOVER) {
        // Clicking while hover-previewing pins it open instead of closing.
        if (hoverPreviewRef.current && eraseList.matches(":popover-open")) {
          e.preventDefault();
          hoverPreviewRef.current = false;
          return;
        }
        // Native popovertarget handles toggle automatically when supported.
        return;
      }
      e.preventDefault();
      setEraseExpanded((prev) => {
        const next = !prev;
        eraseList.hidden = !next;
        if (next && eraseTriggerRef.current) {
          requestAnimationFrame(() => positionBelowTrigger(eraseTriggerRef.current!, eraseList));
        }
        return next;
      });
      return;
    }

    // Narrow layout: inline disclosure list inside the collapsed mobile menu.
    e.preventDefault();
    const next = eraseList.hidden;
    eraseList.hidden = !next;
    setEraseExpanded(next);
  }

  function handleErasePointerEnter(e: React.PointerEvent<HTMLLIElement>) {
    if (!isWide || !SUPPORTS_POPOVER || e.pointerType === "touch") return;
    if (!window.matchMedia("(hover: hover)").matches) return;
    const eraseList = eraseListRef.current;
    const trigger = eraseTriggerRef.current;
    if (!eraseList || !trigger || eraseList.matches(":popover-open")) return;
    try {
      hoverPreviewRef.current = true;
      (eraseList as HTMLElement & { showPopover: (opts?: { source?: HTMLElement }) => void }).showPopover({
        source: trigger,
      });
    } catch {
      try {
        eraseList.showPopover();
      } catch {
        hoverPreviewRef.current = false;
      }
    }
  }

  function handleErasePointerLeave() {
    if (!isWide || !SUPPORTS_POPOVER || !hoverPreviewRef.current) return;
    const eraseList = eraseListRef.current;
    hoverPreviewRef.current = false;
    if (eraseList?.matches(":popover-open")) {
      try {
        eraseList.hidePopover();
      } catch {
        // ignore
      }
    }
  }

  function handleEraseFocusOut(e: React.FocusEvent<HTMLLIElement>) {
    if (!isWide) return;
    const nextTarget = e.relatedTarget as Node | null;
    if (nextTarget && eraseItemRef.current?.contains(nextTarget)) return;
    hoverPreviewRef.current = false;
    if (SUPPORTS_POPOVER && eraseListRef.current?.matches(":popover-open")) {
      try {
        eraseListRef.current.hidePopover();
      } catch {
        // ignore
      }
    } else if (!SUPPORTS_POPOVER && eraseListRef.current) {
      eraseListRef.current.hidden = true;
      setEraseExpanded(false);
    }
  }

  const renderNavLink = (l: NavItem) => (
    <li key={l.to}>
      <NavLink
        to={l.to}
        end={l.end}
        className={({ isActive }) => `portal__nav-link${isActive ? " is-active" : ""}`}
        onClick={closeMenus}
      >
        {l.label}
      </NavLink>
    </li>
  );

  return (
    <div className="portal">
      <header ref={headerRef} className={`portal__top${isWide ? " is-wide" : ""}`}>
        <div ref={innerRef} className="portal__top-inner">
          <Link to={brandHref} className="portal__brand">
            <img src="/logo.png" alt="CYVORIQ" className="portal__logo" />
            <span className="portal__brand-text">{brandLabel}</span>
          </Link>

          <nav className="portal__nav-region" aria-label="Primary">
            <button
              type="button"
              className="portal__menu-btn"
              aria-controls={menuId}
              aria-expanded={!isWide && menuOpenFallback}
              {...(SUPPORTS_POPOVER
                ? ({ popovertarget: menuId, popovertargetaction: "toggle" } as Record<string, string>)
                : {})}
              onClick={() => {
                if (!SUPPORTS_POPOVER) setMenuOpenFallback((v) => !v);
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
              className={`portal__nav${!isWide && menuOpenFallback ? " is-fallback-open" : ""}`}
            >
              {linksBeforeErase.map(renderNavLink)}

              <li
                ref={eraseItemRef}
                className="portal-nav-dropdown"
                onPointerEnter={handleErasePointerEnter}
                onPointerLeave={handleErasePointerLeave}
                onBlur={handleEraseFocusOut}
              >
                <button
                  ref={eraseTriggerRef}
                  type="button"
                  className={`portal__nav-link portal__nav-trigger${onEraseStatusRoute || eraseExpanded ? " is-active" : ""}`}
                  aria-expanded={eraseExpanded}
                  aria-controls={eraseMenuId}
                  {...(isWide && SUPPORTS_POPOVER
                    ? ({ popovertarget: eraseMenuId, popovertargetaction: "toggle" } as Record<
                        string,
                        string
                      >)
                    : {})}
                  onClick={handleEraseTriggerClick}
                >
                  <span>CYVRA Erase</span>
                  <svg
                    className="portal-chevron"
                    viewBox="0 0 16 16"
                    width="14"
                    height="14"
                    aria-hidden="true"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <path d="M4 6l4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
                <ul
                  ref={eraseListRef}
                  id={eraseMenuId}
                  className="portal-dropdown"
                >
                  <li>
                    <a
                      href="https://cyvra.co.in/"
                      target="_blank"
                      rel="noreferrer"
                      className="portal-dropdown__link"
                      onClick={closeMenus}
                    >
                      <strong>Windows ↗</strong>
                      <span>Laptops &amp; Desktops · cyvra.co.in</span>
                    </a>
                  </li>
                  <li>
                    <a
                      href="https://cyvoriq.co.in/"
                      target="_blank"
                      rel="noreferrer"
                      className="portal-dropdown__link"
                      onClick={closeMenus}
                    >
                      <strong>Android ↗</strong>
                      <span>Smartphones &amp; Tablets · cyvoriq.co.in</span>
                    </a>
                  </li>
                  <li className="portal-dropdown__sep" aria-hidden="true" />
                  <li>
                    <Link
                      to={eraseStatusTo}
                      className="portal-dropdown__link"
                      onClick={closeMenus}
                    >
                      <strong>My CYVRA Erase entitlements</strong>
                      <span>View activation tokens &amp; hub wipe status</span>
                    </Link>
                  </li>
                </ul>
              </li>

              {linksAfterErase.map(renderNavLink)}

              <li className="portal__nav-mobile-account">
                <div className="portal__nav-mobile-meta">
                  <strong>{user?.email}</strong>
                  <span>{user?.role}</span>
                </div>
                <button
                  type="button"
                  className="portal__btn portal__btn--ghost"
                  onClick={() => {
                    closeMenus();
                    void logout();
                  }}
                >
                  Sign out
                </button>
              </li>
            </ul>
          </nav>

          <div className="portal__user">
            <div className="portal__user-meta">
              <span>{user?.email}</span>
              <em>{user?.role}</em>
            </div>
            <button
              type="button"
              className="portal__btn portal__btn--ghost"
              onClick={() => void logout()}
            >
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
      linksBeforeErase={[
        { to: "/app", label: "Overview", end: true },
        { to: "/app/devices", label: "My devices" },
      ]}
      linksAfterErase={[
        { to: "/app/marketplace", label: "Marketplace" },
        { to: "/app/wallet", label: "Wallet" },
        { to: "/app/profile", label: "KYC Profile" },
      ]}
      eraseStatusTo="/app/tools"
    />
  );
}

/** Shared navigation shell for Corporate / Enterprise ITAD workspaces. */
export function CorporatePortalLayout() {
  return (
    <PortalFrame
      brandHref="/corporate"
      brandLabel="CYVRA BidX · Enterprise Desk"
      linksBeforeErase={[
        { to: "/corporate", label: "Overview", end: true },
        { to: "/corporate/assets", label: "Our devices" },
      ]}
      linksAfterErase={[
        { to: "/corporate/auctions", label: "Auctions" },
        { to: "/corporate/wallet", label: "Wallet" },
        { to: "/corporate/organization", label: "Organization" },
      ]}
      eraseStatusTo="/corporate/tools"
    />
  );
}
