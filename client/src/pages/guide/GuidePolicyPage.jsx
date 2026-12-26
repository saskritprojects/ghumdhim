import { PolicyForm } from '../../components/dashboard/ProviderShared'

export default function GuidePolicyPage() {
  return (
    <PolicyForm
      endpoint="/api/guide/policy"
      title="Guide cancellation policy"
      pagePrefix="gd-guide-policy"
      editorPrefix="gd-guide-policy-edit"
    />
  )
}
