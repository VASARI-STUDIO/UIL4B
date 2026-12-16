import { useAuth } from '../../contexts/AuthContext'

// "Free account" after the name of a button whose file needs one, so a
// signed-out visitor is told before the sign-up prompt opens. It reads the same
// `user` that useExportGate checks, so the label and the gate cannot disagree,
// and it draws nothing once signed in. Its text is part of the button's name.
export default function AccountHint() {
  const { user } = useAuth()
  if (user) return null
  return <span className="acct-hint"> · Free account</span>
}
