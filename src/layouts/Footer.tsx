import { BrandWordmark } from "@/components";

export function Footer({ showSectionLinks = true }: { showSectionLinks?: boolean }) {
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="site-footer__inner">
          <div className="site-footer__brand">
            <BrandWordmark />
            <p className="site-footer__tagline">
              Built for calmer, friendlier transit between cities. Spot fellow flyers
              before boarding—never share a private PNR.
            </p>
          </div>

          {showSectionLinks && (
            <nav className="site-footer__links" aria-label="Footer">
              <a href="#routes" className="site-footer__link">
                Preview routes
              </a>
              <a href="#personas" className="site-footer__link">
                Window vs Aisle
              </a>
              <a href="#how-it-works" className="site-footer__link">
                How it works
              </a>
            </nav>
          )}
        </div>

        <div className="site-footer__bottom">
          <span>© {new Date().getFullYear()} Window or Aisle</span>
          <span className="mono">BLR · DEL · BOM · GOI · DXB · SIN</span>
        </div>
      </div>
    </footer>
  );
}
