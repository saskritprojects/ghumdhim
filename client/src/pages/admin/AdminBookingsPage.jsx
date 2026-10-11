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
  AdmConfirm,
  formatWhen,
  toneForStatus,
} from '../../components/admin/AdminPrimitives'
import { paymentChipLabel, refundLabel } from '../../utils/paymentDisplay'

export default function AdminBookingsPage() {
  const { token } = useAuth()
  const toast = useToast()
  const [status, setStatus] = useState('')
  const [type, setType] = useState('')
  const [page, setPage] = useState(1)
  const [rows, setRows] = useState([])
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 })
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState(null)
  const [confirm, setConfirm] = useState(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    const params = new URLSearchParams({ page: String(page), limit: '20' })
    if (status) params.set('status', status)
    if (type) params.set('type', type)
    const { ok, data } = await apiFetch(`/api/admin/bookings?${params}`, {
      token,
    })
    setRows(ok ? data?.items || [] : [])
    setPagination(data?.pagination || { page: 1, pages: 1, total: 0 })
    setLoading(false)
  }, [token, page, status, type])

  useEffect(() => {
    load()
  }, [load])

  const openDetail = async (row) => {
    const id = row._id || row.id
    const { ok, data } = await apiFetch(`/api/admin/bookings/${id}`, { token })
    if (!ok) {
      toast.error(data?.message || 'Could not load booking')
      return
    }
    setSelected(data.booking)
  }

  const runAction = async () => {
    if (!confirm || !selected) return
    setBusy(true)
    const id = selected._id
    const path =
      confirm.action === 'refund'
        ? `/api/bookings/${id}/refund/process`
        : `/api/bookings/${id}/${confirm.action}`
    const { ok, data } = await apiFetch(path, {
      method: 'POST',
      token,
    })
    setBusy(false)
    setConfirm(null)
    if (!ok) {
      toast.error(data?.message || 'Action failed')
      return
    }
    toast.success(data?.message || 'Updated')
    openDetail({ _id: id })
    load()
  }

  const listingName = (b) =>
    b.hotel?.name ||
    b.guide?.name ||
    b.activity?.name ||
    b.package?.name ||
    b.type

  const columns = useMemo(
    () => [
      {
        key: 'listing',
        label: 'Booking',
        render: (r) => (
          <div>
            <strong>{listingName(r)}</strong>
            <div className="gd-adm-muted" style={{ padding: 0 }}>
              {r.type} · {r.tourist?.name || 'Traveller'}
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
        key: 'paymentStatus',
        label: 'Payment',
        render: (r) => (
          <AdmBadge
            tone={
              r.paymentStatus === 'paid'
                ? 'success'
                : r.paymentStatus === 'failed'
                  ? 'danger'
                  : 'warn'
            }
          >
            {paymentChipLabel(r)}
          </AdmBadge>
        ),
      },
      {
        key: 'totalAmount',
        label: 'Amount',
        render: (r) => `NPR ${Number(r.totalAmount || 0).toLocaleString()}`,
      },
      {
        key: 'createdAt',
        label: 'Created',
        render: (r) => formatWhen(r.createdAt),
      },
    ],
    []
  )

  return (
    <AdmShell>
      <AdmMast
        title="Bookings"
        subtitle="Monitor reservations, intervene safely, and process refunds"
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
            <option value="">All statuses</option>
            {[
              'pending',
              'confirmed',
              'checked_in',
              'completed',
              'cancelled',
              'rejected',
            ].map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <select
            value={type}
            onChange={(e) => {
              setPage(1)
              setType(e.target.value)
            }}
          >
            <option value="">All types</option>
            {['hotel', 'guide', 'activity', 'package'].map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </AdmFilters>

        <AdmTable
          columns={columns}
          rows={rows}
          loading={loading}
          empty="No bookings found."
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
        open={Boolean(selected)}
        title={selected ? listingName(selected) : 'Booking'}
        onClose={() => setSelected(null)}
        wide
        footer={
          selected ? (
            <>
              {selected.refundStatus === 'pending' ? (
                <button
                  type="button"
                  className="gd-adm-btn"
                  onClick={() =>
                    setConfirm({
                      action: 'refund',
                      title: 'Mark refund as paid?',
                      message: 'This confirms the refund was processed.',
                    })
                  }
                >
                  Process refund
                </button>
              ) : null}
              {['pending', 'requested'].includes(selected.status) ? (
                <>
                  <button
                    type="button"
                    className="gd-adm-btn"
                    onClick={() =>
                      setConfirm({
                        action: 'accept',
                        title: 'Accept booking?',
                        message: 'Traveller will be notified.',
                      })
                    }
                  >
                    Accept
                  </button>
                  <button
                    type="button"
                    className="gd-adm-btn is-danger"
                    onClick={() =>
                      setConfirm({
                        action: 'reject',
                        title: 'Reject booking?',
                        message: 'This cannot be easily undone.',
                      })
                    }
                  >
                    Reject
                  </button>
                </>
              ) : null}
              {!['cancelled', 'completed', 'rejected'].includes(
                selected.status
              ) ? (
                <button
                  type="button"
                  className="gd-adm-btn is-ghost"
                  onClick={() =>
                    setConfirm({
                      action: 'cancel',
                      title: 'Cancel booking?',
                      message: 'Refund rules of the provider still apply.',
                    })
                  }
                >
                  Cancel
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
                <AdmBadge tone={toneForStatus(selected.status)}>
                  {selected.status}
                </AdmBadge>
                <AdmBadge>{paymentChipLabel(selected)}</AdmBadge>
                <span>{selected.type}</span>
              </div>
              <span className="gd-adm-dsum-value">
                NPR {Number(selected.totalAmount || 0).toLocaleString()}
              </span>
              <span className="gd-adm-dsum-note">
                {selected.paidAmount
                  ? `Paid NPR ${Number(selected.paidAmount).toLocaleString()}${
                      selected.paidAt ? ` · ${formatWhen(selected.paidAt)}` : ''
                    }`
                  : 'No payment collected yet'}
              </span>
            </div>

            <h3>People</h3>
            <dl className="gd-adm-kv">
              <div>
                <dt>Traveller</dt>
                <dd>
                  {selected.tourist?.name || '—'}
                  {selected.tourist?.email ? ` · ${selected.tourist.email}` : ''}
                </dd>
              </div>
              <div>
                <dt>Provider</dt>
                <dd>
                  {selected.provider?.name || '—'}
                  {selected.provider?.role ? ` · ${selected.provider.role}` : ''}
                </dd>
              </div>
            </dl>

            <h3>Schedule</h3>
            <dl className="gd-adm-kv">
              <div>
                <dt>Start</dt>
                <dd>{formatWhen(selected.startDate || selected.checkIn)}</dd>
              </div>
              <div>
                <dt>End</dt>
                <dd>{formatWhen(selected.endDate || selected.checkOut)}</dd>
              </div>
              <div>
                <dt>Created</dt>
                <dd>{formatWhen(selected.createdAt)}</dd>
              </div>
              {selected.meetingPoint ? (
                <div>
                  <dt>Meeting</dt>
                  <dd>{selected.meetingPoint}</dd>
                </div>
              ) : null}
            </dl>

            {(selected.refundStatus && selected.refundStatus !== 'none') ||
            selected.notes ? (
              <>
                <h3>Other</h3>
                <dl className="gd-adm-kv">
                  {selected.refundStatus && selected.refundStatus !== 'none' ? (
                    <div>
                      <dt>Refund</dt>
                      <dd>
                        <AdmBadge>{refundLabel(selected)}</AdmBadge>
                        {selected.refundAmount
                          ? ` NPR ${Number(selected.refundAmount).toLocaleString()}`
                          : ''}
                        {selected.refundedAt
                          ? ` · ${formatWhen(selected.refundedAt)}`
                          : ''}
                      </dd>
                    </div>
                  ) : null}
                  {selected.notes ? (
                    <div>
                      <dt>Notes</dt>
                      <dd>{selected.notes}</dd>
                    </div>
                  ) : null}
                </dl>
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
        tone={
          ['reject', 'cancel'].includes(confirm?.action) ? 'danger' : 'neutral'
        }
        onCancel={() => setConfirm(null)}
        onConfirm={runAction}
      />
    </AdmShell>
  )
}
