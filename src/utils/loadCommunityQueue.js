import { trackExampleLoad } from '../components/palette/examples/loading'

// communityQueueApi imports the Firebase app, so it is loaded when a submission
// is sent, not with the page. A chunk that fails to download is counted like an
// example chunk: main.jsx then lets the failure through to the caller's catch
// instead of answering it with a stale-deploy reload.
export const loadCommunityQueue = () => trackExampleLoad(() => import('./communityQueueApi'))
