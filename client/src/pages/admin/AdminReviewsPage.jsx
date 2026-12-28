import { useCallback, useEffect, useMemo, useState } from 'react'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { apiFetch } from '../../utils/api'
import ReviewAuthor from '../../components/reviews/ReviewAuthor'
import {
  AdmShell,
  AdmMast,
  AdmFilters,
  AdmTable,
  AdmPager,
  AdmDrawer,
  AdmConfirm,
  formatWhen,
} from '../../components/admin/AdminPrimitives'

export default function AdminReviewsPage() {
  const { token } = useAuth()
  const toast = useToast()
  const [targetType, setTargetType] = useState('')
  const [page, setPage] = useState(1)
  const [rows, setRows] = useState([])
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 })
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState(null)
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    const params = new URLSearchParams({ page: String(page), limit: '20' })
    if (targetType) params.set('targetType', targetType)
    const { ok, data } = await apiFetch(`/api/admin/reviews?${params}`, {
      token,
    })
    setRows(ok ? data?.items || [] : [])
    setPagination(data?.pagination || { page: 1, pages: 1, total: 0 })
    setLoading(false)
  }, [token, page, targetType])

  useEffect(() => {
    load()
  }, [load])

  const remove = async () => {
    setBusy(true)
    const id = selected._id || selected.id
    const { ok, data } = await apiFetch(`/api/admin/reviews/${id}`, {
      method: 'DELETE',
      token,
    })
    setBusy(false)
    setConfirm(false)
    if (!ok) {
      toast.error(data?.message || 'Delete failed')
      return
    }
    toast.success('Review removed')
    setSelected(null)
    load()
  }

  const columns = useMemo(
    () => [
      {
        key: 'tourist',
        label: 'Reviewer',
        render: (r) => (
          <ReviewAuthor
            review={r}
            linkToProfile
            showDate={false}
            size="sm"
          />
        ),
      },
      {
        key: 'targetType',
        label: 'Target',
        render: (r) => `${r.targetType} · ${String(r.targetId).slice(-6)}`,
      },
      {
        key: 'rating',
        label: 'Rating',
        render: (r) => `${r.rating ?? '—'}★`,
      },
      {
        key: 'comment',
        label: 'Comment',
        render: (r) => (
          <span className="line-clamp-2">
            {r.comment || r.text || 'No comment'}
          </span>
        ),
      },
      {
        key: 'createdAt',
        label: 'When',
        render: (r) => formatWhen(r.createdAt),
      },
    ],
    []
  )

  return (
    <AdmShell>
      <AdmMast
        title="Reviews"
        subtitle="Moderate traveller reviews and keep listing ratings accurate"
      />
      <div className="gd-adm-body">
        <AdmFilters>
          <select
            value={targetType}
            onChange={(e) => {
              setPage(1)
              setTargetType(e.target.value)
            }}
          >
            <option value="">All targets</option>
            {['hotel', 'guide', 'activity', 'destination'].map((t) => (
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
          empty="No reviews yet."
          onRowClick={setSelected}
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
        title="Review detail"
        onClose={() => setSelected(null)}
        footer={
          <button
            type="button"
            className="gd-adm-btn is-danger"
            onClick={() => setConfirm(true)}
          >
            Remove review
          </button>
        }
      >
        {selected ? (
          <div className="gd-adm-detail">
            <div className="gd-adm-dsum">
              <div className="gd-adm-dchips">
                <span>{selected.targetType}</span>
              </div>
              <span className="gd-adm-dsum-value">{selected.rating}★</span>
              <div className="mt-2">
                <ReviewAuthor
                  review={selected}
                  linkToProfile
                  size="sm"
                />
              </div>
            </div>
            <div className="gd-adm-panel">
              <h2>Comment</h2>
              <p>{selected.comment || selected.text || 'No comment'}</p>
            </div>
          </div>
        ) : null}
      </AdmDrawer>

      <AdmConfirm
        open={confirm}
        title="Remove this review?"
        message="Listing rating averages will be recomputed automatically."
        confirmLabel="Remove"
        loading={busy}
        onCancel={() => setConfirm(false)}
        onConfirm={remove}
      />
    </AdmShell>
  )
}
