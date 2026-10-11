import { useEffect, useState } from 'react'
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  ReceiptText,
  RotateCcw,
} from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { apiFetch, downloadAuthenticatedFile } from '../../utils/api'
import { useToast } from '../../context/ToastContext'
import { buildInvoiceViewModel, money } from '../../utils/invoiceViewModel'

export default function BookingInvoicePage() {
  const { id } = useParams()
  const { token } = useAuth()
  const toast = useToast()
  const [booking, setBooking] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const downloadPdf = async () => {
    try {
      await downloadAuthenticatedFile(`/api/bookings/${id}/invoice.pdf`, {
        token,
        filename: `${booking?.invoiceNumber || `booking-${id}`}.pdf`,
      })
    } catch (err) {
      toast.error(err.message || 'Could not download invoice')
    }
  }

  useEffect(() => {
    let active = true
    apiFetch(`/api/bookings/${id}`, { token }).then(({ ok, data }) => {
      if (!active) return
      if (ok) setBooking(data.booking)
      else setError(data?.message || 'Could not load invoice')
      setLoading(false)
    })
    return () => {
      active = false
    }
  }, [id, token])

  if (loading) {
    return <div className="gd-invoice-state">Preparing invoice…</div>
  }

  if (error || !booking) {
    return (
      <div className="gd-invoice-state">
        <ReceiptText />
        <h1>Invoice unavailable</h1>
        <p>{error || 'This booking could not be found.'}</p>
        <Link to="/tourist/bookings">Back to bookings</Link>
      </div>
    )
  }

  const view = buildInvoiceViewModel(booking)
  const stateTone =
    view.stateTone === 'refunded'
      ? 'is-refunded'
      : view.stateTone === 'paid'
        ? 'is-paid'
        : 'is-unpaid'

  return (
    <div className="gd-invoice-page">
      <div className="gd-invoice-toolbar">
        <Link to="/tourist/bookings">
          <ArrowLeft size={16} /> Bookings
        </Link>
        <button type="button" onClick={downloadPdf}>
          <Download size={16} /> Download PDF
        </button>
      </div>

      <article className="gd-invoice-sheet">
        <header className="gd-invoice-head">
          <div>
            <span className="gd-invoice-brand">GhumDhim</span>
            <p>{view.brandTagline}</p>
          </div>
          <div className="gd-invoice-title">
            <span>{view.documentTitle}</span>
            <h1>{view.invoiceNumber}</h1>
            <p>{view.issuedLabel}</p>
          </div>
        </header>

        <section className="gd-invoice-status">
          <div className={`gd-invoice-pay-state ${stateTone}`}>
            {view.refunded ? (
              <RotateCcw size={20} />
            ) : view.paid ? (
              <CheckCircle2 size={20} />
            ) : (
              <ReceiptText size={20} />
            )}
            <div>
              <strong>{view.stateTitle}</strong>
              <span>{view.stateDetail}</span>
            </div>
          </div>
          <div className="gd-invoice-total">
            <span>{view.totalLabel}</span>
            <strong>{money(view.totalValue)}</strong>
          </div>
        </section>

        <section className="gd-invoice-parties">
          <div>
            <span>Billed to</span>
            <strong>{view.touristName}</strong>
            <p>{view.touristEmail}</p>
            <p>{view.touristPhone}</p>
          </div>
          <div>
            <span>Booking details</span>
            <strong>{view.serviceName}</strong>
            <p>{view.dates}</p>
            <p>
              {view.typeLabel} · {view.party}
            </p>
          </div>
        </section>

        <section className="gd-invoice-lines">
          <div className="gd-invoice-line-head">
            <span>Description</span>
            <span>Qty</span>
            <span>Amount</span>
          </div>
          <div className="gd-invoice-line">
            <div>
              <strong>{view.serviceName}</strong>
              <p>{view.dates}</p>
              {view.offerLine ? <p>{view.offerLine}</p> : null}
            </div>
            <span>1</span>
            <strong>{money(view.totalAmount)}</strong>
          </div>
        </section>

        <section className="gd-invoice-summary">
          <div>
            <span>Booking status</span>
            <strong>{view.statusLabel}</strong>
          </div>
          <dl>
            <div>
              <dt>Subtotal</dt>
              <dd>{money(view.totalAmount)}</dd>
            </div>
            <div>
              <dt>Fees & taxes</dt>
              <dd>Included</dd>
            </div>
            <div className="gd-invoice-grand">
              <dt>Total</dt>
              <dd>{money(view.totalAmount)}</dd>
            </div>
            {view.settled ? (
              <div>
                <dt>Paid via Khalti</dt>
                <dd>{money(view.chargedAmount)}</dd>
              </div>
            ) : null}
            {view.refunded || view.refundPending ? (
              <div>
                <dt>{view.refundPending ? 'Refund in progress' : 'Refunded'}</dt>
                <dd>-{money(view.refundAmount)}</dd>
              </div>
            ) : null}
            {view.settled ? (
              <div className="gd-invoice-settled">
                <dt>Balance due</dt>
                <dd>{money(view.balanceDue)}</dd>
              </div>
            ) : null}
          </dl>
        </section>

        <footer className="gd-invoice-foot">
          <p>{view.footerThankYou}</p>
          <span>{view.footerNote}</span>
        </footer>
      </article>
    </div>
  )
}
