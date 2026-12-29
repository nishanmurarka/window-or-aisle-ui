import { Link, useLocation } from "react-router-dom";
import { Icon, type IconName } from "@/components";

export interface AppNavItem {
  to: string;
  label: string;
  icon: IconName;
  match: (pathname: string) => boolean;
}

export const APP_NAV_ITEMS: AppNavItem[] = [
  {
    to: "/",
    label: "Home",
    icon: "home",
    match: (path) => path === "/",
  },
  {
    to: "/travel",
    label: "Explore",
    icon: "compass",
    match: (path) => path === "/travel",
  },
  {
    to: "/trips",
    label: "My Trips",
    icon: "plane",
    match: (path) => path === "/trips",
  },
  {
    to: "/chats",
    label: "Chats",
    icon: "forum",
    match: (path) => path === "/chats" || path.startsWith("/chats/"),
  },
  {
    to: "/profile",
    label: "Profile",
    icon: "user",
    match: (path) => path === "/profile",
  },
];

export function MobileBottomNav({ chatBadge }: { chatBadge?: string | null }) {
  const { pathname } = useLocation();

  return (
    <nav className="bottom-nav" aria-label="App navigation">
      <ul className="bottom-nav__list">
        {APP_NAV_ITEMS.map((item) => {
          const active = item.match(pathname);
          const badge = item.to === "/chats" ? chatBadge : null;
          return (
            <li key={item.to} style={{ display: "flex" }}>
              <Link
                to={item.to}
                className={
                  active
                    ? "bottom-nav__link bottom-nav__link--active"
                    : "bottom-nav__link"
                }
                aria-current={active ? "page" : undefined}
                aria-label={badge ? `${item.label}, ${badge} unread` : undefined}
                style={{ width: "100%" }}
              >
                <span className="nav-icon-wrap">
                  <Icon name={item.icon} size={19} />
                  {badge && (
                    <span className="nav-badge" aria-hidden="true">
                      {badge}
                    </span>
                  )}
                </span>
                <span>{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
