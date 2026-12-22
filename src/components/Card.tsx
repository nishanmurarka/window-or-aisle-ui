import type { ReactNode } from "react";

interface CardProps {
  children: ReactNode;
  interactive?: boolean;
  paddedLarge?: boolean;
  className?: string;
}

export function Card({
  children,
  interactive,
  paddedLarge,
  className,
}: CardProps) {
  const classes = ["card"];
  if (interactive) classes.push("card--interactive");
  if (paddedLarge) classes.push("card--padded-lg");
  if (className) classes.push(className);
  return <article className={classes.join(" ")}>{children}</article>;
}

interface BoardingPassProps {
  body: ReactNode;
  stub: ReactNode;
  className?: string;
}

export function BoardingPass({ body, stub, className }: BoardingPassProps) {
  return (
    <article className={className ? `boarding-pass ${className}` : "boarding-pass"}>
      <div className="boarding-pass__body">{body}</div>
      <div className="boarding-pass__perf" aria-hidden="true" />
      <div className="boarding-pass__stub">{stub}</div>
    </article>
  );
}
