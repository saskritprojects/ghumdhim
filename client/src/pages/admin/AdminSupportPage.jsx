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

function ticketCode(t) {
  return t?.ticketNumber || `GD-${String(t?._id || '').slice(-4).toUpperCase()}`
}

function threadMessages(ticket) {
  if (!ticket) return []
  if (Array.isArray(ticket.replies) && ticket.replies.length) {
    return ticket.replies
  }
  const items = [
    {
      role: 'user',
      authorName: ticket.user?.name || 'User',
      body: ticket.message,
      attachments: ticket.attachments || [],
      createdAt: ticket.createdAt,
    },
  ]
  if (ticket.adminReply) {
    items.push({
      role: 'admin',
      authorName: 'Support team',
      body: ticket.adminReply,
      createdAt: ticket.updatedAt || ticket.resolvedAt || ticket.createdAt,
    })
  }
  return items
}

export default function AdminSupportPage() {
  const { token } = useAuth()
  const toast = useToast()
  const [status, setStatus] = useState('open')
  const [page, setPage] = useState(1)
  const [rows, setRows] = useState([])
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 })
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState(null)
  const [reply, setReply] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    const params = new URLSearchParams({ page: String(page), limit: '20' })
    if (status === 'open') params.set('status', 'active')
    else if (status) params.set('status', status)
    const { ok, data } = await apiFetch(`/api/admin/support?${params}`, {
      token,
    })
    setRows(ok ? data?.items || [] : [])
    setPagination(data?.pagination || { page: 1, pages: 1, total: 0 })
    setLoading(false)
  }, [token, page, status])

  useEffect(() => {
    load()
  }, [load])

  const save = async (nextStatus, { withReply = true } = {}) => {
    if (!selected) return
    setBusy(true)
    const body = {
      status: nextStatus || selected.status,
      priority: selected.priority,
    }
    if (withReply && reply.trim()) body.adminReply = reply.trim()

    const { ok, data } = await apiFetch(`/api/admin/support/${selected._id}`, {
      method: 'PATCH',
      token,
      body,
    })
    setBusy(false)
    if (!ok) {
      toast.error(data?.message || 'Update failed')
      return
    }
    toast.success(data?.message || 'Ticket updated')
    setSelected(data.ticket)
    setReply('')
    load()
  }

  const columns = useMemo(
    () => [
      {
        key: 'subject',
        label: 'Ticket',
        render: (r) => (
          <div>
            <div className="gd-adm-muted" style={{ padding: 0, fontWeight: 700 }}>
              {ticketCode(r)}
            </div>
            <strong>{r.subject}</strong>
            <div className="gd-adm-muted" style={{ padding: 0 }}>
              {r.user?.name || r.guestName || 'Guest'} ·{' '}
              {r.user?.email || r.guestEmail || 'no email'} · {r.category}
            </div>
          </div>
        ),
      },
      {
        key: 'priority',
        label: 'Priority',
        render: (r) => (
          <AdmBadge tone={r.priority === 'high' ? 'bad' : 'neutral'}>
            {r.priority}
          </AdmBadge>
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
        key: 'lastActivityAt',
        label: 'Updated',
        render: (r) => formatWhen(r.lastActivityAt || r.createdAt),
      },
    ],
    []
  )

  const messages = threadMessages(selected)

  return (
    <AdmShell>
      <AdmMast
        title="Support tickets"
        subtitle="WordPress-style helpdesk — reply in the ticket thread and update status"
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
            <option value="open">Open / in progress</option>
            <option value="in_progress">In progress</option>
            <option value="resolved">Resolved</option>
            <option value="closed">Closed</option>
            <option value="">All</option>
          </select>
        </AdmFilters>
        <AdmTable
          columns={columns}
          rows={rows}
          loading={loading}
          empty="No support tickets."
          onRowClick={(r) => {
            setSelected(r)
            setReply('')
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
        title={
          selected
            ? `${ticketCode(selected)} · ${selected.subject}`
            : 'Ticket'
        }
        onClose={() => setSelected(null)}
        wide
        footer={
          <>
            <button
              type="button"
              className="gd-adm-btn"
              disabled={busy || !reply.trim()}
              onClick={() => save('in_progress')}
            >
              Send reply
            </button>
            <button
              type="button"
              className="gd-adm-btn is-ghost"
              disabled={busy}
              onClick={() => save('resolved', { withReply: Boolean(reply.trim()) })}
            >
              Resolve
            </button>
            <button
              type="button"
              className="gd-adm-btn is-danger"
              disabled={busy}
              onClick={() => save('closed', { withReply: Boolean(reply.trim()) })}
            >
              Close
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
                <span>
                  {selected.priority} · {selected.category}
                </span>
              </div>
              <span className="gd-adm-dsum-note">
                {selected.user?.name || selected.guestName || 'Guest'} (
                {selected.user?.email || selected.guestEmail || 'no email'}) ·
                opened {formatWhen(selected.createdAt)}
              </span>
            </div>

            <div className="gd-adm-panel">
              <h2>Conversation</h2>
              <div className="gd-tk-thread gd-tk-thread--admin">
                {messages.map((r, idx) => (
                  <article
                    key={r._id || `${r.role}-${idx}`}
                    className={`gd-tk-bubble ${
                      r.role === 'admin' || r.role === 'system'
                        ? 'is-admin'
                        : 'is-user'
                    }`}
                  >
                    <header>
                      <strong>
                        {r.role === 'admin' || r.role === 'system'
                          ? r.authorName || 'Support team'
                          : r.authorName ||
                            selected.user?.name ||
                            selected.guestName ||
                            'User'}
                      </strong>
                      <span>{formatWhen(r.createdAt)}</span>
                    </header>
                    <p>{r.body}</p>
                    <TicketAttachmentList
                      items={
                        r.attachments?.length
                          ? r.attachments
                          : r.role === 'user'
                            ? selected.attachments
                            : []
                      }
                    />
                  </article>
                ))}
              </div>
            </div>

            <h3>Admin reply</h3>
            <div className="gd-adm-field">
              <textarea
                value={reply}
                onChange={(e) => setReply(e.target.value)}
                placeholder="Write a reply — it is added to the ticket thread"
              />
            </div>
          </div>
        ) : null}
      </AdmDrawer>
    </AdmShell>
  )
}
