import { useCallback, useEffect, useMemo, useState } from 'react'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { apiFetch } from '../../utils/api'
import { resolveMediaUrl } from '../../utils/mediaUrl'
import AvatarImage from '../../components/ui/AvatarImage'
import {
  AdmShell,
  AdmMast,
  AdmFilters,
  AdmTable,
  AdmDrawer,
  AdmBadge,
  AdmConfirm,
  formatWhen,
  toneForStatus,
} from '../../components/admin/AdminPrimitives'

const TYPE_LABELS = {
  hotel: 'Hotel',
  guide: 'Guide',
  activity: 'Activity',
  package: 'Package',
}

function statusLabel(status) {
  if (status === 'suspended') return 'hidden'
  return status || 'pending'
}

function visibilityConfirm(listing) {
  if (listing.listingStatus === 'suspended') {
    const previous = listing.statusBeforeHidden || 'approved'
    return {
      listing,
      action: 'unhide',
      title: 'Unhide listing?',
      message:
        previous === 'pending'
          ? 'This listing will return to pending review.'
          : previous === 'rejected'
            ? 'This listing will return to rejected status.'
            : 'This listing will return to the public catalog when the owner is verified.',
    }
  }
  return {
    listing,
    listingStatus: 'suspended',
    title: 'Hide listing?',
    message: 'Hidden listings leave public search until you unhide them.',
  }
}

export default function AdminListingsPage() {
  const { token } = useAuth()
  const toast = useToast()
  const [status, setStatus] = useState('')
  const [type, setType] = useState('')
  const [search, setSearch] = useState('')
  const [q, setQ] = useState('')
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [selected, setSelected] = useState(null)
  const [confirm, setConfirm] = useState(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const timer = window.setTimeout(() => setQ(search.trim()), 250)
    return () => window.clearTimeout(timer)
  }, [search])

  const load = useCallback(async () => {
    setLoading(true)
    const params = new URLSearchParams()
    if (status) params.set('status', status)
    if (type) params.set('type', type)
    if (q) params.set('q', q)
    const { ok, data } = await apiFetch(`/api/admin/listings?${params}`, {
      token,
    })
    if (!ok) {
      setRows([])
      setLoadError(data?.message || 'Could not load listings')
      toast.error(data?.message || 'Could not load listings')
      setLoading(false)
      return
    }
    setLoadError('')
    setRows(data?.items || [])
    setLoading(false)
  }, [token, status, type, q, toast])

  useEffect(() => {
    load()
  }, [load])

  const updateStatus = async () => {
    const target = confirm?.listing || selected
    if (!target || !confirm) return
    setBusy(true)
    const { ok, data } = await apiFetch(
      `/api/admin/listings/${target.type}/${target.id}`,
      {
        method: 'PATCH',
        token,
        body:
          confirm.action === 'unhide'
            ? { action: 'unhide' }
            : { listingStatus: confirm.listingStatus },
      }
    )
    setBusy(false)
    setConfirm(null)
    if (!ok) {
      toast.error(data?.message || 'Could not update listing')
      return
    }
    toast.success(data?.message || 'Listing updated')
    const next = data?.item || null
    if (selected) {
      setSelected(next && status && next.listingStatus !== status ? null : next)
    }
    load()
  }

  const columns = useMemo(
    () => [
      {
        key: 'name',
        label: 'Listing',
        render: (row) => (
          <div className="gd-adm-listing-cell">
            {row.type === 'guide' ? (
              <AvatarImage
                src={row.image ? resolveMediaUrl(row.image) : row.owner?.avatar}
                name={row.name}
                className="gd-adm-listing-thumb is-round"
              />
            ) : row.image ? (
              <img
                src={resolveMediaUrl(row.image)}
                alt={row.name}
                className="gd-adm-listing-thumb"
              />
            ) : (
              <AvatarImage
                src=""
                name={row.name}
                className="gd-adm-listing-thumb"
              />
            )}
            <div className="gd-adm-listing-copy">
              <strong>{row.name}</strong>
              <div className="gd-adm-muted" style={{ padding: 0 }}>
                {row.owner?.name || row.owner?.email || 'No owner'}
              </div>
            </div>
          </div>
        ),
      },
      {
        key: 'type',
        label: 'Type',
        render: (row) => TYPE_LABELS[row.type] || row.type,
      },
      {
        key: 'place',
        label: 'Place',
        render: (row) => row.place || '—',
      },
      {
        key: 'status',
        label: 'Status',
        render: (row) => (
          <AdmBadge tone={toneForStatus(row.listingStatus)}>
            {statusLabel(row.listingStatus)}
          </AdmBadge>
        ),
      },
      {
        key: 'updatedAt',
        label: 'Updated',
        render: (row) => formatWhen(row.updatedAt),
      },
      {
        key: 'visibility',
        label: 'Actions',
        stopRowClick: true,
        render: (row) => (
          <button
            type="button"
            className={`gd-adm-btn${row.listingStatus === 'suspended' ? '' : ' is-ghost'}`}
            disabled={busy}
            onClick={(e) => {
              e.stopPropagation()
              setConfirm(visibilityConfirm(row))
            }}
          >
            {row.listingStatus === 'suspended' ? 'Unhide' : 'Hide'}
          </button>
        ),
      },
    ],
    [busy]
  )

  const canUnhide = selected && selected.listingStatus === 'suspended'
  const wasApproved =
    selected &&
    (selected.listingStatus === 'approved' ||
      (canUnhide && (selected.statusBeforeHidden || 'approved') === 'approved'))
  const canApprove = selected && !wasApproved
  const canReject =
    selected && !wasApproved && selected.listingStatus !== 'rejected'
  const canHide = selected && selected.listingStatus !== 'suspended'

  return (
    <AdmShell>
      <AdmMast
        title="Listings"
        subtitle="Approve, reject, hide, or unhide hotels, guides, activities, and packages."
      />
      <div className="gd-adm-body">
        <AdmFilters>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search listings"
          />
          <select value={type} onChange={(e) => setType(e.target.value)}>
            <option value="">All types</option>
            <option value="hotel">Hotels</option>
            <option value="guide">Guides</option>
            <option value="activity">Activities</option>
            <option value="package">Packages</option>
          </select>
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All statuses</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
            <option value="suspended">Hidden</option>
          </select>
        </AdmFilters>
        <AdmTable
          columns={columns}
          rows={rows}
          loading={loading}
          empty={loadError || 'No listings in this queue.'}
          onRowClick={setSelected}
        />
      </div>

      <AdmDrawer
        open={Boolean(selected)}
        title={selected?.name || 'Listing'}
        onClose={() => setSelected(null)}
        footer={
          selected ? (
            <>
              {canApprove ? (
                <button
                  type="button"
                  className="gd-adm-btn"
                  disabled={busy}
                  onClick={() =>
                    setConfirm({
                      listingStatus: 'approved',
                      title: 'Approve listing?',
                      message:
                        'Approved listings can appear in public search when the owner is verified.',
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
                  onClick={() =>
                    setConfirm({
                      listingStatus: 'rejected',
                      title: 'Reject listing?',
                      message: 'This listing will stay hidden from the public catalog.',
                    })
                  }
                >
                  Reject
                </button>
              ) : null}
              {canHide ? (
                <button
                  type="button"
                  className="gd-adm-btn is-danger"
                  disabled={busy}
                  onClick={() => setConfirm(visibilityConfirm(selected))}
                >
                  Hide
                </button>
              ) : null}
              {canUnhide ? (
                <button
                  type="button"
                  className="gd-adm-btn"
                  disabled={busy}
                  onClick={() => setConfirm(visibilityConfirm(selected))}
                >
                  Unhide
                </button>
              ) : null}
            </>
          ) : null
        }
      >
        {selected ? (
          <div className="gd-adm-detail">
            {selected.image ? (
              <img src={resolveMediaUrl(selected.image)} alt="" />
            ) : null}
            <div className="gd-adm-dsum">
              <div className="gd-adm-dchips">
                <AdmBadge tone={toneForStatus(selected.listingStatus)}>
                  {statusLabel(selected.listingStatus)}
                </AdmBadge>
                <span>{TYPE_LABELS[selected.type] || selected.type}</span>
              </div>
              <span className="gd-adm-dsum-value">{selected.name}</span>
              <span className="gd-adm-dsum-note">
                {selected.place || 'Place not listed'}
              </span>
            </div>
            <dl className="gd-adm-kv">
              <div>
                <dt>Owner</dt>
                <dd>{selected.owner?.name || '—'}</dd>
              </div>
              <div>
                <dt>Email</dt>
                <dd>{selected.owner?.email || '—'}</dd>
              </div>
              <div>
                <dt>Owner verification</dt>
                <dd>{selected.owner?.verificationStatus || '—'}</dd>
              </div>
              <div>
                <dt>Public catalog</dt>
                <dd>
                  {selected.listingStatus === 'approved' &&
                  (selected.type === 'package' || selected.verified)
                    ? 'Visible'
                    : 'Hidden'}
                </dd>
              </div>
            </dl>
          </div>
        ) : null}
      </AdmDrawer>

      <AdmConfirm
        open={Boolean(confirm)}
        title={confirm?.title}
        message={confirm?.message}
        loading={busy}
        onCancel={() => !busy && setConfirm(null)}
        onConfirm={updateStatus}
      />
    </AdmShell>
  )
}
