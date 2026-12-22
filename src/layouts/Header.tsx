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
  { href: "#routes", label: "Preview routes" },
  { href: "#personas", label: "Window vs Aisle" },
  { href: "#how-it-works", label: "How it works" },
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
        <Link to="/" aria-label="Window or Aisle home" onClick={() => setMenuOpen(false)}>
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
              {!signingOut && <Icon name="logout" size={15} />}
              <span>Sign out</span>
            </Button>
          ) : (
            <>
              <ButtonLink
                href={loginUrl}
                variant="primary"
                size="sm"
                className="desktop-only"
              >
                <Icon name="takeoff" size={15} />
                <span>Add your flight</span>
              </ButtonLink>
              <button
                type="button"
                className="icon-btn mobile-menu-toggle"
                aria-label={menuOpen ? "Close navigation menu" : "Toggle navigation menu"}
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((prev) => !prev)}
              >
                <Icon name={menuOpen ? "close" : "menu"} size={19} />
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
                  <Icon name="takeoff" size={16} />
                  <span>Add your flight</span>
                </ButtonLink>
              </div>
            </nav>
          </div>
        </div>
      )}
    </header>
  );
}
