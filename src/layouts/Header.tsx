import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { BrandWordmark, Button, ButtonLink, Icon } from "@/components";
import { APP_NAV_ITEMS } from "./MobileBottomNav";

interface HeaderProps {
  authPending?: boolean;
  isAuthenticated: boolean;
  hasCompletedProfile: boolean;
  chatBadge?: string | null;
  loginUrl: string;
  onSignOut: () => void;
  signingOut: boolean;
}

const LANDING_LINKS = [
  { href: "#departures", label: "Departures" },
  { href: "#process", label: "Process" },
];

const DESKTOP_PRIMARY_NAV = APP_NAV_ITEMS.filter((item) => item.to !== "/profile");

export function Header({
  authPending = false,
  isAuthenticated,
  hasCompletedProfile,
  chatBadge,
  loginUrl,
  onSignOut,
  signingOut,
}: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const showSignedOutUI = !authPending && !isAuthenticated;
  const showLandingLinks = showSignedOutUI && pathname === "/";

  useEffect(() => {
    setProfileMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!profileMenuOpen) return;

    function handleClickOutside(event: MouseEvent) {
      if (
        profileMenuRef.current &&
        !profileMenuRef.current.contains(event.target as Node)
      ) {
        setProfileMenuOpen(false);
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setProfileMenuOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [profileMenuOpen]);

  return (
    <header className="site-header">
      <div className="container site-header__inner">
        <Link
          to="/"
          aria-label="Window or Aisle home"
          onClick={() => setMenuOpen(false)}
        >
          <BrandWordmark />
        </Link>

        {showLandingLinks && (
          <nav className="site-nav" aria-label="Primary">
            {LANDING_LINKS.map((item) => (
              <a key={item.href} href={item.href} className="site-nav__link">
                {item.label}
              </a>
            ))}
          </nav>
        )}

        {hasCompletedProfile && (
          <nav className="site-nav" aria-label="Primary">
            {DESKTOP_PRIMARY_NAV.map((item) => {
              const active = item.match(pathname);
              const badge = item.to === "/chats" ? chatBadge : null;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={
                    active
                      ? "site-nav__link site-nav__link--active"
                      : "site-nav__link"
                  }
                  aria-current={active ? "page" : undefined}
                  aria-label={badge ? `${item.label}, ${badge} unread` : undefined}
                >
                  <span>{item.label}</span>
                  {badge && (
                    <span className="nav-badge nav-badge--inline" aria-hidden="true">
                      {badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        )}

        <div className="site-header__actions">
          {isAuthenticated ? (
            hasCompletedProfile ? (
              <>
                <Button
                  variant="secondary"
                  size="sm"
                  className="mobile-only"
                  loading={signingOut}
                  onClick={onSignOut}
                >
                  {!signingOut && <Icon name="logout" size={14} />}
                  <span>Sign out</span>
                </Button>

                <div className="profile-menu desktop-only" ref={profileMenuRef}>
                  <button
                    type="button"
                    className="profile-menu__trigger"
                    aria-label="Account menu"
                    aria-haspopup="menu"
                    aria-expanded={profileMenuOpen}
                    onClick={() => setProfileMenuOpen((prev) => !prev)}
                  >
                    <Icon name="user" size={17} />
                    <Icon name="chevron-down" size={14} />
                  </button>

                  {profileMenuOpen && (
                    <div className="profile-menu__dropdown" role="menu">
                      <button
                        type="button"
                        role="menuitem"
                        className="profile-menu__item"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          navigate("/profile");
                        }}
                      >
                        <Icon name="user" size={15} />
                        <span>Profile</span>
                      </button>
                      <div className="profile-menu__divider" aria-hidden="true" />
                      <button
                        type="button"
                        role="menuitem"
                        className="profile-menu__item"
                        disabled={signingOut}
                        onClick={() => {
                          setProfileMenuOpen(false);
                          onSignOut();
                        }}
                      >
                        <Icon name="logout" size={15} />
                        <span>{signingOut ? "Signing out…" : "Sign out"}</span>
                      </button>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <Button
                variant="secondary"
                size="sm"
                loading={signingOut}
                onClick={onSignOut}
              >
                {!signingOut && <Icon name="logout" size={14} />}
                <span>Sign out</span>
              </Button>
            )
          ) : showSignedOutUI ? (
            <>
              <ButtonLink
                href={loginUrl}
                variant="secondary"
                size="sm"
                className="desktop-only"
              >
                <span>Add flight</span>
              </ButtonLink>
              <button
                type="button"
                className="icon-btn mobile-menu-toggle"
                aria-label={menuOpen ? "Close navigation menu" : "Toggle navigation menu"}
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((prev) => !prev)}
              >
                <Icon name={menuOpen ? "close" : "menu"} size={18} />
              </button>
            </>
          ) : null}
        </div>
      </div>

      {showSignedOutUI && menuOpen && (
        <div className="mobile-drawer">
          <div className="container">
            <nav className="mobile-drawer__nav" aria-label="Mobile">
              {showLandingLinks &&
                LANDING_LINKS.map((item) => (
                  <a
                    key={item.href}
                    href={item.href}
                    className="mobile-drawer__link"
                    onClick={() => setMenuOpen(false)}
                  >
                    {item.label}
                  </a>
                ))}
              <div className="mobile-drawer__cta">
                <ButtonLink
                  href={loginUrl}
                  variant="primary"
                  size="lg"
                  fullWidth
                  onClick={() => setMenuOpen(false)}
                >
                  <span>Add flight</span>
                </ButtonLink>
              </div>
            </nav>
          </div>
        </div>
      )}
    </header>
  );
}
