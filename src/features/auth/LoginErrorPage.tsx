import { Link } from "react-router-dom";
import { ButtonLink, Card, GoogleGlyph, Icon } from "@/components";

export function LoginErrorPage({ loginUrl }: { loginUrl: string }) {
  return (
    <div className="container centered-stage">
      <Card paddedLarge className="centered-card">
        <span className="centered-card__icon" aria-hidden="true">
          <Icon name="alert" size={26} />
        </span>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <h1 style={{ fontSize: "var(--text-2xl)" }}>Sign-in was interrupted</h1>
          <p style={{ fontSize: "var(--text-sm)" }}>
            Google sign-in didn&apos;t finish this time. Nothing was saved—please try
            again to continue to your boarding board.
          </p>
        </div>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 10,
            width: "100%",
          }}
        >
          <ButtonLink href={loginUrl} variant="ivory" size="lg" fullWidth>
            <GoogleGlyph />
            <span>Try Google sign-in again</span>
          </ButtonLink>
          <Link to="/" className="btn btn--ghost btn--full">
            Return home
          </Link>
        </div>
      </Card>
    </div>
  );
}
