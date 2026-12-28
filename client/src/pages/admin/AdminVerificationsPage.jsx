import { useCallback, useEffect, useMemo, useState } from 'react'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { apiFetch } from '../../utils/api'
import { resolveMediaUrl } from '../../utils/mediaUrl'
import { ROLE_LABELS } from '../../utils/roles'
import AvatarImage from '../../components/ui/AvatarImage'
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

  const runAction = async (id, action) => {
    setBusy(true)
    const { ok, data } = await apiFetch(
      `/api/admin/verifications/${id}/${action}`,
      {
        method: 'POST',
        token,
        body:
          action === 'suspend'
            ? { notes, reason: notes }
            : { notes },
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

  const act = async () => {
    if (!confirm) return
    await runAction(confirm.id, confirm.action)
  }

  const rejectProvider = async () => {
    if (!selected?.id) return
    if (!notes.trim()) {
      toast.error('Add the reason in Admin notes')
      return
    }
    await runAction(selected.id, 'reject')
  }

  const suspendProvider = async () => {
    if (!selected?.id) return
    if (!notes.trim()) {
      toast.error('Add the reason in Admin notes')
      return
    }
    await runAction(selected.id, 'suspend')
  }

  const selectedStatus = selected?.verificationStatus
  const canApprove = Boolean(selected) && selectedStatus !== 'verified'
  const canReject =
    Boolean(selected) &&
    selectedStatus !== 'verified' &&
    selectedStatus !== 'rejected'
  const canSuspend = Boolean(selected) && selectedStatus !== 'suspended'

  const columns = useMemo(
    () => [
      {
        key: 'name',
        label: 'Provider',
        render: (r) => (
          <div className="gd-adm-listing-cell">
            <AvatarImage
              src={r.avatar || (r.role === 'guide' ? resolveMediaUrl(r.listing?.image) : '')}
              name={r.name}
              className="gd-adm-listing-thumb is-round"
            />
            <div className="gd-adm-listing-copy">
              <strong>{r.name}</strong>
              <div className="gd-adm-muted" style={{ padding: 0 }}>
                {r.email}
              </div>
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
        render: (r) =>
          r.role === 'hotel'
            ? r.listing?.name || r.businessName || '—'
            : r.role === 'guide'
              ? r.listing?.name || r.name || '—'
              : r.businessName || '—',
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
          canApprove || canReject || canSuspend ? (
            <>
              {canApprove ? (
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
              ) : null}
              {canReject ? (
                <button
                  type="button"
                  className="gd-adm-btn is-ghost"
                  disabled={busy}
                  onClick={rejectProvider}
                >
                  Reject
                </button>
              ) : null}
              {canSuspend ? (
                <button
                  type="button"
                  className="gd-adm-btn is-danger"
                  disabled={busy}
                  onClick={suspendProvider}
                >
                  Suspend
                </button>
              ) : null}
            </>
          ) : null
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
                {selected.role === 'hotel'
                  ? selected.listing?.name || selected.businessName || 'Not set'
                  : selected.role === 'guide'
                    ? selected.listing?.name || selected.name || 'Not set'
                    : selected.businessName || selected.name || 'Not set'}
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

            <h3>KYC Verify</h3>
            {selected.kycCitizenshipPhoto && selected.kycBusinessPhoto ? (
              <div className="gd-adm-kyc">
                <a
                  href={resolveMediaUrl(selected.kycCitizenshipPhoto)}
                  target="_blank"
                  rel="noreferrer"
                >
                  <img
                    src={resolveMediaUrl(selected.kycCitizenshipPhoto)}
                    alt="Citizenship document"
                  />
                  <span>Citizenship</span>
                </a>
                <a
                  href={resolveMediaUrl(selected.kycBusinessPhoto)}
                  target="_blank"
                  rel="noreferrer"
                >
                  <img
                    src={resolveMediaUrl(selected.kycBusinessPhoto)}
                    alt="Business document"
                  />
                  <span>
                    {selected.role === 'guide'
                      ? 'Guide document'
                      : selected.role === 'hotel'
                        ? 'Hotel PAN'
                        : 'Activity PAN'}
                  </span>
                </a>
              </div>
            ) : (
              <p className="gd-adm-muted">
                KYC Verify documents have not been submitted yet.
              </p>
            )}

            {selected.verificationStatus === 'suspended' &&
            selected.suspensionReason ? (
              <>
                <h3>Suspension reason</h3>
                <p className="gd-adm-muted">{selected.suspensionReason}</p>
              </>
            ) : null}

            {canReject || canSuspend ? (
              <>
                <h3>Admin notes</h3>
                <div className="gd-adm-field">
                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder={
                      canReject
                        ? 'Reason the provider will see if you reject or suspend'
                        : 'Reason the provider will see if you suspend'
                    }
                  />
                </div>
              </>
            ) : selected.verificationNotes ? (
              <>
                <h3>Admin notes</h3>
                <p className="gd-adm-muted">{selected.verificationNotes}</p>
              </>
            ) : null}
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
