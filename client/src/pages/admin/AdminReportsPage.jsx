import { useCallback, useEffect, useMemo, useState } from 'react'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { apiFetch } from '../../utils/api'
import {
  AdmShell,
  AdmMast,
  AdmFilters,
  AdmTable,
  AdmPager,
  AdmDrawer,
  AdmBadge,
  formatWhen,
  toneForStatus,
} from '../../components/admin/AdminPrimitives'
import TicketAttachmentList from '../../components/support/TicketAttachmentList'

export default function AdminReportsPage() {
  const { token } = useAuth()
  const toast = useToast()
  const [status, setStatus] = useState('open')
  const [page, setPage] = useState(1)
  const [rows, setRows] = useState([])
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 })
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState(null)
  const [notes, setNotes] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    const params = new URLSearchParams({ page: String(page), limit: '20' })
    if (status) params.set('status', status)
    const { ok, data } = await apiFetch(`/api/admin/reports?${params}`, {
      token,
    })
    setRows(ok ? data?.items || [] : [])
    setPagination(data?.pagination || { page: 1, pages: 1, total: 0 })
    setLoading(false)
  }, [token, page, status])

  useEffect(() => {
    load()
  }, [load])

  const update = async (nextStatus) => {
    if (!selected) return
    setBusy(true)
    const { ok, data } = await apiFetch(
      `/api/admin/reports/${selected._id}`,
      {
        method: 'PATCH',
        token,
        body: { status: nextStatus, resolutionNotes: notes },
      }
    )
    setBusy(false)
    if (!ok) {
      toast.error(data?.message || 'Update failed')
      return
    }
    toast.success('Report updated')
    setSelected(data.report)
    load()
  }

  const columns = useMemo(
    () => [
      {
        key: 'reason',
        label: 'Report',
        render: (r) => (
          <div>
            <strong>{r.reason}</strong>
            <div className="gd-adm-muted" style={{ padding: 0 }}>
              {r.targetType} · {r.reporter?.name || 'Reporter'}
            </div>
          </div>
        ),
      },
      {
        key: 'status',
        label: 'Status',
        render: (r) => (
          <AdmBadge tone={toneForStatus(r.status)}>{r.status}</AdmBadge>
        ),
      },
      {
        key: 'createdAt',
        label: 'Filed',
        render: (r) => formatWhen(r.createdAt),
      },
    ],
    []
  )

  return (
    <AdmShell>
      <AdmMast
        title="Reports"
        subtitle="Triage community reports against hotels, guides, and activities"
      />
      <div className="gd-adm-body">
        <AdmFilters>
          <select
            value={status}
            onChange={(e) => {
              setPage(1)
              setStatus(e.target.value)
            }}
          >
            <option value="open">Open</option>
            <option value="reviewed">Reviewed</option>
            <option value="resolved">Resolved</option>
            <option value="dismissed">Dismissed</option>
            <option value="">All</option>
          </select>
        </AdmFilters>
        <AdmTable
          columns={columns}
          rows={rows}
          loading={loading}
          empty="No reports in this queue."
          onRowClick={(r) => {
            setSelected(r)
            setNotes(r.resolutionNotes || '')
          }}
        />
        <AdmPager
          page={pagination.page}
          pages={pagination.pages}
          total={pagination.total}
          onChange={setPage}
        />
      </div>

      <AdmDrawer
        open={Boolean(selected)}
        title="Report detail"
        onClose={() => setSelected(null)}
        footer={
          <>
            <button
              type="button"
              className="gd-adm-btn"
              disabled={busy}
              onClick={() => update('reviewed')}
            >
              Mark reviewed
            </button>
            <button
              type="button"
              className="gd-adm-btn is-ghost"
              disabled={busy}
              onClick={() => update('resolved')}
            >
              Resolve
            </button>
            <button
              type="button"
              className="gd-adm-btn is-danger"
              disabled={busy}
              onClick={() => update('dismissed')}
            >
              Dismiss
            </button>
          </>
        }
      >
        {selected ? (
          <div className="gd-adm-detail">
            <div className="gd-adm-dsum">
              <div className="gd-adm-dchips">
                <AdmBadge tone={toneForStatus(selected.status)}>
                  {selected.status}
                </AdmBadge>
                <span>{selected.targetType}</span>
              </div>
              <span className="gd-adm-dsum-value" style={{ fontSize: '1.05rem' }}>
                {selected.reason}
              </span>
              <span className="gd-adm-dsum-note">
                Filed {formatWhen(selected.createdAt)}
              </span>
            </div>

            <dl className="gd-adm-kv">
              <div>
                <dt>Target</dt>
                <dd>
                  {selected.targetType} / {String(selected.targetId)}
                </dd>
              </div>
              <div>
                <dt>Reporter</dt>
                <dd>
                  {selected.reporter?.name || '—'}
                  {selected.reporter?.email
                    ? ` · ${selected.reporter.email}`
                    : ''}
                </dd>
              </div>
              <div>
                <dt>Details</dt>
                <dd>{selected.details || 'No extra details.'}</dd>
              </div>
              <div>
                <dt>Images</dt>
                <dd>
                  {selected.images?.length ? (
                    <TicketAttachmentList items={selected.images} />
                  ) : (
                    'No images attached.'
                  )}
                </dd>
              </div>
            </dl>

            <h3>Resolution notes</h3>
            <div className="gd-adm-field">
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
          </div>
        ) : null}
      </AdmDrawer>
    </AdmShell>
  )
}
