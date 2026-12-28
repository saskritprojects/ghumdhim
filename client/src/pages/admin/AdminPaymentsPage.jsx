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
} from '../../components/admin/AdminPrimitives'
import { paymentChipLabel, refundLabel } from '../../utils/paymentDisplay'
import { bookingDisplayName } from '../../utils/bookingDisplayName'

function money(value) {
  return `NPR ${Number(value || 0).toLocaleString()}`
}

function listingName(b) {
  return bookingDisplayName(b)
}

function payTone(status) {
  if (status === 'paid') return 'good'
  if (status === 'failed') return 'bad'
  if (status === 'refunded') return 'neutral'
  return 'warn'
}

export default function AdminPaymentsPage() {
  const { token } = useAuth()
  const toast = useToast()
  const [paymentStatus, setPaymentStatus] = useState('')
  const [refundStatus, setRefundStatus] = useState('')
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)
  const [rows, setRows] = useState([])
  const [summary, setSummary] = useState(null)
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 })
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState(null)
  const [attempts, setAttempts] = useState([])
  const [confirm, setConfirm] = useState(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    const params = new URLSearchParams({ page: String(page), limit: '20' })
    if (paymentStatus) params.set('paymentStatus', paymentStatus)
    if (refundStatus) params.set('refundStatus', refundStatus)
    if (q.trim()) params.set('q', q.trim())
    const { ok, data } = await apiFetch(`/api/admin/payments?${params}`, {
      token,
    })
    setRows(ok ? data?.items || [] : [])
    setSummary(ok ? data?.summary || null : null)
    setPagination(data?.pagination || { page: 1, pages: 1, total: 0 })
    setLoading(false)
  }, [token, page, paymentStatus, refundStatus, q])

  useEffect(() => {
    load()
  }, [load])

  const openDetail = async (row) => {
    const id = row._id || row.id
    const { ok, data } = await apiFetch(`/api/admin/payments/${id}`, { token })
    if (!ok) {
      toast.error(data?.message || 'Could not load payment')
      return
    }
    setSelected(data.booking)
    setAttempts(data.attempts || [])
  }

  const runAction = async () => {
    if (!confirm || !selected) return
    setBusy(true)
    const id = selected._id
    const path =
      confirm.action === 'refund'
        ? `/api/bookings/${id}/refund/process`
        : `/api/admin/payments/${id}/reconcile`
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
        key: 'paymentStatus',
        label: 'Payment',
        render: (r) => (
          <AdmBadge tone={payTone(r.paymentStatus)}>
            {paymentChipLabel(r)}
          </AdmBadge>
        ),
      },
      {
        key: 'refundStatus',
        label: 'Refund',
        render: (r) =>
          r.refundAmount
            ? `${refundLabel(r)} · ${money(r.refundAmount)}`
            : refundLabel(r),
      },
      {
        key: 'amount',
        label: 'Amount',
        render: (r) =>
          r.paymentStatus === 'paid' || r.paymentStatus === 'refunded'
            ? money(r.paidAmount || r.totalAmount)
            : money(r.totalAmount),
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
        title="Payments"
        subtitle="Khalti payments, refunds, and reconciliation across all bookings."
      />

      <div className="gd-adm-body">
      <div className="gd-adm-kpi-row">
        <article>
          <span>Paid volume</span>
          <strong>{money(summary?.paidAmount || 0)}</strong>
        </article>
        <article>
          <span>Paid bookings</span>
          <strong>{summary?.paid || 0}</strong>
        </article>
        <article>
          <span>Unpaid / failed</span>
          <strong>{(summary?.unpaid || 0) + (summary?.failed || 0)}</strong>
        </article>
        <article>
          <span>Refund pending</span>
          <strong>{summary?.refundPending || 0}</strong>
        </article>
      </div>

      <AdmFilters>
        <label>
          Payment
          <select
            value={paymentStatus}
            onChange={(e) => {
              setPage(1)
              setPaymentStatus(e.target.value)
            }}
          >
            <option value="">All</option>
            <option value="unpaid">Unpaid</option>
            <option value="initiated">Initiated</option>
            <option value="paid">Paid</option>
            <option value="failed">Failed</option>
            <option value="refunded">Refunded</option>
          </select>
        </label>
        <label>
          Refund
          <select
            value={refundStatus}
            onChange={(e) => {
              setPage(1)
              setRefundStatus(e.target.value)
            }}
          >
            <option value="">All</option>
            <option value="pending">Pending</option>
            <option value="processed">Processed</option>
            <option value="not_applicable">Not applicable</option>
          </select>
        </label>
        <label>
          Search
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onBlur={() => setPage(1)}
            placeholder="Title or invoice"
          />
        </label>
      </AdmFilters>

      <AdmTable
        columns={columns}
        rows={rows}
        loading={loading}
        empty="No payments match these filters."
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
        onClose={() => setSelected(null)}
        title={selected ? listingName(selected) : 'Payment'}
      >
        {selected ? (
          <div className="gd-adm-detail">
            <div className="gd-adm-dsum">
              <div className="gd-adm-dchips">
                <AdmBadge tone={payTone(selected.paymentStatus)}>
                  {selected.paymentStatus}
                </AdmBadge>
                <span>
                  {selected.type} · {selected.status}
                </span>
              </div>
              <span className="gd-adm-dsum-value">
                {money(selected.totalAmount)}
              </span>
              <span className="gd-adm-dsum-note">
                {selected.paidAmount
                  ? `Paid ${money(selected.paidAmount)}${
                      selected.paidAt ? ` · ${formatWhen(selected.paidAt)}` : ''
                    }`
                  : 'Nothing collected yet'}
              </span>
            </div>

            <h3>Parties</h3>
            <dl className="gd-adm-kv">
              <div>
                <dt>Tourist</dt>
                <dd>
                  {selected.tourist?.name || '—'}
                  {selected.tourist?.email ? ` · ${selected.tourist.email}` : ''}
                </dd>
              </div>
              <div>
                <dt>Provider</dt>
                <dd>{selected.provider?.name || '—'}</dd>
              </div>
              <div>
                <dt>Invoice</dt>
                <dd>{selected.invoiceNumber || '—'}</dd>
              </div>
              <div>
                <dt>Refund</dt>
                <dd>
                  {refundLabel(selected)}
                  {selected.refundAmount
                    ? ` · ${money(selected.refundAmount)}`
                    : ''}
                  {selected.refundedAt
                    ? ` · ${formatWhen(selected.refundedAt)}`
                    : ''}
                </dd>
              </div>
            </dl>

            <h3>Attempts</h3>
            {attempts.length ? (
              <ul className="gd-adm-attempt-list">
                {attempts.map((attempt) => (
                  <li key={attempt._id}>
                    <strong>{attempt.status}</strong>
                    <span>
                      {money(attempt.amount)} · {attempt.gatewayStatus || '—'}
                    </span>
                    <span>
                      {attempt.referenceCode || attempt.pidx || attempt.transactionUuid}
                    </span>
                    <span>{formatWhen(attempt.createdAt)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="gd-adm-muted">No payment attempts yet.</p>
            )}

            <div className="gd-adm-actions">
              <button
                type="button"
                onClick={() =>
                  setConfirm({
                    action: 'reconcile',
                    title: 'Reconcile with Khalti?',
                    message:
                      'Looks up the latest attempt on Khalti and updates booking payment state.',
                  })
                }
              >
                Reconcile
              </button>
              {selected.refundStatus === 'pending' ? (
                <button
                  type="button"
                  className="is-danger"
                  onClick={() =>
                    setConfirm({
                      action: 'refund',
                      title: 'Process refund via Khalti?',
                      message: `This will refund ${money(
                        selected.refundAmount || selected.paidAmount
                      )} through Khalti.`,
                    })
                  }
                >
                  Process refund
                </button>
              ) : null}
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
        tone={confirm?.action === 'refund' ? 'danger' : 'neutral'}
        onCancel={() => setConfirm(null)}
        onConfirm={runAction}
      />
    </AdmShell>
  )
}
