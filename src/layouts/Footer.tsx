import { BrandWordmark } from "@/components";

export function Footer({ showSectionLinks = true }: { showSectionLinks?: boolean }) {
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="site-footer__inner">
          <div className="site-footer__brand">
            <BrandWordmark />
            <p className="site-footer__tagline">
              Built for calmer, friendlier transit between cities.
            </p>
          </div>

          {showSectionLinks && (
            <nav className="site-footer__links" aria-label="Footer">
              <a href="#departures" className="site-footer__link">
                Departures
              </a>
              <a href="#seating" className="site-footer__link">
                Seating
              </a>
              <a href="#process" className="site-footer__link">
                Process
              </a>
            </nav>
          )}
        </div>

        <div className="site-footer__bottom">
          <span>© 2027 Window or Aisle</span>
          <span className="mono">BLR · DEL · BOM · GOI · DXB · SIN</span>
        </div>
      </div>
    </footer>
  );
}
