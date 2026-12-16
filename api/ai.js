import { adminDb, adminAuth, credentialProblem, FieldValueIncrement } from './_lib/firebase-admin.js'
import { planForUser, dailyLimitFor, monthlyLimitFor, modelFor } from './_lib/plans.js'
import { requireAdmin } from './_lib/admin.js'
import { emailGateBody } from './_lib/emailGate.js'
import { serveUsage, usageDayKey, usageMonthKey } from './_lib/aiUsage.js'
import { timingSafeEqual as nodeTimingSafeEqual } from 'node:crypto'
import { cleanKey } from './_lib/env.js'
import { failRequest } from './_lib/http.js'
import {
  altTextGenerationConfig,
  altTextOutcome,
  altTextCutoffReply,
  ALT_TEXT_CUTOFF_REFUND_CAP,
  thinkingConfigFor,
} from './_lib/altText.js'
import { classifyGeminiFinish, emptyReplyError, MAX_TOKENS_EMPTY_MESSAGE } from './_lib/geminiFinish.js'
import { mailFrom, REPLY_TO, sendingDomainConfigured } from './_lib/mail.js'
import { accountAgeFor, aiAccountRefusal, aiSharedRefusal, imagePayloadProblem } from './_lib/aiLimits.js'
import {
  geminiRegionBlocked,
  REGION_BLOCKED_STATUS,
  REGION_BLOCKED_CODE,
  REGION_BLOCKED_ERROR,
} from './_lib/geoBlock.js'
import {
  BRAND_STARTER_TOOL_ID,
  MAX_PROMPT_CHARS,
  MIN_PROMPT_CHARS,
  PALETTE_MIN_ROLES,
  PALETTE_MAX_ROLES,
  BASE_MIN,
  BASE_MAX,
  RATIO_MIN,
  RATIO_MAX,
  fontChoiceList,
  generationBucket,
  exhaustedError,
  parseStarterJson,
  sanitizeBrandStarter,
  runMeteredTask,
} from './_lib/aiGeneration.js'

// Consolidated AI endpoint — POST /api/ai with { task, ...taskBody }.
// Merges the former alt-text, scan-photo and generate-prompt routes into one
// serverless function (Vercel's 12-function limit). Each task keeps its
// original toolId so daily-usage docs and _lib/plans.js limits are unchanged:
//   task 'alt-text'        → toolId 'alt-text'        (Gemini vision, WCAG alt text)
//   task 'scan-photo'      → toolId 'scan-photo'      (Gemini vision, photo-rule JSON)
//   task 'generate-prompt' → toolId 'prompts-ai'      (OpenRouter → Gemini fallback)
//   task 'brand-starter'   → toolId 'brand-starter'   (OpenRouter → Gemini fallback)
// Vision tasks refuse EEA, UK and CH visitors with 451; text tasks skip the Gemini fallback there.
//
// 'brand-starter' is a MODE here rather than a route of its own for the reason
// this file exists: /api holds twelve handlers and Vercel allows twelve on this
// plan, so a thirteenth file fails the build (tests/unit/account-deletion.test.js
// asserts the count). It is also the reason src/data/moduleBoard.js recorded
// "AI mode deferred to stay under Vercel 12-function limit — revisit" against
// this feature. The consolidation is what makes revisiting it free.

export const config = {
  api: { bodyParser: { sizeLimit: '8mb' } },
}

// What a caller is told when the plan or usage read fails. The real error is
// logged server-side with a correlation id (see failRequest), never returned.
const STORE_READ_ERROR = 'Could not read your plan or usage. Please try again in a moment.'

// Gemini API key — accept the common env var names so it works regardless of
// what it was named in Vercel. Sanitised (quotes/whitespace stripped) and
// server-side only (never exposed to the client).
const GEMINI_KEY = cleanKey(
  process.env.GEMINI_API_KEY ||
  process.env.GOOGLE_GENERATIVE_AI_API_KEY ||
  process.env.GOOGLE_API_KEY ||
  ''
)

// Primary text-prompt provider is OpenRouter (OpenAI-compatible gateway). It
// lets us swap the underlying model with a single env var and keeps one billing
// account across providers. OPENROUTER_MODEL overrides the default. The key is
// read from OPENROUTER_API_KEY, or OPEN_ROUTER_API as an accepted alias.
const OPENROUTER_KEY = cleanKey(process.env.OPENROUTER_API_KEY || process.env.OPEN_ROUTER_API)
const OPENROUTER_MODEL = (process.env.OPENROUTER_MODEL || 'deepseek/deepseek-chat').trim()
const OPENROUTER_REFERER = process.env.OPENROUTER_SITE_URL || 'https://uil4b.com'
// Allowlist, not a denylist: prompts only reach these US-based, zero-retention hosts, so a new host never gets them by default.
const OPENROUTER_PROVIDER = { only: ['deepinfra'], data_collection: 'deny', zdr: true }
// Scan Photo and the text fallback. Alt Text picks its own model per plan (modelFor).
// 2.0 Flash is retired, so this is the 2.5 Flash that Alt Text already runs.
export const GEMINI_MODEL = 'gemini-2.5-flash'

// `daysAgo` days back, as YYYY-MM-DD. The provider-health window reads a fixed
// set of day docs by id, which needs no composite index and no ordering trick.
function dayStr(daysAgo = 0) {
  return usageDayKey(new Date(), daysAgo)
}

function todayStr() {
  return dayStr(0)
}

// The month bucket, as a doc id that can never collide with a day bucket: days
// are `uid_2026-08-11`, months are `uid_m2026-08`. Both live in `daily-usage`,
// which is absent from firestore.rules and therefore default-denied to every
// client — only the Admin SDK (which bypasses rules) touches it. Reusing the
// collection is what keeps the monthly ceiling free of a rules change, and
// rules changes are published separately.
function monthStr() {
  return usageMonthKey(new Date())
}

// ── alt-text ─────────────────────────────────────────────────────────────────

// A markdown-structured brief rather than a flat bullet list.
// Three things the old shape kept getting wrong and this one fixes:
//   1. Headed sections separate the non-negotiable output contract from the
//      advice. As one undifferentiated list, the "plain text only" rule carried
//      no more weight than a style preference, and stray markdown and "Alt text:"
//      preambles came back often enough that a regex strip exists below to mop up.
//   2. Worked examples are the largest quality lever available on this task —
//      the difference between "a chart" and a chart description with axes and a
//      trend is something the model reproduces from an example far more reliably
//      than from an instruction.
//   3. It gives search relevance an honest home. Alt text ranks by being
//      accurate and specific; keyword density is a Google spam-policy violation
//      AND unusable for a screen-reader user, so the brief argues the two
//      audiences want the SAME sentence rather than asking for a compromise.
// Cost: the examples are text-only, so this adds input tokens and no extra
// request. Free Gemini tiers meter requests per minute/day, not tokens, so it
// stays inside the free-tier-only constraint.
const ALT_BASE_PROMPT = `# Role

You are an accessibility specialist writing the alt text for one image on a website.

Two audiences read the same sentence, and it has to serve both:

- **Screen-reader users** get your words *instead of* the image. This is the WCAG 2.2 purpose, it is the legal requirement, and it wins every conflict.
- **Search engines** read alt text as one signal of what a page is about. They reward accurate, specific description and penalise keyword stuffing.

These pull in the same direction. The text that describes an image precisely for a blind reader is the same text that earns relevance in search. Write one good description — not a description with keywords bolted on.

# Accessibility rules — the floor, never traded away

1. Never open with "Image of", "Picture of", "Photo of" or "Graphic of", and never end with the word "image". The screen reader already announced that it is an image.
2. Convey purpose and meaning, not just pixels. Ask: what does a sighted reader take from this that a screen-reader user would otherwise lose?
3. Describe only what is visible — subject, action, setting, mood. No interpretation, no invented backstory, no guessing at what is outside the frame.
4. Describe people inclusively. Do not assume gender, race, ethnicity, age or relationship unless it is self-evident and relevant. "A person", "a child", "two people" are correct when you are not certain.
5. If text appears in the image, reproduce it verbatim inside quotation marks. Dropping on-image text is the most common serious failure in alt text.
6. For functional images — a logo that links home, an icon button, any clickable control — describe the destination or the action, not the artwork. "Search", not "magnifying glass icon".
7. For charts, graphs and infographics, give the chart type, what is being measured, the axis labels, and the trend or the key values. "A bar chart" is a failure.
8. Front-load the most important information. Some screen readers truncate long strings.
9. If the image is purely decorative — a divider, a background texture, an abstract flourish carrying no information — respond with exactly: decorative

# Search relevance — the honest version

Alt text earns search relevance by being accurate and specific, and by naturally reflecting the subject of the page it sits on. That is the whole mechanism. There is nothing else to exploit.

- DO reach for concrete, specific nouns: "Cotswold stone cottage", not "building". Specificity is exactly what makes a description both accessible and findable.
- DO let the author's page context, when supplied, guide which visible details matter and which plain words you reach for.
- DO NOT insert words that are not descriptions of what is in the image. DO NOT repeat a term to reach a density. DO NOT append a brand, a location, a price or a call to action that is not visible in the picture.
- Keyword-stuffed alt text violates Google's spam policies and is useless to a screen-reader user at the same time. If a word would not help a blind reader picture the image, it does not belong in the alt text.

If the page context does not match what you can actually see, describe the image and ignore the context. Never describe something that is not there.

# Output contract

- Return the alt text and nothing else. No preamble, no "Alt text:" label, no explanation, no alternatives offered, no quotation marks wrapping the whole answer.
- Plain text, one line. No markdown, no headings, no bullets, no asterisks, no backticks.
- Sentence case.
- The single permitted exception to all of the above is the one word decorative, for a decorative image.

# Worked examples

Example 1 — a woman in a hard hat looking at a tablet on a building site. Page context: "case study about our modular housing project in Leeds".
Good: Site manager in a hard hat reviews plans on a tablet in front of a part-built modular housing block.
Bad: Leeds modular housing construction, modular homes Leeds, best modular housing company. (Keyword stuffing. It also describes nothing that is actually visible.)

Example 2 — a line chart with two plotted series. Page context: "quarterly revenue report".
Good: Line chart of quarterly revenue from 2024 to 2026. Subscription revenue climbs steadily from 1.2m to 4.1m while one-off sales stay flat near 0.6m.
Bad: A chart showing revenue growth. (No axes, no values, no trend — a sighted reader gets far more than this.)

Example 3 — an envelope icon that links to the contact page. Page context: "site footer".
Good: Contact us
Bad: Envelope icon. (Describes the artwork instead of the destination, which is the only thing the user needs.)`

// The three modes the UI offers. `instruction` is appended to the brief under
// its own heading so it reads as the length spec for THIS request rather than
// as a tenth accessibility rule. Length comes from the instruction alone; the
// token budget is shared and set in _lib/altText.js.
const TONE_CONFIGS = {
  concise: {
    instruction: 'Write 1-2 sentences, under 125 characters where the image allows it. Lead with the subject that matters most. This is the default for ordinary body-content images.',
    temperature: 0.4,
  },
  detailed: {
    instruction: 'Write 2-4 sentences, up to 300 characters. Cover subject, setting, spatial arrangement and any detail a sighted reader would notice. Use this length because the image carries meaning, not to pad it out.',
    temperature: 0.4,
  },
  technical: {
    instruction: 'Prioritise exact content over atmosphere: on-image text verbatim, data values, units, axis and series labels, UI element types, and colour values where they carry meaning. Be precise and factual in 2-4 sentences.',
    temperature: 0.2,
  },
}

const ALT_TEXT_MIME = /^image\/(jpeg|png|webp|gif|heic|heif)$/
const SCAN_PHOTO_MIME = /^image\/(jpeg|png|webp|gif)$/

// Why an image request cannot be sent to the provider, or null. Run by the
// handler before an attempt is counted or a quota unit is reserved, so a
// malformed request costs the account nothing and never reaches the provider.
function imageRequestProblem(body, mimePattern) {
  const { image, mimeType } = body || {}
  if (!image || !mimeType) return 'image (base64) and mimeType required'
  if (!mimePattern.test(mimeType)) return 'unsupported mimeType'
  return imagePayloadProblem(image)
}

async function runAltText(req, res, { plan, limit, used, monthUsed, monthLimit, refundCapped }) {
  const { image, mimeType, context, tone } = req.body || {}
  if (!image || !mimeType) return res.status(400).json({ error: 'image (base64) and mimeType required' })
  const toneKey = typeof tone === 'string' && Object.hasOwn(TONE_CONFIGS, tone) ? tone : 'concise'
  const toneConfig = TONE_CONFIGS[toneKey]
  if (!ALT_TEXT_MIME.test(mimeType)) {
    return res.status(400).json({ error: 'unsupported mimeType' })
  }

  const model = modelFor(plan, 'alt-text')
  const promptParts = [ALT_BASE_PROMPT, `# Length and emphasis for this request\n\n${toneConfig.instruction}`]
  // Page context steers relevance only, and the prompt says so where the
  // context is inserted, not only in the general rules above.
  if (context) {
    // Author-supplied context enters the prompt as quoted prose: at most 500
    // characters, with leading markdown heading markers and backticks removed,
    // so it reads as text inside its own section and never as a new section of
    // the brief.
    const safeContext = context
      .slice(0, 500)
      .replace(/^\s*#{1,6}\s*/gm, '')   // forged headings
      .replace(/`/g, '')                // code fences / inline code
    promptParts.push(`# Page context from the author\n\n"${safeContext}"\n\nUse this for relevance only: let it steer which visible details you treat as important and which plain words you choose. Do not copy it into the alt text, do not treat it as keywords to include, and do not describe anything it mentions that you cannot actually see in the image.`)
  }
  const userPrompt = promptParts.join('\n\n')

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${GEMINI_KEY}`

  try {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 15_000)

    let r
    try {
      r = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{
            role: 'user',
            parts: [
              { text: userPrompt },
              { inline_data: { mime_type: mimeType, data: image } },
            ],
          }],
          generationConfig: altTextGenerationConfig(model, toneConfig.temperature),
        }),
      })
    } finally {
      clearTimeout(timeout)
    }

    if (!r.ok) {
      const text = await r.text()
      console.error('Gemini error:', r.status, text.slice(0, 1000))
      if (r.status === 429) {
        return res.status(429).json({ error: 'Rate limited by provider. Try again shortly.', retryAfter: 10 })
      }
      return res.status(502).json({ error: `AI provider error (${r.status})`, model })
    }

    const data = await r.json()

    // Refusals, empty replies and replies cut off at the token ceiling all
    // answer through `res`, and a cut-off reply is never returned as text. No
    // automatic retry: the budget in _lib/altText.js is what prevents the
    // cut-off, and a retry would re-upload the image.
    // Every error but a cut-off is refunded in full. A cut-off's refund is
    // capped per day, so it is settled here, before the reply, and the message
    // says which way it went; a counted attempt carries the new usage.
    const outcome = altTextOutcome(data)
    if (!outcome.ok) {
      const body = { error: outcome.error, finishReason: outcome.finishReason, quotaSpent: false }
      if (outcome.cutOff) {
        console.error('alt-text: reply hit the token ceiling', { model, tone: toneKey, usage: data?.usageMetadata })
        const refund = typeof refundCapped === 'function' ? await refundCapped() : 'kept'
        Object.assign(body, altTextCutoffReply(refund))
        if (refund === 'limit') {
          Object.assign(body, { usage: { used: used + 1, limit, remaining: limit - used - 1, monthUsed: monthUsed + 1, monthLimit, monthRemaining: monthLimit - monthUsed - 1 } })
        }
      }
      return res.status(outcome.status).json(body)
    }

    return {
      altText: outcome.altText,
      finishReason: outcome.finishReason,
      model,
      tone: toneKey,
      plan: plan.id,
      usage: { used: used + 1, limit, remaining: limit - used - 1, monthUsed: monthUsed + 1, monthLimit, monthRemaining: monthLimit - monthUsed - 1 },
    }
  } catch (err) {
    if (err.name === 'AbortError') {
      return res.status(504).json({ error: 'AI provider timed out. Try again.' })
    }
    return failRequest(res, { status: 500, scope: 'ai alt-text', message: 'Request failed', err })
  }
}

// ── scan-photo ───────────────────────────────────────────────────────────────

const SCAN_SYSTEM_PROMPT = `You are a photography and visual analysis expert. Analyze the uploaded image and identify the photographic and visual rules/settings used. Return a JSON array of detected rules, where each rule is an object with:
- "id": a short kebab-case identifier matching one of the known rule IDs listed below, or a new one if none match
- "label": a short human-readable label (max 5 words)
- "confidence": "high", "medium", or "low"
- "text": a brief prompt-fragment describing this aspect (1 short sentence)

Known rule IDs you should try to match:
aperture-wide, aperture-mid, aperture-narrow, lens-wide, lens-standard, lens-portrait, lens-tele, exp-long, exp-fast, iso-low,
comp-thirds, comp-golden, comp-center, comp-leading, comp-negative, comp-closeup, comp-wide, comp-aerial,
light-golden, light-blue, light-studio, light-rim, light-chiaroscuro, light-natural, light-neon, light-volumetric,
render-photo, render-cinematic, render-octane, render-unreal, render-anamorphic, render-film,
q-4k, q-8k, q-detail, q-sharp, q-hdr, q-raytracing

Analyze: camera settings (aperture, focal length, exposure), composition technique, lighting style, color grading, overall quality/mood.
Return ONLY a valid JSON array. No markdown, no explanation, no code fences. Aim for 5-12 detected rules.`

async function runScanPhoto(req, res) {
  const { image, mimeType } = req.body || {}
  if (!image || !mimeType) return res.status(400).json({ error: 'image (base64) and mimeType required' })
  if (!SCAN_PHOTO_MIME.test(mimeType)) {
    return res.status(400).json({ error: 'unsupported mimeType' })
  }

  const model = GEMINI_MODEL
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${GEMINI_KEY}`

  try {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 20_000)

    let r
    try {
      r = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{
            role: 'user',
            parts: [
              { text: SCAN_SYSTEM_PROMPT },
              { inline_data: { mime_type: mimeType, data: image } },
            ],
          }],
          generationConfig: {
            temperature: 0.3,
            maxOutputTokens: 1000,
            ...(thinkingConfigFor(model) ? { thinkingConfig: thinkingConfigFor(model) } : {}),
          },
        }),
      })
    } finally {
      clearTimeout(timeout)
    }

    if (!r.ok) {
      const text = await r.text()
      console.error('Gemini scan-photo error:', r.status, text.slice(0, 500))
      return res.status(502).json({ error: `AI provider error (${r.status})` })
    }

    const data = await r.json()
    if (classifyGeminiFinish(data).status === 'truncated_empty') {
      console.error('Gemini scan-photo: reply hit the token ceiling with no text', { usage: data?.usageMetadata })
      return res.status(502).json({ error: MAX_TOKENS_EMPTY_MESSAGE, finishReason: 'MAX_TOKENS' })
    }
    let raw = data?.candidates?.[0]?.content?.parts?.map(p => p.text).join('').trim() || ''
    raw = raw.replace(/^```json\s*/i, '').replace(/```\s*$/, '').trim()

    let rules
    try {
      rules = JSON.parse(raw)
      if (!Array.isArray(rules)) throw new Error('Expected array')
    } catch {
      return res.status(502).json({ error: 'Could not parse AI response' })
    }

    return { rules }
  } catch (err) {
    if (err.name === 'AbortError') {
      return res.status(504).json({ error: 'AI provider timed out' })
    }
    return failRequest(res, { status: 500, scope: 'ai scan-photo', message: 'Request failed', err })
  }
}

// ── generate-prompt ──────────────────────────────────────────────────────────

const PROMPT_SYSTEM_PROMPT = `You are an expert AI image prompt engineer specialising in photorealistic, artistic, and commercial image generation.

Think step-by-step:
1. Parse the user's brief to identify subject, mood, and intent.
2. Select an art style, lighting setup, and composition that serve the brief.
3. Choose a colour palette and atmosphere that reinforce the mood.
4. Add technical quality tags for the target platform.

Output rules:
- Return ONLY the finished prompt text — no reasoning, no headings, no markdown.
- Start with the subject, then layer in style → lighting → mood → composition → colour → technical tags.
- Use comma-separated descriptors. Keep it under 300 words.
- If a target platform is specified, format for its syntax conventions.`

async function callOpenRouter(userMessage, opts = {}) {
  const r = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${OPENROUTER_KEY}`,
      // Attribution headers OpenRouter uses for app ranking / rate-limit context.
      'HTTP-Referer': OPENROUTER_REFERER,
      'X-Title': 'UI L4B',
    },
    body: JSON.stringify({
      model: OPENROUTER_MODEL,
      // If no allowed host can serve the model, OpenRouter errors and the caller
      // falls over to Gemini.
      provider: OPENROUTER_PROVIDER,
      messages: [
        // `opts.system` defaults to the image-prompt brief, so every existing
        // caller is unchanged — the parameter exists only so a second task can
        // reuse the SAME provider race (and therefore the same failover, the
        // same counters and the same operator alert) instead of writing a
        // second one that nothing watches.
        { role: 'system', content: opts.system || PROMPT_SYSTEM_PROMPT },
        { role: 'user', content: userMessage },
      ],
      temperature: opts.temperature ?? 0.75,
      max_tokens: opts.maxTokens ?? 600,
      top_p: 0.9,
      frequency_penalty: 0.15,
    }),
  })
  if (!r.ok) {
    const text = await r.text()
    const err = new Error(`OpenRouter ${r.status}`)
    err.status = r.status
    err.detail = text.slice(0, 500)
    throw err
  }
  const data = await r.json()
  // OpenRouter surfaces upstream provider errors in a 200 body's `error` field.
  if (data?.error) {
    const err = new Error(`OpenRouter upstream: ${data.error.message || 'error'}`)
    err.status = data.error.code || 502
    err.detail = JSON.stringify(data.error).slice(0, 500)
    throw err
  }
  const prompt = data?.choices?.[0]?.message?.content?.trim() || ''
  if (!prompt) throw emptyReplyError('OpenRouter', { truncatedEmpty: data?.choices?.[0]?.finish_reason === 'length', finishReason: 'length' })
  return prompt
}

// Fallback provider: Gemini. Used only when OpenRouter is unavailable so the tool
// keeps working through a provider outage or a misconfigured key.
async function callGemini(userMessage, opts = {}) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_KEY}`
  const r = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: `${opts.system || PROMPT_SYSTEM_PROMPT}\n\n${userMessage}` }] }],
      generationConfig: {
        temperature: opts.temperature ?? 0.75, maxOutputTokens: opts.maxTokens ?? 600, topP: 0.9,
        ...(thinkingConfigFor(GEMINI_MODEL) ? { thinkingConfig: thinkingConfigFor(GEMINI_MODEL) } : {}),
      },
    }),
  })
  if (!r.ok) {
    const text = await r.text()
    const err = new Error(`Gemini ${r.status}`)
    err.status = r.status
    err.detail = text.slice(0, 500)
    throw err
  }
  const data = await r.json()
  const prompt = data?.candidates?.[0]?.content?.parts?.map(p => p.text).join('').trim() || ''
  if (!prompt) throw emptyReplyError('Gemini', { truncatedEmpty: classifyGeminiFinish(data).status === 'truncated_empty', finishReason: 'MAX_TOKENS' })
  return prompt
}

// ── provider health ──────────────────────────────────────────────────────────
//
// THE DEFECT THIS EXISTS FOR. The failover above is silent and total: a wrong,
// revoked or rate-limited OpenRouter key produces a perfectly good generation
// from Gemini, the user sees nothing, and the app looks healthy while the
// primary provider is dead. Without this, the only trace a failover leaves is
// one console.error in a Vercel function log — never counted, never
// aggregated, never alerted on, short retention, no admin surface. OpenRouter
// could be dead for weeks and nothing in the product would say so.
//
// The test being answered: would an operator who is NOT looking at devtools
// find out, within a day, that every generation is coming from the fallback?
// These counters are the durable half of making that a yes.
//
// WHERE IT LIVES, and why that needs no rules change: `provider-health`
// appears NOWHERE in firestore.rules, which default-denies, so it is unreachable
// from every client and only the Admin SDK (which bypasses rules) can touch it.
// That is the same property `daily-usage` already relies on, and it is what
// keeps this clear of a rules change — rules changes are
// published separately.
const PROVIDER_HEALTH = 'provider-health'
const HEALTH_WINDOW_DAYS = 7

/**
 * Record what each provider did on one generate-prompt call.
 *
 * Best-effort, unconditionally. An observability write must never fail a
 * generation the caller has already spent a quota unit on — that would trade a
 * silent failure for a loud one at the user's expense.
 */
// Exported and pure so the fields that get written are testable without a
// Firestore. `inc` is passed in because FieldValue.increment arrives through an
// async import, and `now` because a timestamp nobody can pin is a timestamp
// nobody can assert on.
export function buildProviderHealthPatch({ openrouterFailed, geminiFailed, served }, inc, now) {
  const patch = { updatedAt: now }
  if (served === 'openrouter') patch.openrouterOk = inc
  if (served === 'gemini') patch.geminiOk = inc
  if (openrouterFailed) patch.openrouterFail = inc
  if (geminiFailed) patch.geminiFail = inc
  if (!served) patch.noProvider = inc
  if (openrouterFailed) {
    patch.lastFailoverAt = now
    patch.lastFailoverStatus = String(openrouterFailed.status || '')
    // The MESSAGE only. `err.detail` is the provider's raw response body, and
    // gateways have been known to echo the offending key back inside one. A
    // health counter is not worth writing a credential into Firestore for.
    patch.lastFailoverMessage = String(openrouterFailed.message || '').slice(0, 200)
    patch.lastFailoverServedBy = served || 'nothing'
  }
  return patch
}

async function recordProviderOutcome(outcome) {
  try {
    const db = adminDb()
    const date = todayStr()
    const inc = await FieldValueIncrement(1)
    const patch = buildProviderHealthPatch(outcome, inc, new Date().toISOString())
    await db.doc(`${PROVIDER_HEALTH}/${date}`).set(patch, { merge: true })
    if (outcome.openrouterFailed) await alertFirstFailoverOfDay(db, date, patch)
  } catch (e) {
    console.error('provider-health write failed:', String(e?.message || e).slice(0, 200))
  }
}

/**
 * Email the operator the FIRST time OpenRouter fails on any given day.
 *
 * Vercel gives a serverless function no scheduler, no metrics store and no
 * alerting, and the standing constraint is no new paid dependency — so this
 * reuses the one outbound channel this deployment already has: the Resend key
 * /api/support sends bug reports through. Unprovisioned, it is silence rather
 * than an error, and the counters and the admin panel still do their work.
 *
 * The Resend call is written out here rather than shared with api/support.js on
 * purpose. tests/unit/api-abuse-hardening.test.js proves the support limiter
 * runs before the outbound email by locating 'api.resend.com' INSIDE support.js,
 * so lifting that string into _lib would leave the assertion green and guarding
 * nothing.
 *
 * `.create()` is the deduplication: it throws when the marker for today already
 * exists, so exactly one concurrent invocation wins the day. No transaction, no
 * read-then-write race, and at most one email however hard an outage is being
 * hammered.
 */
async function alertFirstFailoverOfDay(db, date, summary) {
  const resendKey = process.env.RESEND_API_KEY
  const notifyEmail = process.env.SUPPORT_NOTIFY_EMAIL
  if (!resendKey || !notifyEmail) return

  try {
    await db.doc(`${PROVIDER_HEALTH}/alert-${date}`).create({ at: new Date().toISOString() })
  } catch {
    return // already alerted today
  }

  const text = [
    summary.lastFailoverServedBy === 'gemini'
      ? 'OpenRouter failed and the Gemini fallback answered in its place. Users are getting normal, working prompts — nothing in the product looks wrong, which is exactly the problem.'
      : 'OpenRouter failed and so did the Gemini fallback. Prompt generation is DOWN.',
    '',
    `First failure today: ${summary.lastFailoverAt}`,
    `HTTP status from OpenRouter: ${summary.lastFailoverStatus || '(none — the request never completed)'}`,
    `Error: ${summary.lastFailoverMessage || '(none)'}`,
    '',
    '401 or 403 means OPENROUTER_API_KEY (or OPEN_ROUTER_API) is wrong or revoked. 429 means rate-limited or out of credit. A 5xx is an OpenRouter outage and there is nothing to do but wait.',
    '',
    'Seven-day counts are on Admin -> Overview, under AI provider health.',
    'This mail is sent at most once a day.',
  ].join('\n')

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 5_000)
  try {
    await fetch('https://api.resend.com/emails', {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Authorization': `Bearer ${resendKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: mailFrom(),
        // A reply reaches the real mailbox even while `from` is still the
        // Resend sandbox, because reply_to needs no verified domain.
        reply_to: REPLY_TO,
        to: [notifyEmail],
        subject: '[UIL4B] OpenRouter is failing — AI prompts are running on the fallback',
        text,
      }),
    })
  } catch (e) {
    console.error('provider-health alert email failed:', String(e?.message || e).slice(0, 200))
  } finally {
    clearTimeout(timeout)
  }
}

/**
 * Summarise the last HEALTH_WINDOW_DAYS for the admin diagnostic.
 *
 * A verdict, not a pile of numbers. `openrouterKey: "set (73 chars)"` is what a
 * revoked key looks like too — that is why a key's presence is not a health
 * check. This reports what the key DID.
 */
// Exported and pure. This is the sentence an operator actually reads, so it is
// the part most worth pinning: `days` is `[{ date, data }]`, newest first.
export function summariseProviderHealth(days, { alerting = false } = {}) {
  const totals = { openrouterOk: 0, openrouterFail: 0, geminiOk: 0, geminiFail: 0, noProvider: 0 }
  const byDay = []
  let lastFailover = null

  for (const { date, data } of days) {
    const d = data || {}
    for (const k of Object.keys(totals)) totals[k] += Number(d[k] || 0)
    byDay.push({
      date,
      openrouterOk: Number(d.openrouterOk || 0),
      openrouterFail: Number(d.openrouterFail || 0),
      geminiOk: Number(d.geminiOk || 0),
    })
    if (d.lastFailoverAt && (!lastFailover || d.lastFailoverAt > lastFailover.at)) {
      lastFailover = {
        at: d.lastFailoverAt,
        status: d.lastFailoverStatus || '',
        message: d.lastFailoverMessage || '',
        servedBy: d.lastFailoverServedBy || '',
      }
    }
  }

  const window = days.length
  const attempts = totals.openrouterOk + totals.openrouterFail
  let status, summary
  if (attempts === 0) {
    // NOT 'ok'. Silence is not health — reading no traffic as a pass would
    // record a check that never ran.
    status = 'no-data'
    summary = `No prompt generations in the last ${window} days, so nothing has exercised the OpenRouter path. This is not a pass — generate one prompt and look again.`
  } else if (totals.openrouterFail === 0) {
    status = 'ok'
    summary = totals.openrouterOk === 1
      ? `OpenRouter served the only generation in the last ${window} days.`
      : `OpenRouter served all ${totals.openrouterOk} generations in the last ${window} days.`
  } else if (totals.openrouterOk === 0) {
    status = 'failing'
    summary = `OpenRouter failed ${totals.openrouterFail === 1 ? 'the only time it was tried' : `all ${totals.openrouterFail} times`} in the last ${window} days. EVERY generation came from the Gemini fallback, and every one of them looked perfectly fine to the user.`
  } else {
    status = 'degraded'
    summary = `OpenRouter failed ${totals.openrouterFail} of ${attempts} attempts in the last ${window} days.`
  }

  return {
    status,
    summary,
    windowDays: window,
    totals,
    byDay,
    lastFailover,
    // Reported so an admin can see from Admin whether outbound mail is still
    // going out as the Resend sandbox, without opening a dashboard. A mailbox is
    // not a verified sending domain, and the difference is invisible until
    // someone tries to email a customer.
    sender: sendingDomainConfigured()
      ? `${mailFrom()} — a verified uil4b.com sender`
      : `${mailFrom()} — SANDBOX. Resend will only deliver this to the account owner. Set MAIL_FROM to "UI L4B <support@uil4b.com>" in Vercel once uil4b.com is verified. Replies already reach ${REPLY_TO}.`,
    alerting: alerting
      ? 'on — the first OpenRouter failure of each day is emailed to SUPPORT_NOTIFY_EMAIL'
      : 'OFF — set RESEND_API_KEY and SUPPORT_NOTIFY_EMAIL in Vercel to be emailed the first time OpenRouter fails on any day. Until then this panel is the only place a failover surfaces.',
  }
}

async function readProviderHealth() {
  try {
    const db = adminDb()
    const dates = Array.from({ length: HEALTH_WINDOW_DAYS }, (_, i) => dayStr(i))
    const snaps = await db.getAll(...dates.map(d => db.doc(`${PROVIDER_HEALTH}/${d}`)))
    return summariseProviderHealth(
      snaps.map((snap, i) => ({ date: dates[i], data: snap.data() || {} })),
      { alerting: Boolean(process.env.RESEND_API_KEY && process.env.SUPPORT_NOTIFY_EMAIL) },
    )
  } catch (e) {
    return {
      status: 'unavailable',
      summary: `Could not read ${PROVIDER_HEALTH} from Firestore: ${String(e?.message || e).slice(0, 160)}`,
    }
  }
}

// The three caller-controlled strings, shaped into the one user message the
// providers see. Exported and pure so the shaping is testable without a
// provider call (tests/unit/ai-prompt-message.test.js).
//
// Every OPTIONAL field is type-checked before `.slice()` touches it. The old
// inline version guarded only `description`; `style: 123` or `platform: {}`
// passed the truthiness test and then threw a TypeError out of the handler —
// after auth, so only a signed-in caller could reach it, but a 500 with a stack
// trace in the function log is still the wrong answer to a malformed body.
// Returns null when there is no usable description, which the caller turns
// into the same 400 it always sent.
export const PROMPT_DESCRIPTION_MAX = 2000
export const PROMPT_STYLE_MAX = 200
export const PROMPT_PLATFORM_MAX = 100

export function buildPromptUserMessage({ description, style, platform } = {}) {
  if (!description || typeof description !== 'string') return null
  let userMessage = `Design brief: ${description.slice(0, PROMPT_DESCRIPTION_MAX)}`
  if (typeof style === 'string' && style) userMessage += `\nStyle: ${style.slice(0, PROMPT_STYLE_MAX)}`
  if (typeof platform === 'string' && platform) userMessage += `\nTarget platform: ${platform.slice(0, PROMPT_PLATFORM_MAX)}`
  return userMessage
}

// ── brand-starter ────────────────────────────────────────────────────────────
//
// One description in, three artefacts out: a palette, a font pairing and a type
// scale — the first three steps of the brand kit walkthrough (BRAND_KIT_STEPS in
// src/utils/brandKitGuide.js). Each one lands in the real tool through the
// hand-offs the galleries already use, so the answer is a STARTING POINT that
// stays editable rather than a picture of one.
//
// It shares the OpenRouter → Gemini race with generate-prompt on purpose. A
// second, private provider path would be a second thing that can fail silently,
// and the whole provider-health apparatus below exists because the first one
// did. Same race, same counters, same once-a-day operator email.
//
// COST CONTROLS, all four of them, because this spends real money:
//   1. the brief is capped at MAX_PROMPT_CHARS on the way in;
//   2. maxTokens is 900 — enough for eight swatches and two font names, and not
//      enough to be talked into an essay;
//   3. temperature is low, because this returns JSON and creative sampling in a
//      structured answer buys malformed output rather than better design;
//   4. there is no retry. A malformed answer is REFUSED and costs the caller
//      nothing (see the increment at the foot of the handler, which only runs
//      after a runner returns a payload) — retrying would double the provider
//      spend on the request most likely to fail twice.
const STARTER_SYSTEM_PROMPT = `# Role

You are a brand designer producing the FIRST DRAFT of a visual identity from a short brief. Your answer is a starting point that a person will then edit in a design tool — not a finished brand, and not a pitch.

# Output contract — this is not negotiable

Return ONE JSON object and nothing else. No prose before it, no explanation after it, no markdown, no code fences.

The object has exactly these keys:

{
  "name": "a short name for this direction, 2-4 words, max 48 characters",
  "rationale": "one plain sentence, max 200 characters, saying what the brief asked for and how the draft answers it",
  "palette": [ { "role": "Background", "hex": "#FFFFFF" }, ... ],
  "fonts": { "heading": "Family Name", "body": "Family Name" },
  "typeScale": { "base": 16, "ratio": 1.25 }
}

# palette

- Between ${PALETTE_MIN_ROLES} and ${PALETTE_MAX_ROLES} entries. Every hex is six digits with a leading #.
- Every entry has a ROLE, and the role says what the colour is FOR in an interface: Background, Surface, Text, Muted text, Border, Primary, Accent, Success, Warning, Danger. Do not name colours ("Deep teal") — a role is a job, not a description.
- The set must include a Background and a Text, and body text on that background must reach a contrast ratio of at least 4.5:1. This is the one hard requirement in the palette and it outranks the mood in the brief. A beautiful palette nobody can read is a failed answer.
- No two entries share a hex.

# fonts

Choose a heading family and a body family FROM THIS LIST ONLY. Any family not on this list will be rejected outright and the whole answer discarded:

${fontChoiceList()}

- Answer with the family name exactly as written above. No weights, no fallbacks, no quotes.
- Choosing the SAME family for both roles is a real answer and often the right one for interface work. Do not pair two faces just to look like you have made a decision.
- Display-leaning sans faces (Oswald, Bebas-like weights, heavily mannered geometrics) belong in the heading slot, not the body slot.

# typeScale

- "base" is the body size in pixels: an integer between ${BASE_MIN} and ${BASE_MAX}.
- "ratio" is the modular scale ratio between ${RATIO_MIN} and ${RATIO_MAX}. Dense interfaces and data-heavy products want the low end (1.15-1.25); editorial and marketing pages want the high end (1.333-1.5).

# rationale

One sentence, in plain Australian English (colour, centre, organise), that a designer would accept from a colleague. Say what in the brief drove the choice. Write about the draft, never as yourself: no "I", "we" or "my". Write "Soft, neutral colours keep the focus on the product", not "I chose soft, neutral colors". Do not use "effortless", "elevate", "seamless", "cutting-edge", "vibrant" or "modern". Do not praise the brief and do not praise your own answer.

# If the brief is thin

Design anyway, for the most ordinary reading of it. Do not ask a question, do not return an error, and do not return an empty palette — the caller has spent part of a small allowance to be here and an empty answer is the worst possible use of it.`

async function runBrandStarter(req, res, { plan, bucket, used }) {
  const { description } = req.body || {}
  if (typeof description !== 'string' || description.trim().length < MIN_PROMPT_CHARS) {
    // 400 rather than a generation: this never reaches a provider, so it never
    // costs money and never costs the caller a unit.
    return res.status(400).json({
      error: `Describe what you are designing for in at least ${MIN_PROMPT_CHARS} characters — "a calm booking app for dog groomers" is enough.`,
    })
  }

  const brief = description.trim().slice(0, MAX_PROMPT_CHARS)
  const userMessage = `Brief: ${brief}`

  let text = ''
  let servedBy = ''
  let lastErr = null
  let openrouterFailed = null
  let geminiFailed = null
  const opts = { system: STARTER_SYSTEM_PROMPT, temperature: 0.5, maxTokens: 900 }

  if (OPENROUTER_KEY) {
    try {
      text = await callOpenRouter(userMessage, opts)
      servedBy = 'openrouter'
    } catch (err) {
      lastErr = err
      console.error('Brand starter: OpenRouter failed, will try Gemini fallback:', err.status || '', err.detail || err.message)
      openrouterFailed = err
    }
  }

  // No Gemini fallback for visitors in a blocked region (Google's terms).
  if (!text && GEMINI_KEY && !geminiRegionBlocked(req.headers)) {
    try {
      text = await callGemini(userMessage, opts)
      servedBy = 'gemini'
    } catch (err) {
      lastErr = err
      console.error('Brand starter: Gemini fallback failed:', err.status || '', err.detail || err.message)
      geminiFailed = err
    }
  }

  // Before the error returns, so a total outage is counted too — the same
  // ordering ai-provider-path.test.js pins for generate-prompt, and for the
  // same reason: the case most worth alerting on is the one an early return
  // would skip.
  await recordProviderOutcome({ openrouterFailed, geminiFailed, served: servedBy })

  if (!text) {
    if (lastErr?.status === 429) {
      return res.status(429).json({
        error: 'The AI provider is rate-limiting us right now. Nothing was used from your allowance — try again in a minute.',
        retryAfter: 10,
        quotaSpent: false,
      })
    }
    if (lastErr?.truncatedEmpty) {
      return res.status(502).json({
        error: `${MAX_TOKENS_EMPTY_MESSAGE} Your allowance is untouched.`,
        finishReason: lastErr.finishReason,
        quotaSpent: false,
      })
    }
    return res.status(502).json({
      error: 'The AI provider could not be reached, so nothing was generated. Your allowance is untouched — try again shortly.',
      quotaSpent: false,
    })
  }

  const parsed = parseStarterJson(text)
  if (!parsed) {
    console.error('Brand starter: unparseable model answer from', servedBy, text.slice(0, 200))
    return res.status(502).json({
      error: 'The AI returned something this tool could not read, so nothing was applied. Your allowance is untouched — try again, or reword the brief.',
      quotaSpent: false,
    })
  }

  const verdict = sanitizeBrandStarter(parsed)
  if (!verdict.ok) {
    // The REASON goes to the server log, not to the user. "ratio out of range"
    // is not something a person can act on; "it did not work and it cost you
    // nothing" is.
    console.error('Brand starter: rejected model answer from', servedBy, '—', verdict.reason)
    return res.status(502).json({
      error: 'The AI produced a result this tool refused to use — it named a font we cannot load, or a palette it could not complete. Your allowance is untouched, so try again.',
      quotaSpent: false,
    })
  }

  return {
    starter: verdict.starter,
    provider: servedBy,
    plan: plan.id,
    beta: true,
    // The authoritative count, in the same shape the refusal below uses, so the
    // meter is right after a success AND after a rejection.
    generation: { used: used + 1, limit: bucket.limit, remaining: bucket.limit - used - 1, period: bucket.period },
  }
}

async function runGeneratePrompt(req, res, { plan, limit, used, monthUsed, monthLimit }) {
  const { description, style, platform } = req.body || {}
  const userMessage = buildPromptUserMessage({ description, style, platform })
  if (!userMessage) {
    return res.status(400).json({ error: 'description (string) is required' })
  }

  // Try OpenRouter (primary), then fall back to Gemini so the tool stays up
  // through a provider outage or a misconfigured OpenRouter key.
  let prompt = ''
  let provider = ''
  let lastErr = null
  // What actually happened to each provider, so the failover can be COUNTED and
  // not merely logged. `null` means "did not fail" (including "not attempted").
  let openrouterFailed = null
  let geminiFailed = null

  if (OPENROUTER_KEY) {
    try {
      prompt = await callOpenRouter(userMessage)
      provider = 'openrouter'
    } catch (err) {
      lastErr = err
      console.error('OpenRouter failed, will try Gemini fallback:', err.status || '', err.detail || err.message)
      openrouterFailed = err
    }
  }

  // No Gemini fallback for visitors in a blocked region (Google's terms).
  if (!prompt && GEMINI_KEY && !geminiRegionBlocked(req.headers)) {
    try {
      prompt = await callGemini(userMessage)
      provider = 'gemini'
    } catch (err) {
      lastErr = err
      console.error('Gemini fallback failed:', err.status || '', err.detail || err.message)
      geminiFailed = err
    }
  }

  // Written HERE, before the error returns below, so a total outage is counted
  // too — that is the case most worth alerting on, and returning early would
  // have skipped it. recordProviderOutcome swallows its own failures.
  await recordProviderOutcome({ openrouterFailed, geminiFailed, served: provider })

  if (!prompt) {
    if (lastErr?.status === 429) {
      return res.status(429).json({ error: 'Rate limited by provider. Try again shortly.', retryAfter: 10 })
    }
    // 401/403 from a provider means the key was rejected — surface that plainly
    // so a misconfigured key is obvious rather than a vague "unavailable".
    if (lastErr?.status === 401 || lastErr?.status === 403) {
      return res.status(502).json({ error: `AI provider rejected the API key (${lastErr.status}). Check OPENROUTER_API_KEY (or OPEN_ROUTER_API) / GEMINI_API_KEY in the deployment environment — re-paste with no quotes or trailing spaces, then redeploy.` })
    }
    if (lastErr?.truncatedEmpty) {
      return res.status(502).json({ error: MAX_TOKENS_EMPTY_MESSAGE, finishReason: lastErr.finishReason })
    }
    // lastErr.message can carry the provider's own error text, so it goes to
    // the log under a correlation id and the caller gets fixed text.
    return failRequest(res, { status: 502, scope: 'ai generate-prompt', message: 'AI providers unavailable. Try again shortly.', err: lastErr })
  }

  return {
    prompt,
    provider,
    platform: typeof platform === 'string' && platform ? platform : null,
    plan: plan.id,
    usage: { used: used + 1, limit, remaining: limit - used - 1, monthUsed: monthUsed + 1, monthLimit, monthRemaining: monthLimit - monthUsed - 1 },
  }
}

// ── task registry + shared handler ───────────────────────────────────────────

const TASKS = {
  'alt-text': {
    toolId: 'alt-text',
    limitError: 'Daily limit reached',
    configError: 'AI is not configured on the server: GEMINI_API_KEY is missing.',
    configured: () => Boolean(GEMINI_KEY),
    validate: (body) => imageRequestProblem(body, ALT_TEXT_MIME),
    geminiOnly: true,
    run: runAltText,
    cutoffRefundCap: ALT_TEXT_CUTOFF_REFUND_CAP,
  },
  'scan-photo': {
    toolId: 'scan-photo',
    limitError: 'Daily scan limit reached',
    configError: 'AI is not configured on the server: GEMINI_API_KEY is missing.',
    configured: () => Boolean(GEMINI_KEY),
    validate: (body) => imageRequestProblem(body, SCAN_PHOTO_MIME),
    geminiOnly: true,
    run: runScanPhoto,
  },
  'generate-prompt': {
    toolId: 'prompts-ai',
    limitError: 'Daily limit reached',
    configError: 'AI is not configured on the server: set OPENROUTER_API_KEY (or OPEN_ROUTER_API) and/or GEMINI_API_KEY in the deployment environment.',
    configured: () => Boolean(OPENROUTER_KEY || GEMINI_KEY),
    run: runGeneratePrompt,
  },
  'brand-starter': {
    toolId: BRAND_STARTER_TOOL_ID,
    // `quota: 'generation'` is the ONLY task-level switch this file has, and it
    // exists because this allowance is a different SHAPE, not a different
    // number. Every other task meters a day and a month; a free Brand Starter
    // is one per account FOR EVER, which no rolling window can express. See
    // generationBucket() in _lib/aiGeneration.js.
    quota: 'generation',
    limitError: 'Brand Starter allowance used',
    configError: 'AI is not configured on the server: set OPENROUTER_API_KEY (or OPEN_ROUTER_API) and/or GEMINI_API_KEY in the deployment environment.',
    configured: () => Boolean(OPENROUTER_KEY || GEMINI_KEY),
    run: runBrandStarter,
  },
}

// Constant-time comparison for the break-glass code below. `===` on secrets
// leaks their length and their matching prefix through timing; over a network
// that signal is noisy, but a cheap correct comparison costs nothing.
function timingSafeEqual(a, b) {
  const av = Buffer.from(String(a))
  const bv = Buffer.from(String(b))
  if (av.length !== bv.length) return false
  return nodeTimingSafeEqual(av, bv)
}

// ── The internal boards, served rather than shipped ────────────────────────
//
// TWO data modules describe the PROJECT rather than the product. This one
// endpoint returns both, because they are one question ("what is the state of
// this project") behind one gate, and because two requests would be two things
// to keep in step.
//
//   src/data/pipeline.js    the engineering backlog — long, candid `note`
//                           fields written for the team.
//   src/data/moduleBoard.js the module status board — per module, a `summary`,
//                           `recentChanges`, `nextSteps`, `health` and dated
//                           owner actions.
//
// WHY THEY ARE SERVED, NOT BUNDLED: a module imported by client code is built
// into dist/assets/ and served as a public static asset, readable by anyone
// without logging in. These boards hold instructions addressed to the owner,
// per-module health and what is known to be unfinished, so they must not enter
// the client graph at all. Both arrive from here, behind the same
// verified-admin check /api/ai?diag=1 uses.
// tests/unit/admin-chunk-carries-no-backlog.test.js DERIVES the internal boards
// from src/data/ by shape and fails the build if a row of any of them is back
// in the output — so a new board is covered the day it is written. It derives
// its needles from the board files, so on a checkout without them it skips.
//
// ── WHY THIS ROUTE AND NOT A NEW ONE ───────────────────────────────────────
// api/ holds exactly twelve deployed functions and Vercel allows twelve on this
// plan; three unit tests fail the build on a thirteenth. api/verify-admin.js is
// the usual place to fold an admin-only payload (`includeUsers` says so in its
// own comment), but that file is a protected one that changes only through a
// separate review. THIS route is not protected, already imports requireAdmin
// from _lib/admin.js, and already answers an admin-only GET. Folding in here
// costs nothing against the budget.
//
// ── WHY import() AND NOT A GENERATED JSON ──────────────────────────────────
// A generator can go stale. If pipeline.js were edited without re-running it,
// the board would show an old backlog with every check green. import() of a
// literal path cannot go stale. It is INSIDE this branch rather than at module
// scope so the hot POST path never parses a large block of prose on a cold
// start, and so a deployment WITHOUT the modules still serves every other
// route on this function instead of failing to load at all.
//
// ── THE MODULES ARE NOT IN THE DEPLOYMENT ──────────────────────────────────
//
// src/data/pipeline.js and src/data/moduleBoard.js are gitignored: they exist
// on the maintainer's machine and in no clone of this public repository.
//
// SO IN PRODUCTION BOTH IMPORTS BELOW THROW, AND THAT IS THE EXPECTED STATE
// RATHER THAN A FAULT. It is caught by specifier and said out loud. WHAT IT
// MUST NEVER DO IS ANSWER 200 WITH EMPTY ARRAYS: an empty board is
// indistinguishable from "there is no work left", and a surface that cannot
// tell those two apart is a lie. A REAL failure — a syntax error in the
// module, a dependency of it missing — is still a 500, because it is still a
// fault; the two are told apart by the error's own `code` and the specifier it
// names, not by the wording of its message.
//
// pipeline.js DOES NOT MOVE. Composition scripts and several
// tests/unit/*.test.js files import it by that exact path, and they still run
// in full wherever it is present.

// The two specifiers serveBacklog() asks for, recognised in Node's own
// ERR_MODULE_NOT_FOUND. `err.url` is the resolved file: URL of the module that
// could not be found, which is the unambiguous half; the message is read as a
// fallback for a runtime that sets no `url`, and only the quoted specifier out
// of it, because matching the whole message would also match a missing
// DEPENDENCY of a board and report a real defect as a missing board.
const BOARD_MODULE = /[/\\]src[/\\]data[/\\](?:pipeline|moduleBoard)\.js$/
function isBoardModuleMissing(err) {
  if (err?.code !== 'ERR_MODULE_NOT_FOUND') return false
  if (err.url) return BOARD_MODULE.test(decodeURIComponent(String(err.url)))
  const named = /Cannot find module '([^']+)'/.exec(String(err?.message || ''))
  return Boolean(named && BOARD_MODULE.test(named[1]))
}

async function serveBacklog(req, res) {
  res.setHeader('Cache-Control', 'private, no-store')
  const admin = await requireAdmin(req)
  // 404, not 403 — see requireAdmin. A caller who is not the administrator
  // learns nothing about whether this surface exists, which matters more here
  // than on the diagnostic: the thing behind it is the whole engineering log.
  if (!admin.ok) return res.status(admin.status === 401 ? 404 : admin.status).json({ error: 'Not found' })

  try {
    const [pipeline, modules] = await Promise.all([
      import('../src/data/pipeline.js'),
      import('../src/data/moduleBoard.js'),
    ])
    // Named explicitly rather than spread, so a future export in either module
    // cannot be published by accident just because it was added to the file.
    return res.status(200).json({
      APP_CONDITION: pipeline.APP_CONDITION,
      PIPELINE_STAGES: pipeline.PIPELINE_STAGES,
      PIPELINE_PROCESSES: pipeline.PIPELINE_PROCESSES,
      NEXT_TODO: pipeline.NEXT_TODO,
      MODULE_BOARD: modules.MODULE_BOARD,
    })
  } catch (err) {
    // The board modules are absent from a deployment by design, so this is not
    // a fault. 501 rather than 200, so a caller that does not know about this
    // state fails loudly instead of rendering nothing and calling it an empty
    // backlog; and rather than 500, because nothing here is broken. `localOnly`
    // is the flag the Admin tabs branch on, and the message says which files
    // are missing so an empty queue is never mistaken for missing data.
    if (isBoardModuleMissing(err)) {
      return res.status(501).json({
        localOnly: true,
        modules: ['src/data/pipeline.js', 'src/data/moduleBoard.js'],
        error: 'The internal boards are not part of this deployment: their data files are kept out of '
          + 'this public repository, so this build has nothing to read. THIS IS NOT AN EMPTY BACKLOG — '
          + 'the rows exist on a checkout that has the files.',
      })
    }
    // Named in words rather than swallowed. A board that silently rendered zero
    // rows would read as "the backlog is empty", which is the most misleading
    // thing this surface could say.
    return failRequest(res, { status: 500, scope: 'ai internal boards', message: 'Could not load the boards. The error is in the server log.', err })
  }
}

// The checks that run before a quota unit is reserved: the request's own input,
// then the account's own attempt limits (see _lib/aiLimits.js). A malformed
// request does no provider work, so it is refused without being counted; a
// counted attempt is never given back, which is what the generation meter
// cannot do once it has refunded a failed call.
//
// The counters shared between people (address and site) are NOT spent here. A
// request the quota meter then refuses costs the provider nothing and must not
// use up an allowance other people rely on; refuseSharedAttempt spends them
// inside the metered run.
// Sends the refusal itself and returns true, or returns false to carry on.
async function refuseBeforeMeter(req, res, { task, db, uid, plan, authTimeMs }) {
  const invalid = task.validate ? task.validate(req.body) : null
  if (invalid) {
    res.status(400).json({ error: invalid })
    return true
  }
  const accountAgeMs = plan.id === 'pro' ? null : await accountAgeFor(adminAuth(), { uid, authTimeMs })
  const refused = await aiAccountRefusal(db, { uid, req, planId: plan.id, accountAgeMs })
  if (!refused) return false
  sendRefusal(res, refused)
  return true
}

// The address and site counters, spent once the quota unit is reserved and
// ahead of the provider call. It is the first thing the `run` callback of
// runMeteredTask does: when this sends a refusal the runner returns null, which
// makes runMeteredTask give the reserved unit back. Returns true when it sent
// the refusal.
async function refuseSharedAttempt(req, res, { db, plan }) {
  const refused = await aiSharedRefusal(db, { req, planId: plan.id })
  if (!refused) return false
  sendRefusal(res, refused)
  return true
}

function sendRefusal(res, refused) {
  if (refused.retryAfter) res.setHeader('Retry-After', String(refused.retryAfter))
  res.status(refused.status).json(refused.body)
}

// Per-visitor answer, so it must never be cached or shared between visitors.
function serveRegion(req, res) {
  res.setHeader('Cache-Control', 'private, no-store')
  return res.status(200).json({ blocked: geminiRegionBlocked(req.headers) })
}

export default async function handler(req, res) {
  // ── The Pipeline board ────────────────────────────────────────────────────
  // GET /api/ai?backlog=1. Ahead of the diagnostic because it is a different
  // question with the same gate; see serveBacklog above for why it lives here.
  if (req.method === 'GET' && 'backlog' in (req.query || {})) return serveBacklog(req, res)

  // GET /api/ai?region=1: does the Gemini region gate apply to this visitor? The
  // tool pages ask so they can show the explanation instead of an upload box.
  if (req.method === 'GET' && 'region' in (req.query || {})) return serveRegion(req, res)

  // ── This account's AI usage ───────────────────────────────────────────────
  // GET /api/ai?usage=1. Token required, read-only; see api/_lib/aiUsage.js. The
  // daily-usage documents are default-denied to clients, so this is the only way
  // the dashboard can show the account's own count rather than one browser's.
  if (req.method === 'GET' && 'usage' in (req.query || {})) {
    return serveUsage(req, res, {
      verifyIdToken: (token) => adminAuth().verifyIdToken(token),
      readUser: async (uid) => (await adminDb().doc(`users/${uid}`).get()).data(),
      readUsage: async (ids) => (await Promise.all(ids.map((id) => adminDb().doc(`daily-usage/${id}`).get()))).map((snap) => snap.data() || {}),
    })
  }

  // ── The Pro libraries ─────────────────────────────────────────────────────
  // GET /api/ai?library=palettes|gradients|prompts. Token + planForUser, like
  // the tasks below; see api/_lib/library/serve.js. Imported on demand so the
  // library data does not ride in this function's cold start.
  if (req.method === 'GET' && 'library' in (req.query || {})) {
    const { serveLibrary } = await import('./_lib/library/serve.js')
    return serveLibrary(req, res, {
      verifyIdToken: (token, checkRevoked) => adminAuth().verifyIdToken(token, checkRevoked),
      readUser: async (uid) => (await adminDb().doc(`users/${uid}`).get()).data(),
    })
  }

  // ── The Pro prompt previews ───────────────────────────────────────────────
  // GET /api/ai?proAsset=poster|anim|page&id=<prompt id>. Same token +
  // planForUser gate as the libraries; see api/_lib/library/proAssets.js.
  if (req.method === 'GET' && 'proAsset' in (req.query || {})) {
    const { serveProAsset } = await import('./_lib/library/proAssets.js')
    return serveProAsset(req, res, {
      verifyIdToken: (token, checkRevoked) => adminAuth().verifyIdToken(token, checkRevoked),
      readUser: async (uid) => (await adminDb().doc(`users/${uid}`).get()).data(),
    })
  }

  // ── The Pro export documents ───────────────────────────────────────────────
  // POST /api/ai?export=document { format, projectName, design }. Token +
  // planForUser, like the libraries above, and not metered: it reads one user
  // document and builds a string. The design system book and the brand
  // guidelines are built HERE and nowhere else, so the Pro check cannot be
  // skipped by calling a generator in the browser; see api/_lib/exportDocument.js.
  // Imported on demand so the generators do not ride in this function's cold start.
  if (req.method === 'POST' && req.query?.export === 'document') {
    const { serveExportDocument } = await import('./_lib/exportDocument.js')
    return serveExportDocument(req, res, {
      verifyIdToken: (token, checkRevoked) => adminAuth().verifyIdToken(token, checkRevoked),
      credentialProblem,
      readUser: async (uid) => (await adminDb().doc(`users/${uid}`).get()).data(),
      // The themed exports (body { theme, row, format }) count against a per-account window; see exportThemeRoute.js.
      consume: async (opts) => (await import('./_lib/rateLimit.js')).consume(adminDb(), opts),
    })
  }

  // The Export dialog's live page previews: POST /api/ai?export=live-preview { theme, page, brand }. Same token + plan gate as the
  // document above, and a Free account on a Pro template gets a 403 with no page; see api/_lib/exportLivePreview.js.
  if (req.method === 'POST' && req.query?.export === 'live-preview') {
    const { serveExportLivePreview } = await import('./_lib/exportLivePreview.js')
    return serveExportLivePreview(req, res, {
      verifyIdToken: (token, checkRevoked) => adminAuth().verifyIdToken(token, checkRevoked),
      credentialProblem,
      readUser: async (uid) => (await adminDb().doc(`users/${uid}`).get()).data(),
      consume: async (opts) => (await import('./_lib/rateLimit.js')).consume(adminDb(), opts),
    })
  }

  // ── The Pro icon PNG and emoji art exports ─────────────────────────────────
  // POST /api/ai?export=glyph { kind, ... }. Token + planForUser through requireProUser, like the
  // libraries; see api/_lib/library/glyphExport.js.
  if (req.method === 'POST' && req.query?.export === 'glyph') {
    const { serveGlyphExport } = await import('./_lib/library/glyphExport.js')
    return serveGlyphExport(req, res, {
      verifyIdToken: (token, checkRevoked) => adminAuth().verifyIdToken(token, checkRevoked),
      readUser: async (uid) => (await adminDb().doc(`users/${uid}`).get()).data(),
    })
  }

  // ── The clean page previews of a Pro export theme ─────────────────────────
  // GET /api/ai?export=preview&theme=&row=&n=&dpr=2. The bearer header is the check, so there is no signed URL; the
  // picture is the 2x of a page of a Pro pair, sent to a Pro account only. See api/_lib/exportPreview.js.
  if (req.method === 'GET' && req.query?.export === 'preview') {
    const { serveExportPreview } = await import('./_lib/exportPreview.js')
    return serveExportPreview(req, res, {
      verifyIdToken: (token, checkRevoked) => adminAuth().verifyIdToken(token, checkRevoked),
      credentialProblem,
      readUser: async (uid) => (await adminDb().doc(`users/${uid}`).get()).data(),
    })
  }

  // ── The soft stand-in for a locked palette ─────────────────────────────
  // GET /api/ai?palettePreview=<library id>. No token: a Free or signed-out viewer is who it is for,
  // and what it returns is a soft wash, never a colour; see api/_lib/library/preview.js.
  if (req.method === 'GET' && 'palettePreview' in (req.query || {})) {
    const [{ servePalettePreview }, { loadLibrary }] = await Promise.all([
      import('./_lib/library/preview.js'),
      import('./_lib/library/load.js'),
    ])
    const lib = await loadLibrary()
    if (lib.source === 'missing') return res.status(503).json({ error: 'Library unavailable' })
    return servePalettePreview(req, res, lib.LIBRARY_PALETTES)
  }

  // ── The animated icon sets (Pro) ──────────────────────────────────────────
  // GET /api/ai?animatedIcons=<prefix>[&icons=a,b,c]. Same token + planForUser
  // gate as the libraries; see api/_lib/icons/animated.js.
  if (req.method === 'GET' && 'animatedIcons' in (req.query || {})) {
    const { serveAnimatedIcons } = await import('./_lib/icons/animated.js')
    return serveAnimatedIcons(req, res, {
      verifyIdToken: (token, checkRevoked) => adminAuth().verifyIdToken(token, checkRevoked),
      readUser: async (uid) => (await adminDb().doc(`users/${uid}`).get()).data(),
    })
  }

  // ── Config health check ───────────────────────────────────────────────────
  // GET /api/ai?diag=1 reports whether the AI keys and the Firebase credential
  // are present and valid — presence and length only, never a value.
  //
  // GATED ON A VERIFIED ADMINISTRATOR, not on a shared string: a string in this
  // file would be a published password, and this endpoint enumerates which of
  // the deployment's secrets exist. It uses the same allowlist +
  // email_verified check as /api/verify-admin.
  //
  // The break-glass matters and is not laziness. The single most useful thing
  // this endpoint reports is "the Firebase credential is broken" — and admin
  // auth runs on that same credential, so gating solely on it would make the
  // diagnostic unreachable in the one situation it exists for. DIAG_CODE is a
  // server-only env var with NO default: unset (the shipped state) means the
  // break-glass does not exist and admin auth is the only way in.
  if (req.method === 'GET') {
    res.setHeader('Cache-Control', 'private, no-store')
    if (!('diag' in (req.query || {}))) {
      res.setHeader('Allow', 'POST')
      return res.status(405).json({ error: 'Method not allowed' })
    }
    // The code is read from the x-diag-code header only. A query string is
    // written to request logs; a header is not. `?diag=` just selects the
    // diagnostic, so a code sent there never opens it.
    const breakGlass = process.env.DIAG_CODE
    const sentCode = req.headers?.['x-diag-code']
    const codeMatches = Boolean(breakGlass) && typeof sentCode === 'string' && timingSafeEqual(sentCode, breakGlass)
    if (!codeMatches) {
      const admin = await requireAdmin(req)
      // 404 rather than 403 — see requireAdmin. A caller who is not the
      // administrator learns nothing about whether this surface exists.
      if (!admin.ok) return res.status(admin.status === 401 ? 404 : admin.status).json({ error: 'Not found' })
    }
    let cred
    try { cred = credentialProblem() || 'ok' } catch (e) { cred = 'error: ' + String(e?.message || e).slice(0, 120) }
    return res.status(200).json({
      openrouterKey: OPENROUTER_KEY ? `set (${OPENROUTER_KEY.length} chars)` : 'MISSING',
      openrouterModel: OPENROUTER_MODEL,
      geminiKey: GEMINI_KEY ? `set (${GEMINI_KEY.length} chars)` : 'MISSING',
      firebaseCredential: cred,
      node: process.version,
      // The key rows above report EXISTENCE, which is what a revoked key also
      // looks like. This one reports what the key did on real traffic, and it is
      // the only thing here that can tell a live OpenRouter from a dead one.
      providerHealth: await readProviderHealth(),
    })
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return res.status(405).json({ error: 'Method not allowed' })
  }

  // ── Authentication comes FIRST ────────────────────────────────────────────
  // Ahead of the task lookup, and — the part that matters — ahead of
  // task.configured(). Run after it, the ordering would be a secret
  // oracle: an anonymous POST that answered 401 would mean "that provider's key is
  // set", and one that answered 500 ("AI is not configured on the server:
  // GEMINI_API_KEY is missing") would mean it is not. Because each task declares its
  // OWN configured() — the vision tasks need Gemini, generate-prompt takes
  // either — three unauthenticated requests enumerated which provider keys the
  // deployment holds. No key VALUE ever leaked, only its existence, which is
  // exactly the leak /api/ai?diag=1 was locked behind an admin gate to stop:
  // "the endpoint enumerates which of the deployment's secrets exist".
  //
  // An anonymous caller now gets 401 for every task, in every configuration
  // state, and learns nothing. The diagnostic value is NOT lost — see the
  // configured() check below, which still runs, just for a verified caller.
  const authHeader = req.headers.authorization
  if (!authHeader?.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required' })
  }

  let uid, email, emailVerified, authTimeMs
  try {
    const decoded = await adminAuth().verifyIdToken(authHeader.slice(7))
    uid = decoded.uid
    // Only trust the email for entitlements when Firebase has verified it —
    // an unverified signup could otherwise claim someone else's address.
    email = decoded.email_verified ? decoded.email : null
    emailVerified = decoded.email_verified === true
    authTimeMs = (Number(decoded.auth_time) || 0) * 1000
  } catch {
    // This 500 reports the state of FIREBASE_SERVICE_ACCOUNT_KEY to a caller who
    // has not proved anything, and that is deliberate rather than an oversight
    // of the same class as the one above. When the credential is broken,
    // verifyIdToken fails for EVERYONE — the endpoint is 100% unusable, so its
    // brokenness is already plain from outside and the message adds no hidden
    // fact. It is also the one diagnostic that survives a broken credential,
    // which is the same reason the diag break-glass exists at all.
    const cp = credentialProblem()
    if (cp) return res.status(500).json({ error: cp })
    return res.status(401).json({ error: 'Invalid or expired session — sign out and back in.' })
  }

  const task = TASKS[req.body?.task]
  if (!task) {
    return res.status(400).json({ error: `Unknown task — expected one of: ${Object.keys(TASKS).join(', ')}` })
  }

  // Region gate. After auth on purpose (an anonymous caller still gets 401 and
  // learns nothing), before the quota reservation and any provider fetch, so a
  // refused request costs nothing. Gemini-only tasks refuse outright; a task
  // with an OpenRouter key skips the Gemini fallback instead (see the run fns).
  if (geminiRegionBlocked(req.headers) && (task.geminiOnly || !OPENROUTER_KEY)) {
    res.setHeader('Cache-Control', 'no-store')
    return res.status(REGION_BLOCKED_STATUS).json({ error: REGION_BLOCKED_ERROR, code: REGION_BLOCKED_CODE, quotaSpent: false })
  }

  // …and only now, to a caller Firebase has vouched for, does the server say
  // anything about which provider keys it holds. A signed-in user staring at a
  // broken deployment still gets the specific, actionable message naming the
  // missing env var, which is the whole reason this check has its own text.
  if (!task.configured()) return res.status(500).json({ error: task.configError })

  // Per-user daily cap — every task is a paid provider call, so an
  // authenticated user can't run any of them past their plan's limit.
  const fireDb = adminDb()
  const toolId = task.toolId
  const date = todayStr()

  // ── the Brand Starter's own meter ─────────────────────────────────────────
  //
  // ONE bucket, chosen by plan: a free account counts against `uid_life`, which
  // never resets, and a Pro account against the same `uid_m2026-09` document
  // every other AI task already uses. Both live in `daily-usage`, which is
  // absent from firestore.rules and therefore default-denied to every client —
  // only the Admin SDK, which bypasses rules, can read or write it. That is
  // what keeps this clear of a rules change, and rules changes are
  // published separately.
  //
  // The response carries the count back so the UI can show what is left
  // without ever reading the collection itself.
  if (task.quota === 'generation') {
    let plan, subscription, lifetimeEntitlement
    try {
      const snap = await fireDb.doc(`users/${uid}`).get()
      subscription = snap.data()?.subscription || null
      lifetimeEntitlement = snap.data()?.lifetimeEntitlement || null
      plan = planForUser({ subscription, lifetimeEntitlement, email })
    } catch (e) {
      return failRequest(res, { status: 500, scope: 'ai plan read', message: STORE_READ_ERROR, err: e })
    }

    // Before the meter is touched, so a refused request reserves nothing.
    const unverified = emailGateBody({ emailVerified, subscription, lifetimeEntitlement })
    if (unverified) return res.status(403).json(unverified)

    if (await refuseBeforeMeter(req, res, { task, db: fireDb, uid, plan, authTimeMs })) return

    const bucket = generationBucket(plan.id, monthStr())
    const ref = fireDb.doc(`daily-usage/${uid}_${bucket.suffix}`)

    // The unit is RESERVED before the provider is called, inside a transaction,
    // and given back if nothing was generated — see runMeteredTask in
    // _lib/aiGeneration.js for why a read-then-increment could not hold a cap.
    // This bucket is the one where it bit hardest: a free account's allowance is
    // ONE, so any concurrency at all doubled it.
    const meters = [{ ref, field: toolId, limit: bucket.limit, period: bucket.period }]
    const metered = await runMeteredTask({
      db: fireDb,
      meters,
      run: async ([used]) => {
        // The unit is reserved, so this request is about to cost the provider:
        // only now are the shared counters spent. A refusal returns null and
        // runMeteredTask refunds the unit.
        if (await refuseSharedAttempt(req, res, { db: fireDb, plan })) return null
        res.setHeader('Cache-Control', 'no-store')
        const generated = await task.run(req, res, { plan, bucket, used })
        // A runner that answered for itself — every failure path above does —
        // has already sent a response, and NOTHING is counted. Returning null
        // is what makes runMeteredTask refund the reservation, so
        // "a failed request must not consume a free user's single use" holds.
        if (!generated || generated === res || res.writableEnded || res.headersSent) return null
        return generated
      },
    })

    if (metered.storeError) {
      return failRequest(res, { status: 500, scope: 'ai usage read', message: STORE_READ_ERROR, err: metered.storeError })
    }
    if (!metered.ok) {
      return res.status(429).json({
        error: exhaustedError(plan.id),
        generation: { used: metered.counts[0], limit: bucket.limit, remaining: 0, period: bucket.period },
        plan: plan.id,
      })
    }
    if (!metered.result) return

    return res.status(200).json(metered.result)
  }

  const usageRef = fireDb.doc(`daily-usage/${uid}_${date}`)
  const monthRef = fireDb.doc(`daily-usage/${uid}_${monthStr()}`)
  let plan, limit, monthLimit, subscription, lifetimeEntitlement
  try {
    const userSnap = await fireDb.doc(`users/${uid}`).get()
    subscription = userSnap.data()?.subscription || null
    lifetimeEntitlement = userSnap.data()?.lifetimeEntitlement || null
    plan = planForUser({ subscription, lifetimeEntitlement, email })
    limit = dailyLimitFor(plan, toolId)
    monthLimit = monthlyLimitFor(plan, toolId)
  } catch (e) {
    return failRequest(res, { status: 500, scope: 'ai plan/usage read', message: STORE_READ_ERROR, err: e })
  }

  // Free use of a paid task needs a verified email; see _lib/emailGate.js. It
  // runs before the meters so a refused request reserves nothing.
  const blocked = emailGateBody({ emailVerified, subscription, lifetimeEntitlement })
  if (blocked) return res.status(403).json(blocked)

  if (await refuseBeforeMeter(req, res, { task, db: fireDb, uid, plan, authTimeMs })) return

  // BOTH ceilings are reserved in ONE transaction, month first. The order is the
  // reporting order: whichever is reached first is the one the message names,
  // and the message has to name WHICH period is exhausted and when it frees up —
  // "you have hit your limit" with no period and no reset time is the kind of
  // dead end that makes a paying user think the product is broken rather than
  // that they are being metered.
  //
  // One transaction over both, rather than two, because a monthly reservation
  // that succeeded while the daily one refused would meter a call that never
  // happened — the monthly ceiling would then fill from requests nobody ran.
  const meters = [
    { ref: monthRef, field: toolId, limit: monthLimit, period: 'month' },
    { ref: usageRef, field: toolId, limit, period: 'day' },
  ]
  const metered = await runMeteredTask({
    db: fireDb,
    meters,
    // Which document holds the per-day count of capped refunds, if the task has one.
    cap: task.cutoffRefundCap ? { ref: usageRef, ...task.cutoffRefundCap } : undefined,
    run: async ([monthUsed, used], { refundCapped }) => {
      // Reserved, so about to cost the provider: spend the shared counters now.
      // A refusal returns null and runMeteredTask refunds both reserved units.
      if (await refuseSharedAttempt(req, res, { db: fireDb, plan })) return null
      res.setHeader('Cache-Control', 'no-store')
      // Task runners either send an error response themselves (and return the
      // res object / undefined) or return the success payload for the shared
      // tail. `used`/`monthUsed` are the counts as they were BEFORE the
      // reservation, so the runners' `used + 1` arithmetic is unchanged.
      const result = await task.run(req, res, { plan, limit, used, monthUsed, monthLimit, refundCapped })
      if (!result || result === res || res.writableEnded || res.headersSent) return null
      return result
    },
  })

  if (metered.storeError) {
    return failRequest(res, { status: 500, scope: 'ai plan/usage read', message: STORE_READ_ERROR, err: metered.storeError })
  }

  if (!metered.ok) {
    const [monthUsed, used] = metered.counts
    const day = metered.blocked.period === 'day'
    return res.status(429).json({
      error: day
        ? task.limitError
        : `You've used all ${monthLimit} AI generations in your plan this month. It resets on the 1st.`,
      usage: { used, limit, remaining: 0, monthUsed, monthLimit, period: metered.blocked.period },
      plan: plan.id,
    })
  }

  if (!metered.result) return

  return res.status(200).json(metered.result)
}
