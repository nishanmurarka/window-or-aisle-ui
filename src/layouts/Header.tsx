import { useState } from "react";
import { Link } from "react-router-dom";
import { BrandWordmark, Button, ButtonLink, Icon } from "@/components";

interface HeaderProps {
  isAuthenticated: boolean;
  loginUrl: string;
  onSignOut: () => void;
  signingOut: boolean;
}

const LANDING_LINKS = [
  { href: "#departures", label: "Departures" },
  { href: "#seating", label: "Seating" },
  { href: "#process", label: "Process" },
];

export function Header({
  isAuthenticated,
  loginUrl,
  onSignOut,
  signingOut,
}: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);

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

        {!isAuthenticated && (
          <nav className="site-nav" aria-label="Primary">
            {LANDING_LINKS.map((item) => (
              <a key={item.href} href={item.href} className="site-nav__link">
                {item.label}
              </a>
            ))}
          </nav>
        )}

        <div className="site-header__actions">
          {isAuthenticated ? (
            <Button
              variant="secondary"
              size="sm"
              loading={signingOut}
              onClick={onSignOut}
            >
              {!signingOut && <Icon name="logout" size={14} />}
              <span>Sign out</span>
            </Button>
          ) : (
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
          )}
        </div>
      </div>

      {!isAuthenticated && menuOpen && (
        <div className="mobile-drawer">
          <div className="container">
            <nav className="mobile-drawer__nav" aria-label="Mobile">
              {LANDING_LINKS.map((item) => (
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
