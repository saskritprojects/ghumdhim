export default function Container({
  as: Tag = 'div',
  wide = false,
  className = '',
  children,
  ...props
}) {
  return (
    <Tag
      className={`${wide ? 'gd-container-wide' : 'gd-container'} ${className}`.trim()}
      {...props}
    >
      {children}
    </Tag>
  )
}
