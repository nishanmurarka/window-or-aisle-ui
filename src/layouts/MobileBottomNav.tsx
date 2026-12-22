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
    label: "Explore",
    icon: "compass",
    match: (path) => path === "/" || path === "/travel",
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
    match: (path) => path === "/chats",
  },
  {
    to: "/profile",
    label: "Profile",
    icon: "user",
    match: (path) => path === "/profile",
  },
];

export function MobileBottomNav() {
  const { pathname } = useLocation();

  return (
    <nav className="bottom-nav" aria-label="App navigation">
      <ul className="bottom-nav__list">
        {APP_NAV_ITEMS.map((item) => {
          const active = item.match(pathname);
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
                style={{ width: "100%" }}
              >
                <Icon name={item.icon} size={19} />
                <span>{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
