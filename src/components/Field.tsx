import { useId, type InputHTMLAttributes } from "react";
import { Icon, type IconName } from "./Icon";

export interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  icon?: IconName;
  hint?: string;
  error?: string;
  mono?: boolean;
}

export function Field({
  label,
  icon,
  hint,
  error,
  mono,
  id,
  className,
  ...inputProps
}: FieldProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const hintId = hint ? `${fieldId}-hint` : undefined;
  const errorId = error ? `${fieldId}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;

  const inputClasses = ["field__input"];
  if (icon) inputClasses.push("field__input--with-icon");
  if (mono) inputClasses.push("field__input--mono");
  if (className) inputClasses.push(className);

  return (
    <div className="field">
      <label className="field__label" htmlFor={fieldId}>
        {label}
      </label>
      <div className="field__control">
        {icon && (
          <span className="field__icon" aria-hidden="true">
            <Icon name={icon} size={17} />
          </span>
        )}
        <input
          id={fieldId}
          aria-describedby={describedBy}
          aria-invalid={error ? true : undefined}
          className={inputClasses.join(" ")}
          {...inputProps}
        />
      </div>
      {hint && (
        <span id={hintId} className="field__hint">
          {hint}
        </span>
      )}
      {error && (
        <span id={errorId} className="field__error">
          {error}
        </span>
      )}
    </div>
  );
}
