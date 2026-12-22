import { trackExampleLoad } from '../components/palette/examples/loading'

// communityQueueApi imports the Firebase app and the database library, so it is
// loaded when something reads or writes the queue, never with a page. Nothing is
// kept here, so a failed download is asked for again on the next call. A chunk that fails to download is counted like an
// example chunk: main.jsx then lets the failure through to the caller's catch
// instead of answering it with a stale-deploy reload.
export const loadCommunityQueue = () => trackExampleLoad(() => import('./communityQueueApi'))
