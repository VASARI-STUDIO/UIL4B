import { useEffect } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import ProjectMissing from '../edge/ProjectMissing'
import EdgeScreen, { EdgePill } from '../edge/EdgeScreen'
import { holdPageTitle } from '../../utils/pageTitle'

// Where a project link goes when it cannot open. Signed out, to sign-in with the
// link as the resume target, which LoginPage hands on to once they are in. For the
// export link that step first says what is needed and why, so the sign-in is not a
// surprise (`exporting`). Signed in, the page stays at the same address and says the
// project is not in the account, with the way back to the workspace. The page is the
// same whether the project was deleted or belongs to someone else, so it does not
// reveal which.

// `quiet` is for a page that is leaving on its own account (a sign-out, a delete):
// it goes to the workspace with nothing said.
export default function ProjectLinkGone({ quiet = false, exporting = false }) {
  const { user, loading } = useAuth()
  const location = useLocation()
  const signedOut = !user && !loading
  const from = location.pathname + location.search

  if (signedOut && !quiet && exporting) return <ExportNeedsLogin from={from} />
  if (signedOut && !quiet) return <Navigate to="/login" state={{ from }} replace />
  if (quiet || signedOut) return <Navigate to="/projects" replace />
  return <ProjectMissing />
}

// Signed out on a project's export link. The log-in button carries the link, so the person returns to the export page.
function ExportNeedsLogin({ from }) {
  useEffect(() => holdPageTitle('Log in to export | UI L4B'), [])
  return (
    <EdgeScreen
      art="calm"
      soft
      title="Log in to export this kit"
      body="This project is saved to an account, so log in to open it and export its kit."
      actions={<EdgePill to="/login" state={{ from }} go>Log in</EdgePill>}
      trail={[
        { to: '/', label: 'Back to the homepage' },
        { to: '/learn/help', label: 'Help centre' },
      ]}
    />
  )
}
