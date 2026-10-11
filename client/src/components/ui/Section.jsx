import Container from './Container'

export default function Section({
  id,
  className = '',
  containerClassName = '',
  size = 'md',
  children,
}) {
  const sectionClass = size === 'lg' ? 'gd-section-lg' : 'gd-section'

  return (
    <section id={id} className={`${sectionClass} ${className}`.trim()}>
      <Container className={containerClassName}>{children}</Container>
    </section>
  )
}
