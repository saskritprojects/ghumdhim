import { Headset } from 'lucide-react'
import Container from '../ui/Container'
import Button from '../ui/Button'

export default function GuidesContactBanner() {
  return (
    <section className="bg-surface pb-gd-12 pt-gd-4">
      <Container wide>
        <div className="flex flex-col items-start gap-gd-5 overflow-hidden rounded-gd-xl border border-line bg-[#eef4f8] p-gd-6 sm:flex-row sm:items-center sm:justify-between sm:p-gd-8">
          <div className="max-w-2xl">
            <p className="gd-h4 text-ink">
              Have questions or need help finding the right guide?
            </p>
            <p className="gd-body-sm mt-1 text-muted">
              Our travel experts are here to help you 24/7.
            </p>
          </div>
          <Button to="/contact" className="shrink-0">
            <Headset className="h-4 w-4" />
            Contact Our Team
          </Button>
        </div>
      </Container>
    </section>
  )
}
