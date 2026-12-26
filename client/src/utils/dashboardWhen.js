export function formatDashboardSideWhen(dateValue, timeValue) {
  const dateSource = dateValue || timeValue
  if (!dateSource) return { date: '—', time: '' }

  const date = new Date(dateSource)
  const dateText = Number.isNaN(date.getTime())
    ? String(dateSource).slice(0, 10) || '—'
    : date.toLocaleDateString(undefined, {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })

  if (!timeValue) return { date: dateText, time: '' }
  const time = new Date(timeValue)
  if (Number.isNaN(time.getTime())) return { date: dateText, time: '' }

  return {
    date: dateText,
    time: time.toLocaleTimeString(undefined, {
      hour: 'numeric',
      minute: '2-digit',
    }),
  }
}
