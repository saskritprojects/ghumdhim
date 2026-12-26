import { useEffect, useState } from 'react'
import { ArrowLeft, Download, Mail, Phone, ReceiptText } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { apiFetch, downloadAuthenticatedFile } from '../../utils/api'
import { useToast } from '../../context/ToastContext'
import { buildInvoiceViewModel, money } from '../../utils/invoiceViewModel'
import { bookingDisplayName } from '../../utils/bookingDisplayName'
import { hasInvoice } from '../../utils/paymentDisplay'

function DetailCard({ title, rows }) {
  return (
    <section className="gd-bk-inv-card">
      <h2>{title}</h2>
      <dl>
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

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
        filename: `${bookingDisplayName(booking || {})} — ${
          booking?.invoiceNumber || `booking-${id}`
        }.pdf`,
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
    return <div className="gd-bk-inv-state">Preparing invoice…</div>
  }

  if (error || !booking) {
    return (
      <div className="gd-bk-inv-state">
        <ReceiptText />
        <h1>Invoice unavailable</h1>
        <p>{error || 'This booking could not be found.'}</p>
        <Link to="/tourist/bookings">Back to bookings</Link>
      </div>
    )
  }

  if (!hasInvoice(booking)) {
    return (
      <div className="gd-bk-inv-state">
        <ReceiptText />
        <h1>Invoice unavailable</h1>
        <p>The invoice is generated after the booking is paid.</p>
        <Link to="/tourist/bookings">Back to bookings</Link>
      </div>
    )
  }

  const view = buildInvoiceViewModel(booking)

  return (
    <div className="gd-bk-inv-page">
      <div className="gd-bk-inv-toolbar">
        <Link to="/tourist/bookings">
          <ArrowLeft size={16} /> Bookings
        </Link>
        <button type="button" onClick={downloadPdf}>
          <Download size={16} /> Download PDF
        </button>
      </div>

      <article className="gd-bk-inv-sheet">
        <header className="gd-bk-inv-head">
          <div>
            <h1>INVOICE</h1>
            <p>{view.invoiceKindTitle}</p>
          </div>
          <dl className="gd-bk-inv-meta">
            <div>
              <dt>Invoice No.:</dt>
              <dd>{view.invoiceNumber}</dd>
            </div>
            <div>
              <dt>Issue Date:</dt>
              <dd>{view.issuedLabel}</dd>
            </div>
          </dl>
        </header>

        <div className="gd-bk-inv-cards">
          <DetailCard title="Guest Details" rows={view.guestRows} />
          <DetailCard title="Booking Details" rows={view.bookingRows} />
        </div>

        <section className="gd-bk-inv-table-wrap">
          <table className="gd-bk-inv-table">
            <thead>
              <tr>
                <th>S.N.</th>
                <th>Description</th>
                <th>Qty</th>
                <th>Unit Price (NPR)</th>
                <th>Amount (NPR)</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>1</td>
                <td>
                  {view.lineDescription}
                  {view.offerLine ? <small>{view.offerLine}</small> : null}
                </td>
                <td>{view.lineQty}</td>
                <td>{view.unitPriceLabel}</td>
                <td>{view.amountLabel}</td>
              </tr>
            </tbody>
          </table>
          <div className="gd-bk-inv-totals">
            <div>
              <span>Subtotal</span>
              <strong>{money(view.totalAmount)}</strong>
            </div>
            <div>
              <span>Fees & Taxes</span>
              <strong>Included</strong>
            </div>
            <div className="gd-bk-inv-grand">
              <span>Total</span>
              <strong>{money(view.totalAmount)}</strong>
            </div>
          </div>
        </section>

        <div className="gd-bk-inv-bottom">
          <section className="gd-bk-inv-card">
            <h2>Payment Information</h2>
            <dl>
              <div>
                <dt>Payment Status</dt>
                <dd className={`gd-bk-inv-pay is-${view.paymentStatusTone}`}>
                  {view.paymentStatusLabel}
                </dd>
              </div>
              <div>
                <dt>Payment Method</dt>
                <dd>{view.paymentMethodLabel}</dd>
              </div>
              <div>
                <dt>Payment Date</dt>
                <dd>{view.paymentDateLabel}</dd>
              </div>
            </dl>
          </section>

          <section className="gd-bk-inv-thanks">
            <h2>{view.thankYouTitle}</h2>
            <p>{view.thankYouNote}</p>
            <i />
            <span>For any queries, contact our support team.</span>
            <div>
              <a href={`tel:${view.supportPhone}`}>
                <Phone size={14} /> {view.supportPhone}
              </a>
              <a href={`mailto:${view.supportEmail}`}>
                <Mail size={14} /> {view.supportEmail}
              </a>
            </div>
          </section>
        </div>

        <footer className="gd-bk-inv-terms">
          <h2>Terms & Conditions:</h2>
          <ol>
            {view.terms.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ol>
          <p>{view.footerNote}</p>
        </footer>
      </article>
    </div>
  )
}
