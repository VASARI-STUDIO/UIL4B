// The /tools intro: one sentence for the page and for the HTML served before the app loads.
import { TOOL_COUNT, numberWord } from '../config/planFacts.js'

const count = numberWord(TOOL_COUNT)
export const TOOLS_LEAD = `${count.charAt(0).toUpperCase()}${count.slice(1)} tools for colour, type, icons and images. Most open without an account. Alt Text asks you to sign in because it uses AI.`
