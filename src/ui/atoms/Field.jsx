import { AlertCircle } from "lucide-react";
import { cloneElement, isValidElement, useId } from "react";

/**
 * Atom: campo de formulário com rótulo, ícone e mensagem de erro.
 *
 * @param {object} props
 * @param {React.ReactNode} props.label Rótulo do campo.
 * @param {string} [props.error] Mensagem de erro exibida abaixo do controle.
 * @param {React.ReactNode} [props.icon] Ícone absoluto à esquerda do controle.
 * @param {boolean} [props.hideLabel] Oculta visualmente o rótulo (mantém o leitor de tela).
 * @param {React.ReactNode} [props.hint] Texto auxiliar à direita do rótulo.
 * @param {string} [props.controlId] id do controle controlado.
 */
export default function Field({
  label,
  error,
  icon,
  hint,
  hideLabel = false,
  className = "",
  labelClassName = "",
  controlId,
  children,
}) {
  const generatedId = useId();
  const fieldId = controlId ?? children?.props?.id ?? generatedId;
  const describedBy = error ? `${fieldId}-error` : undefined;
  const child =
    typeof children === "function" ? children({ describedBy }) : children;
  const control = isValidElement(child)
    ? cloneElement(child, {
        id: fieldId,
        "aria-invalid":
          Boolean(error) || child.props["aria-invalid"] || undefined,
        "aria-describedby":
          [child.props["aria-describedby"], describedBy]
            .filter(Boolean)
            .join(" ") || undefined,
      })
    : child;

  return (
    <div
      className={`kore-field ${className}`}
      data-validation-field=""
      data-validation-invalid={Boolean(error)}
      role="group"
      aria-labelledby={label ? `${fieldId}-label` : undefined}
      aria-describedby={describedBy}
    >
      {(label || hint) && (
        <label
          id={`${fieldId}-label`}
          htmlFor={fieldId}
          className={[
            "mb-1.5 flex items-center justify-between text-xs font-bold tracking-widest uppercase",
            hideLabel ? "sr-only" : "text-gray-500",
            labelClassName,
          ]
            .filter(Boolean)
            .join(" ")}
        >
          <span>{label}</span>
          {hint && (
            <span className="tracking-normal text-gray-400 normal-case">
              {hint}
            </span>
          )}
        </label>
      )}

      <div className="relative">
        {icon && (
          <span className="pointer-events-none absolute top-1/2 left-3 z-10 -translate-y-1/2 text-gray-600">
            {icon}
          </span>
        )}
        {control}
      </div>

      {error && (
        <p
          id={describedBy}
          role="alert"
          className="mt-1.5 flex items-center gap-1.5 text-[11px] text-red-400"
        >
          <AlertCircle size={12} className="shrink-0 text-red-500" />
          {error}
        </p>
      )}
    </div>
  );
}
