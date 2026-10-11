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

export default function AdminContactsPage() {
  const { token } = useAuth()
  const toast = useToast()
  const [status, setStatus] = useState('new')
  const [q, setQ] = useState('')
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
    if (status) params.set('status', status)
    if (q.trim()) params.set('q', q.trim())
    const { ok, data } = await apiFetch(`/api/admin/contacts?${params}`, {
      token,
    })
    setRows(ok ? data?.items || [] : [])
    setPagination(data?.pagination || { page: 1, pages: 1, total: 0 })
    setLoading(false)
  }, [token, page, status, q])

  useEffect(() => {
    load()
  }, [load])

  const open = async (row) => {
    setSelected(row)
    setReply(row.adminReply || '')
    if (row.status === 'new') {
      const { ok, data } = await apiFetch(`/api/admin/contacts/${row._id}`, {
        method: 'PATCH',
        token,
        body: { markRead: true, status: 'read' },
      })
      if (ok) {
        setSelected(data.contact)
        load()
      }
    }
  }

  const save = async (nextStatus) => {
    if (!selected) return
    setBusy(true)
    const { ok, data } = await apiFetch(`/api/admin/contacts/${selected._id}`, {
      method: 'PATCH',
      token,
      body: {
        status: nextStatus,
        adminReply: reply,
      },
    })
    setBusy(false)
    if (!ok) {
      toast.error(data?.message || 'Update failed')
      return
    }
    toast.success(data?.message || 'Contact updated')
    setSelected(data.contact)
    load()
  }

  const columns = useMemo(
    () => [
      {
        key: 'subject',
        label: 'Message',
        render: (r) => (
          <div>
            <strong>{r.subject}</strong>
            <div className="gd-adm-muted" style={{ padding: 0 }}>
              {r.name} · {r.email}
            </div>
          </div>
        ),
      },
      { key: 'category', label: 'Category' },
      {
        key: 'status',
        label: 'Status',
        render: (r) => (
          <AdmBadge tone={toneForStatus(r.status)}>{r.status}</AdmBadge>
        ),
      },
      {
        key: 'createdAt',
        label: 'Received',
        render: (r) => formatWhen(r.createdAt),
      },
    ],
    []
  )

  return (
    <AdmShell>
      <AdmMast
        title="Contact messages"
        subtitle="Public contact form inbox with reply tracking and archive"
      />
      <div className="gd-adm-body">
        <AdmFilters>
          <input
            value={q}
            onChange={(e) => {
              setPage(1)
              setQ(e.target.value)
            }}
            placeholder="Search name, email, subject…"
          />
          <select
            value={status}
            onChange={(e) => {
              setPage(1)
              setStatus(e.target.value)
            }}
          >
            <option value="new">New</option>
            <option value="read">Read</option>
            <option value="replied">Replied</option>
            <option value="archived">Archived</option>
            <option value="">All</option>
          </select>
        </AdmFilters>
        <AdmTable
          columns={columns}
          rows={rows}
          loading={loading}
          empty="No contact messages."
          onRowClick={open}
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
        title={selected?.subject || 'Message'}
        onClose={() => setSelected(null)}
        wide
        footer={
          <>
            <button
              type="button"
              className="gd-adm-btn"
              disabled={busy || !reply.trim()}
              onClick={() => save('replied')}
            >
              Save reply
            </button>
            <button
              type="button"
              className="gd-adm-btn is-ghost"
              disabled={busy}
              onClick={() => save('archived')}
            >
              Archive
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
                <span>{selected.category}</span>
              </div>
              <span className="gd-adm-dsum-note">
                From {selected.name} &lt;{selected.email}&gt; ·{' '}
                {formatWhen(selected.createdAt)}
              </span>
            </div>
            <div className="gd-adm-panel">
              <h2>Message</h2>
              <p>{selected.message}</p>
            </div>
            <h3>Admin response notes</h3>
            <div className="gd-adm-field">
              <textarea
                value={reply}
                onChange={(e) => setReply(e.target.value)}
                placeholder="Internal reply / follow-up notes"
              />
            </div>
          </div>
        ) : null}
      </AdmDrawer>
    </AdmShell>
  )
}
