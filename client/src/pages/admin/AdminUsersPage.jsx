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

const ROLES = ['', 'tourist', 'hotel', 'guide', 'activity', 'admin']
const STATUSES = ['', 'none', 'pending', 'verified', 'rejected', 'suspended']

export default function AdminUsersPage() {
  const { token, user: me } = useAuth()
  const toast = useToast()
  const [q, setQ] = useState('')
  const [role, setRole] = useState('')
  const [verificationStatus, setVerificationStatus] = useState('')
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [rows, setRows] = useState([])
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 })
  const [selected, setSelected] = useState(null)
  const [detail, setDetail] = useState(null)
  const [edit, setEdit] = useState(null)
  const [confirm, setConfirm] = useState(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    const params = new URLSearchParams({ page: String(page), limit: '20' })
    if (q.trim()) params.set('q', q.trim())
    if (role) params.set('role', role)
    if (verificationStatus) params.set('verificationStatus', verificationStatus)
    const { ok, data } = await apiFetch(`/api/admin/users?${params}`, { token })
    setRows(ok ? data?.items || [] : [])
    setPagination(data?.pagination || { page: 1, pages: 1, total: 0 })
    setLoading(false)
  }, [token, page, q, role, verificationStatus])

  useEffect(() => {
    load()
  }, [load])

  const openDetail = async (row) => {
    setSelected(row)
    const { ok, data } = await apiFetch(`/api/admin/users/${row.id}`, { token })
    if (!ok) {
      toast.error(data?.message || 'Could not load user')
      return
    }
    setDetail(data)
    setEdit({
      name: data.user.name || '',
      phone: data.user.phone || '',
      businessName: data.user.businessName || '',
      nationality: data.user.nationality || '',
      location: data.user.location || '',
      role: data.user.role || 'tourist',
      isEmailVerified: Boolean(data.user.isEmailVerified),
    })
  }

  const saveEdit = async () => {
    if (!selected || !edit) return
    setBusy(true)
    const { ok, data } = await apiFetch(`/api/admin/users/${selected.id}`, {
      method: 'PATCH',
      token,
      body: edit,
    })
    setBusy(false)
    if (!ok) {
      toast.error(data?.message || 'Update failed')
      return
    }
    toast.success(data?.message || 'User updated')
    openDetail({ id: selected.id })
    load()
  }

  const runAction = async () => {
    if (!confirm) return
    setBusy(true)
    const { ok, data } = await apiFetch(
      `/api/admin/users/${confirm.id}/${confirm.action}`,
      {
        method: 'POST',
        token,
        body: confirm.notes ? { notes: confirm.notes } : undefined,
      }
    )
    setBusy(false)
    setConfirm(null)
    if (!ok) {
      toast.error(data?.message || 'Action failed')
      return
    }
    toast.success(data?.message || 'Done')
    if (selected?.id === confirm.id) openDetail({ id: confirm.id })
    load()
  }

  const columns = useMemo(
    () => [
      {
        key: 'name',
        label: 'User',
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
        label: 'Role',
        render: (r) => ROLE_LABELS[r.role] || r.role,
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
        key: 'createdAt',
        label: 'Joined',
        render: (r) => formatWhen(r.createdAt),
      },
    ],
    []
  )

  return (
    <AdmShell>
      <AdmMast
        title="Users"
        subtitle="Search, edit, suspend, reactivate, and reset account access"
      />
      <div className="gd-adm-body">
        <AdmFilters>
          <input
            value={q}
            onChange={(e) => {
              setPage(1)
              setQ(e.target.value)
            }}
            placeholder="Search name, email, business…"
          />
          <select
            value={role}
            onChange={(e) => {
              setPage(1)
              setRole(e.target.value)
            }}
          >
            <option value="">All roles</option>
            {ROLES.filter(Boolean).map((r) => (
              <option key={r} value={r}>
                {ROLE_LABELS[r] || r}
              </option>
            ))}
          </select>
          <select
            value={verificationStatus}
            onChange={(e) => {
              setPage(1)
              setVerificationStatus(e.target.value)
            }}
          >
            <option value="">All statuses</option>
            {STATUSES.filter(Boolean).map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </AdmFilters>

        <AdmTable
          columns={columns}
          rows={rows}
          loading={loading}
          empty="No users match these filters."
          onRowClick={openDetail}
        />
        <AdmPager
          page={pagination.page}
          pages={pagination.pages}
          total={pagination.total}
          onChange={setPage}
        />
      </div>

      <AdmDrawer
        open={Boolean(detail)}
        title={detail?.user?.name || 'User'}
        onClose={() => {
          setDetail(null)
          setSelected(null)
        }}
        wide
        footer={
          <>
            <button
              type="button"
              className="gd-adm-btn"
              disabled={busy}
              onClick={saveEdit}
            >
              Save changes
            </button>
            {detail?.user?.verificationStatus === 'suspended' ? (
              <button
                type="button"
                className="gd-adm-btn is-ghost"
                onClick={() =>
                  setConfirm({
                    id: detail.user.id,
                    action: 'reactivate',
                    title: 'Reactivate this user?',
                    message: 'They will be able to sign in again.',
                  })
                }
              >
                Reactivate
              </button>
            ) : (
              <button
                type="button"
                className="gd-adm-btn is-danger"
                disabled={String(detail?.user?.id) === String(me?.id)}
                onClick={() =>
                  setConfirm({
                    id: detail.user.id,
                    action: 'suspend',
                    title: 'Suspend this user?',
                    message: 'Their sessions will be revoked immediately.',
                  })
                }
              >
                Suspend
              </button>
            )}
            <button
              type="button"
              className="gd-adm-btn is-ghost"
              onClick={() =>
                setConfirm({
                  id: detail.user.id,
                  action: 'revoke-sessions',
                  title: 'Revoke all sessions?',
                  message: 'The user must log in again on every device.',
                })
              }
            >
              Revoke sessions
            </button>
            <button
              type="button"
              className="gd-adm-btn is-ghost"
              onClick={() =>
                setConfirm({
                  id: detail.user.id,
                  action: 'reset-access',
                  title: 'Send password reset?',
                  message: `A reset link will be emailed to ${detail.user.email}.`,
                })
              }
            >
              Reset access
            </button>
          </>
        }
      >
        {edit ? (
          <div className="gd-adm-detail">
            <div className="gd-adm-dsum">
              <div className="gd-adm-dchips">
                <AdmBadge tone={toneForStatus(detail.user.verificationStatus)}>
                  {detail.user.verificationStatus}
                </AdmBadge>
                <span>{ROLE_LABELS[detail.user.role] || detail.user.role}</span>
              </div>
              <span className="gd-adm-dsum-value" style={{ fontSize: '1.05rem' }}>
                {detail.user.email}
              </span>
              <span className="gd-adm-dsum-note">
                Joined {formatWhen(detail.user.createdAt)} ·{' '}
                {detail.stats?.bookingCount ?? 0} bookings
                {detail.listing
                  ? ` · Listing: ${detail.listing.name || detail.listing.title} (${
                      detail.listing.listingStatus || 'n/a'
                    })`
                  : ''}
              </span>
            </div>

            <h3>Profile</h3>
            <div className="gd-adm-dform">
              <div className="gd-adm-field">
                <label>Name</label>
                <input
                  value={edit.name}
                  onChange={(e) => setEdit((p) => ({ ...p, name: e.target.value }))}
                />
              </div>
              <div className="gd-adm-field">
                <label>Phone</label>
                <input
                  value={edit.phone}
                  onChange={(e) => setEdit((p) => ({ ...p, phone: e.target.value }))}
                />
              </div>
              <div className="gd-adm-field is-full">
                <label>Business name</label>
                <input
                  value={edit.businessName}
                  onChange={(e) =>
                    setEdit((p) => ({ ...p, businessName: e.target.value }))
                  }
                />
              </div>
              <div className="gd-adm-field">
                <label>Role</label>
                <select
                  value={edit.role}
                  onChange={(e) => setEdit((p) => ({ ...p, role: e.target.value }))}
                >
                  {ROLES.filter(Boolean).map((r) => (
                    <option key={r} value={r}>
                      {ROLE_LABELS[r] || r}
                    </option>
                  ))}
                </select>
              </div>
              <div className="gd-adm-field">
                <label>Location</label>
                <input
                  value={edit.location}
                  onChange={(e) =>
                    setEdit((p) => ({ ...p, location: e.target.value }))
                  }
                />
              </div>
              <div className="gd-adm-field">
                <label>Nationality</label>
                <input
                  value={edit.nationality}
                  onChange={(e) =>
                    setEdit((p) => ({ ...p, nationality: e.target.value }))
                  }
                />
              </div>
              <label className="gd-adm-check is-full">
                <input
                  type="checkbox"
                  checked={edit.isEmailVerified}
                  onChange={(e) =>
                    setEdit((p) => ({ ...p, isEmailVerified: e.target.checked }))
                  }
                />
                <span>Email verified</span>
              </label>
            </div>
          </div>
        ) : (
          <p className="gd-adm-muted">Loading…</p>
        )}
      </AdmDrawer>

      <AdmConfirm
        open={Boolean(confirm)}
        title={confirm?.title}
        message={confirm?.message}
        confirmLabel="Confirm"
        loading={busy}
        tone={confirm?.action === 'suspend' ? 'danger' : 'neutral'}
        onCancel={() => setConfirm(null)}
        onConfirm={runAction}
      />
    </AdmShell>
  )
}
