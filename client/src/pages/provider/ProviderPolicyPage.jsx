import { PolicyForm } from '../../components/dashboard/ProviderShared'

export default function ProviderPolicyPage() {
  return (
    <PolicyForm
      endpoint="/api/provider/policy"
      title="Activity cancellation policy"
      pagePrefix="gd-prov-policy"
      editorPrefix="gd-prov-policy-edit"
    />
  )
}
