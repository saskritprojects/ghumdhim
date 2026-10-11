import { useCallback, useEffect, useMemo, useState } from 'react'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { apiFetch } from '../../utils/api'
import { ROLE_LABELS } from '../../utils/roles'
import {
  AdmShell,
  AdmMast,
  AdmFilters,
  AdmTable,
  AdmPager,
  AdmDrawer,
  AdmBadge,
  AdmConfirm,
  formatWhen,
  toneForStatus,
} from '../../components/admin/AdminPrimitives'

export default function AdminVerificationsPage() {
  const { token } = useAuth()
  const toast = useToast()
  const [status, setStatus] = useState('pending')
  const [role, setRole] = useState('')
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)
  const [rows, setRows] = useState([])
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 })
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState(null)
  const [notes, setNotes] = useState('')
  const [confirm, setConfirm] = useState(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    const params = new URLSearchParams({ page: String(page), limit: '20' })
    if (status) params.set('status', status)
    if (role) params.set('role', role)
    if (q.trim()) params.set('q', q.trim())
    const { ok, data } = await apiFetch(`/api/admin/verifications?${params}`, {
      token,
    })
    setRows(ok ? data?.items || [] : [])
    setPagination(data?.pagination || { page: 1, pages: 1, total: 0 })
    setLoading(false)
  }, [token, page, status, role, q])

  useEffect(() => {
    load()
  }, [load])

  const act = async () => {
    if (!confirm) return
    setBusy(true)
    const { ok, data } = await apiFetch(
      `/api/admin/verifications/${confirm.id}/${confirm.action}`,
      {
        method: 'POST',
        token,
        body: { notes },
      }
    )
    setBusy(false)
    setConfirm(null)
    if (!ok) {
      toast.error(data?.message || 'Action failed')
      return
    }
    toast.success(data?.message || 'Updated')
    setSelected(null)
    load()
  }

  const columns = useMemo(
    () => [
      {
        key: 'name',
        label: 'Provider',
        render: (r) => (
          <div>
            <strong>{r.name}</strong>
            <div className="gd-adm-muted" style={{ padding: 0 }}>
              {r.email}
            </div>
          </div>
        ),
      },
      {
        key: 'role',
        label: 'Type',
        render: (r) => ROLE_LABELS[r.role] || r.role,
      },
      {
        key: 'businessName',
        label: 'Business',
        render: (r) => r.businessName || '—',
      },
      {
        key: 'verificationStatus',
        label: 'Status',
        render: (r) => (
          <AdmBadge tone={toneForStatus(r.verificationStatus)}>
            {r.verificationStatus}
          </AdmBadge>
        ),
      },
      {
        key: 'updatedAt',
        label: 'Updated',
        render: (r) => formatWhen(r.updatedAt || r.createdAt),
      },
    ],
    []
  )

  return (
    <AdmShell>
      <AdmMast
        title="Verifications"
        subtitle="Review provider identity and listing readiness before approval"
      />
      <div className="gd-adm-body">
        <AdmFilters>
          <input
            value={q}
            onChange={(e) => {
              setPage(1)
              setQ(e.target.value)
            }}
            placeholder="Search providers…"
          />
          <select
            value={status}
            onChange={(e) => {
              setPage(1)
              setStatus(e.target.value)
            }}
          >
            <option value="pending">Pending</option>
            <option value="verified">Verified</option>
            <option value="rejected">Rejected</option>
            <option value="suspended">Suspended</option>
            <option value="">All</option>
          </select>
          <select
            value={role}
            onChange={(e) => {
              setPage(1)
              setRole(e.target.value)
            }}
          >
            <option value="">All provider types</option>
            <option value="hotel">Hotel Owner</option>
            <option value="guide">Tour Guide</option>
            <option value="activity">Activity Provider</option>
          </select>
        </AdmFilters>

        <AdmTable
          columns={columns}
          rows={rows}
          loading={loading}
          empty="No providers in this queue."
          onRowClick={(r) => {
            setSelected(r)
            setNotes(r.verificationNotes || '')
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
        title={selected?.name || 'Provider'}
        onClose={() => setSelected(null)}
        footer={
          <>
            <button
              type="button"
              className="gd-adm-btn"
              onClick={() =>
                setConfirm({
                  id: selected.id,
                  action: 'approve',
                  title: 'Approve provider?',
                  message: 'Their listing will become publicly bookable.',
                })
              }
            >
              Approve
            </button>
            <button
              type="button"
              className="gd-adm-btn is-ghost"
              onClick={() =>
                setConfirm({
                  id: selected.id,
                  action: 'reject',
                  title: 'Reject provider?',
                  message: 'They will be notified to update their profile.',
                })
              }
            >
              Reject
            </button>
            <button
              type="button"
              className="gd-adm-btn is-danger"
              onClick={() =>
                setConfirm({
                  id: selected.id,
                  action: 'suspend',
                  title: 'Suspend provider?',
                  message: 'Access and listings will be suspended.',
                })
              }
            >
              Suspend
            </button>
          </>
        }
      >
        {selected ? (
          <div className="gd-adm-detail">
            <div className="gd-adm-dsum">
              <div className="gd-adm-dchips">
                <AdmBadge tone={toneForStatus(selected.verificationStatus)}>
                  {selected.verificationStatus}
                </AdmBadge>
                <span>{ROLE_LABELS[selected.role] || selected.role}</span>
              </div>
              <span className="gd-adm-dsum-value">
                {selected.businessName || selected.name || 'Not set'}
              </span>
              <span className="gd-adm-dsum-note">
                {selected.email}
                {selected.phone ? ` · ${selected.phone}` : ''}
              </span>
            </div>

            <h3>Listing preview</h3>
            {selected.listing ? (
              <dl className="gd-adm-kv">
                <div>
                  <dt>Name</dt>
                  <dd>{selected.listing.name || '—'}</dd>
                </div>
                <div>
                  <dt>Status</dt>
                  <dd>{selected.listing.listingStatus || 'n/a'}</dd>
                </div>
                {selected.listing.destination || selected.listing.location ? (
                  <div>
                    <dt>Where</dt>
                    <dd>
                      {[selected.listing.destination, selected.listing.location]
                        .filter(Boolean)
                        .join(' · ')}
                    </dd>
                  </div>
                ) : null}
                {selected.listing.specialization ? (
                  <div>
                    <dt>Focus</dt>
                    <dd>{selected.listing.specialization}</dd>
                  </div>
                ) : null}
              </dl>
            ) : (
              <p className="gd-adm-muted">No listing created yet.</p>
            )}

            <h3>Admin notes</h3>
            <div className="gd-adm-field">
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Internal notes for this decision"
              />
            </div>
          </div>
        ) : null}
      </AdmDrawer>

      <AdmConfirm
        open={Boolean(confirm)}
        title={confirm?.title}
        message={confirm?.message}
        confirmLabel="Confirm"
        loading={busy}
        tone={confirm?.action === 'approve' ? 'neutral' : 'danger'}
        onCancel={() => setConfirm(null)}
        onConfirm={act}
      />
    </AdmShell>
  )
}
