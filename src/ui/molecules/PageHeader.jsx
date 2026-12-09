/**
 * Molecule: cabeçalho de página com título, traço de destaque e slot de ações.
 *
 * @param {object} props
 * @param {string} props.title Título da tela (uppercase por padrão).
 * @param {React.ReactNode} [props.subtitle] Apoio abaixo do título (texto, trilha de navegação, etc).
 * @param {React.ReactNode} [props.actions] Botões/ações alinhados à direita.
 * @param {React.ReactNode} [props.children] Inserido entre título e ações.
 */
export default function PageHeader({
  title,
  subtitle,
  actions,
  children,
  className = "",
  titleClassName = "",
}) {
  return (
    <header
      className={`kore-page-header motion-page-header flex w-full flex-col gap-4 lg:flex-row lg:items-center lg:justify-between ${className}`}
    >
      <div className="flex flex-col gap-2">
        <h1 className={`text-4xl font-bold text-[#DAE2FF] ${titleClassName}`}>
          {title}
        </h1>
        <span className="block h-1 w-12 rounded-3xl bg-[#48DCFC]" />
        {subtitle && <div className="text-sm text-[#BBC9CD]">{subtitle}</div>}
      </div>

      {children}

      {actions && (
        <div className="kore-page-actions flex items-center gap-3">
          {actions}
        </div>
      )}
    </header>
  );
}
