export default function AuthField({
  id,
  label,
  type = 'text',
  icon: Icon,
  rightSlot,
  error,
  hint,
  className = '',
  ...props
}) {
  return (
    <label className={`flex flex-col gap-1.5 ${className}`.trim()} htmlFor={id}>
      {typeof label === 'string' ? (
        <span className="gd-label text-ink">{label}</span>
      ) : (
        label
      )}
      <div className="relative">
        {Icon && (
          <Icon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
        )}
        <input
          id={id}
          type={type}
          className={`h-11 w-full rounded-gd-lg border bg-white px-3.5 text-[14px] text-ink outline-none transition placeholder:text-muted/70 ${
            error
              ? 'border-red-400 focus:border-red-500 focus:ring-2 focus:ring-red-100'
              : 'border-line focus:border-brand focus:ring-2 focus:ring-brand-soft'
          } ${Icon ? 'pl-10' : ''} ${rightSlot ? 'pr-11' : ''}`.trim()}
          aria-invalid={Boolean(error)}
          {...props}
        />
        {rightSlot && (
          <div className="absolute right-2 top-1/2 -translate-y-1/2">
            {rightSlot}
          </div>
        )}
      </div>
      {error && <p className="text-[12px] font-medium text-red-500">{error}</p>}
      {!error && hint ? (
        <p className="text-[12px] text-muted">{hint}</p>
      ) : null}
    </label>
  )
}
