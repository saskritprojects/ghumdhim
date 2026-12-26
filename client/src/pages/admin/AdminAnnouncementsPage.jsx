import { useCallback, useEffect, useMemo, useState } from 'react'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { apiFetch } from '../../utils/api'
import GenerateListingCopyButton from '../../components/ui/GenerateListingCopyButton'
import { ROLE_LABELS } from '../../utils/roles'
import {
  AdmShell,
  AdmTable,
  AdmPager,
  AdmBadge,
  formatWhen,
  toneForStatus,
} from '../../components/admin/AdminPrimitives'

const ROLE_OPTS = ['tourist', 'hotel', 'guide', 'activity']

export default function AdminAnnouncementsPage() {
  const { token } = useAuth()
  const toast = useToast()
  const [page, setPage] = useState(1)
  const [rows, setRows] = useState([])
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 })
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [form, setForm] = useState({
    title: '',
    message: '',
    link: '',
    roles: [],
    sendEmail: false,
  })

  const load = useCallback(async () => {
    setLoading(true)
    const { ok, data } = await apiFetch(
      `/api/admin/announcements?page=${page}&limit=20`,
      { token }
    )
    setRows(ok ? data?.items || [] : [])
    setPagination(data?.pagination || { page: 1, pages: 1, total: 0 })
    setLoading(false)
  }, [token, page])

  useEffect(() => {
    load()
  }, [load])

  const toggleRole = (role) => {
    setForm((prev) => ({
      ...prev,
      roles: prev.roles.includes(role)
        ? prev.roles.filter((r) => r !== role)
        : [...prev.roles, role],
    }))
  }

  const send = async (e) => {
    e.preventDefault()
    if (!form.title.trim() || !form.message.trim()) {
      toast.error('Title and message are required')
      return
    }
    setBusy(true)
    const { ok, data } = await apiFetch('/api/admin/announcements', {
      method: 'POST',
      token,
      body: form,
    })
    setBusy(false)
    if (!ok) {
      toast.error(data?.message || 'Could not send')
      return
    }
    toast.success(data?.message || 'Announcement sent')
    setForm({ title: '', message: '', link: '', roles: [], sendEmail: false })
    load()
  }

  const deactivate = async (id) => {
    const { ok, data } = await apiFetch(`/api/admin/announcements/${id}`, {
      method: 'PATCH',
      token,
      body: { status: 'inactive' },
    })
    if (!ok) {
      toast.error(data?.message || 'Update failed')
      return
    }
    toast.success('Announcement deactivated')
    load()
  }

  const columns = useMemo(
    () => [
      {
        key: 'title',
        label: 'Announcement',
        render: (r) => (
          <div>
            <strong>{r.title}</strong>
            <div className="gd-adm-muted" style={{ padding: 0 }}>
              {(r.roles || []).length
                ? r.roles.map((x) => ROLE_LABELS[x] || x).join(', ')
                : 'Everyone'}{' '}
              · {r.audienceCount || 0} recipients
              {r.sendEmail ? ` · emailed ${r.emailedCount || 0}` : ' · in-app only'}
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
        label: 'Sent',
        render: (r) => formatWhen(r.createdAt),
      },
      {
        key: 'actions',
        label: '',
        stopRowClick: true,
        render: (r) =>
          r.status === 'active' ? (
            <button
              type="button"
              className="gd-adm-btn is-ghost"
              onClick={() => deactivate(r._id)}
            >
              Deactivate
            </button>
          ) : (
            '—'
          ),
      },
    ],
    []
  )

  return (
    <AdmShell>
      <div className="gd-adm-body">
        <div className="gd-adm-grid cols-2">
          <form className="gd-adm-panel" onSubmit={send}>
            <h2>Compose</h2>
            <div className="gd-adm-field">
              <label>Title</label>
              <input
                value={form.title}
                onChange={(e) =>
                  setForm((p) => ({ ...p, title: e.target.value }))
                }
                required
              />
            </div>
            <div className="gd-adm-field">
              <label>Message</label>
              <div className="gd-ai-gen-row">
                <GenerateListingCopyButton
                  entityType="announcement"
                  fields={['message']}
                  getDraft={() => ({
                    title: form.title,
                    message: form.message,
                    link: form.link,
                    roles: form.roles,
                  })}
                  onApply={(copy) =>
                    setForm((prev) => ({
                      ...prev,
                      ...(copy.message != null ? { message: copy.message } : {}),
                    }))
                  }
                />
              </div>
              <textarea
                value={form.message}
                onChange={(e) =>
                  setForm((p) => ({ ...p, message: e.target.value }))
                }
                required
              />
            </div>
            <div className="gd-adm-field">
              <label>Optional link</label>
              <input
                value={form.link}
                onChange={(e) =>
                  setForm((p) => ({ ...p, link: e.target.value }))
                }
                placeholder="/tourist or https://…"
              />
            </div>
            <div className="gd-adm-field">
              <label>Target roles (empty = everyone)</label>
              <div className="gd-adm-actions">
                {ROLE_OPTS.map((role) => (
                  <button
                    key={role}
                    type="button"
                    className={`gd-adm-btn ${
                      form.roles.includes(role) ? '' : 'is-ghost'
                    }`}
                    onClick={() => toggleRole(role)}
                  >
                    {ROLE_LABELS[role]}
                  </button>
                ))}
              </div>
            </div>
            <div className="gd-adm-announce-mail">
              <span>Email</span>
              <button
                type="button"
                className={`gd-adm-announce-mail-btn${
                  form.sendEmail ? ' is-on' : ''
                }`}
                onClick={() =>
                  setForm((p) => ({ ...p, sendEmail: !p.sendEmail }))
                }
              >
                {form.sendEmail ? 'On' : 'Off'}
              </button>
              <p>
                {form.sendEmail
                  ? 'Users will also receive this announcement by email.'
                  : 'Users will see this announcement in the web app only.'}
              </p>
            </div>
            <button type="submit" className="gd-adm-btn" disabled={busy}>
              {busy ? 'Sending…' : 'Send announcement'}
            </button>
          </form>

          <section className="gd-adm-panel">
            <h2>History</h2>
            <AdmTable
              columns={columns}
              rows={rows}
              loading={loading}
              empty="No announcements yet."
            />
            <AdmPager
              page={pagination.page}
              pages={pagination.pages}
              total={pagination.total}
              onChange={setPage}
            />
          </section>
        </div>
      </div>
    </AdmShell>
  )
}
