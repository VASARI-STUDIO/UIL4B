import { useAuth } from '../../contexts/AuthContext'

// "Free account" after the name of a button whose file needs one, so a
// signed-out visitor is told before the sign-up prompt opens. It reads the same
// `user` that useExportGate checks, so the label and the gate cannot disagree,
// and it draws nothing once signed in or while the account is still loading.
// Sighted users see the short label; assistive tech hears the full phrase.
export default function AccountHint() {
  const { user, loading } = useAuth()
  if (user || loading) return null
  return <><span className="acct-hint" aria-hidden="true"><span className="acct-hint-dot"> · </span>Free account</span><span className="sr-only">, needs a free account</span></>
}
