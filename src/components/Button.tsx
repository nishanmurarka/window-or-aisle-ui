import type { AnchorHTMLAttributes, ButtonHTMLAttributes } from "react";

type Variant = "primary" | "ivory" | "secondary" | "ghost" | "wave-sent";
type Size = "sm" | "md" | "lg";

function buildClass(
  variant: Variant,
  size: Size,
  fullWidth?: boolean,
  className?: string,
) {
  const classes = ["btn", `btn--${variant}`];
  if (size !== "md") classes.push(`btn--${size}`);
  if (fullWidth) classes.push("btn--full");
  if (className) classes.push(className);
  return classes.join(" ");
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  fullWidth?: boolean;
  loading?: boolean;
}

export function Button({
  variant = "primary",
  size = "md",
  fullWidth,
  loading,
  className,
  children,
  disabled,
  type = "button",
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={buildClass(variant, size, fullWidth, className)}
      disabled={disabled || loading}
      {...rest}
    >
      {loading && <span className="spinner" aria-hidden="true" />}
      {children}
    </button>
  );
}

export interface ButtonLinkProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  variant?: Variant;
  size?: Size;
  fullWidth?: boolean;
}

export function ButtonLink({
  variant = "primary",
  size = "md",
  fullWidth,
  className,
  children,
  ...rest
}: ButtonLinkProps) {
  return (
    <a className={buildClass(variant, size, fullWidth, className)} {...rest}>
      {children}
    </a>
  );
}
