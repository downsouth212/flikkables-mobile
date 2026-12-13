import { Hono, type Context } from 'hono'
import { and, desc, eq, ne, or } from 'drizzle-orm'
import type { HonoEnv } from '../env'
import { authMiddleware } from '../middleware/auth'
import { admins, characterTemplates, flikkables, postcards, profiles, templateUnlocks, type CharacterTemplateRow, type PostcardRow } from '../db/schema'
import { adminRole } from '../game-admin'
import { newlyAi, NewlyAiError } from '../platform/ai'
import { NewlyEmailError, sendEmail } from '../platform/email'
import { Storage } from '../platform/storage'
import { db } from './game'

const AUTH_URL = 'https://auth-607304eb-c9a0-43e5-81da-53dd783f24f7-dev.api.newlyapp.com'
const RARITIES = ['common', 'uncommon', 'rare', 'epic', 'legendary']

export const extraRoutes = new Hono<HonoEnv>()
extraRoutes.use('/game/*', authMiddleware)
extraRoutes.use('/admin/*', authMiddleware)

type Ctx = Context<HonoEnv>

async function requireAdmin(c: Ctx) {
  return (await adminRole(c)) !== null
}

function settle(status: string) {
  return status === 'cancelled' ? 'failed' : status
}

const GEMINI_JOB = 'gemini'
const GEMINI_MODEL = 'gemini-nano-banana-3'
const GEMINI_TIMEOUT_MS = 3 * 60_000

function postcardKey(id: string) {
  return `postcards/${id}.jpg`
}

function toBase64(buf: ArrayBuffer) {
  const bytes = new Uint8Array(buf)
  let out = ''
  for (let i = 0; i < bytes.length; i += 0x8000) out += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(out)
}

interface GeminiStep {
  type?: string
  content?: { type?: string; data?: string; mime_type?: string }[]
}

// One image edit through Google's Gemini API (Nano Banana) at 1K, billed to the owner's own key.
async function geminiPostcard(key: string, prompt: string, photo: File) {
  const res = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
    method: 'POST',
    headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json', 'Api-Revision': '2026-05-20' },
    body: JSON.stringify({
      model: GEMINI_MODEL,
      input: [
        { type: 'image', mime_type: photo.type || 'image/jpeg', data: toBase64(await photo.arrayBuffer()) },
        { type: 'text', text: prompt },
      ],
      response_format: { type: 'image', mime_type: 'image/jpeg', aspect_ratio: '3:4', image_size: '1K' },
    }),
  })
  const data = (await res.json().catch(() => ({}))) as { steps?: GeminiStep[]; error?: { message?: string } }
  if (!res.ok) throw new Error(data.error?.message?.slice(0, 200) ?? `Image service error ${res.status}`)
  for (const step of data.steps ?? []) {
    if (step.type !== 'model_output') continue
    const image = step.content?.find((part) => part.type === 'image' && part.data)
    if (image?.data) return { mime: image.mime_type ?? 'image/jpeg', bytes: Uint8Array.from(atob(image.data), (ch) => ch.charCodeAt(0)) }
  }
  throw new Error('This photo couldn’t be turned into a postcard.')
}

async function refreshPostcards(c: Ctx, rows: PostcardRow[]) {
  const d = db(c)
  return Promise.all(
    rows.map(async (row) => {
      if (row.status === 'succeeded' || row.status === 'failed') return row
      if (row.job_id === GEMINI_JOB) {
        if (Date.now() - row.created_at.getTime() < GEMINI_TIMEOUT_MS) return row
        const [updated] = await d.update(postcards).set({ status: 'failed', error: 'The postcard took too long. Try again.' }).where(eq(postcards.id, row.id)).returning()
        return updated ?? row
      }
      try {
        const job = await newlyAi(c.env, row.user_id).get(row.job_id)
        const error = job.error === 'safety_flagged' ? 'This photo couldn’t be turned into a postcard.' : job.error
        const [updated] = await d.update(postcards).set({ status: settle(job.status), error }).where(eq(postcards.id, row.id)).returning()
        return updated ?? row
      } catch {
        return row
      }
    }),
  )
}

// A busy AI service is retried on the next refresh; anything else is a real failure.
function retryable(err: unknown) {
  return !(err instanceof NewlyAiError) || err.status === 429 || err.status === 409 || err.status >= 500
}

async function startTemplateJob(c: Ctx, row: CharacterTemplateRow) {
  const d = db(c)
  try {
    const job = await newlyAi(c.env, 'templates').generate(
      { model: 'image', prompt: row.prompt, width: 1024, height: 1024 },
      `tpl-${row.id}`,
    )
    const [updated] = await d
      .update(characterTemplates)
      .set({ job_id: job.id, status: settle(job.status), error: null })
      .where(eq(characterTemplates.id, row.id))
      .returning()
    return updated ?? row
  } catch (err) {
    const message = err instanceof Error ? err.message.slice(0, 200) : 'Image generation failed.'
    const [updated] = await d
      .update(characterTemplates)
      .set(retryable(err) ? { error: null } : { status: 'failed', error: message })
      .where(eq(characterTemplates.id, row.id))
      .returning()
    return updated ?? row
  }
}

async function refreshTemplates(c: Ctx, rows: CharacterTemplateRow[]) {
  const d = db(c)
  const out: CharacterTemplateRow[] = []
  // One at a time, so queued images start as the AI service frees up.
  for (const row of rows) {
    if (row.status === 'succeeded' || row.status === 'failed') {
      out.push(row)
      continue
    }
    if (!row.job_id) {
      out.push(await startTemplateJob(c, row))
      continue
    }
    try {
      const job = await newlyAi(c.env, 'templates').get(row.job_id)
      const [updated] = await d
        .update(characterTemplates)
        .set({ status: settle(job.status), error: job.error })
        .where(eq(characterTemplates.id, row.id))
        .returning()
      out.push(updated ?? row)
    } catch {
      out.push(row)
    }
  }
  return out
}

// ---------- Postcards ----------

extraRoutes.post('/game/postcards', async (c) => {
  const userId = c.get('userId')
  const d = db(c)
  const form = await c.req.formData()
  const photo = form.get('photo')
  const flikkableID = String(form.get('flikkable_id') ?? '')
  const location = String(form.get('location_name') ?? '').trim().slice(0, 80) || 'Somewhere'
  if (!(photo instanceof File)) return c.json({ error: 'Take a photo first.' }, 400)
  const [f] = await d.select().from(flikkables).where(eq(flikkables.id, flikkableID))
  if (!f) return c.json({ error: 'That Flikkable is gone.' }, 404)
  const [me] = await d.select().from(profiles).where(eq(profiles.user_id, userId))
  const prompt = `Redraw every person in this photo as a 3D animated movie character in the Disney/Pixar CGI style (like Encanto or Moana). This is the main change and it must be obvious at a glance: each person should clearly look like a rendered cartoon character, not a real photo. Give them big expressive eyes, smooth stylised skin, soft rounded simplified features and a friendly Pixar smile, while keeping them recognisable: the same hairstyle and hair colour, the same expression, pose and clothing, rendered in the same 3D animated style. A realistic, photographic face is wrong. Keep the background and the setting as the real photo. Then make it a travel postcard: add a decorative postcard border down the left side, stamp "${location}" at the bottom, and add a big, bold "${f.emoji}" character sticker in the top-right corner, about a quarter of the postcard's width. Keep the border, the stamp text and the sticker inside the frame with a little margin so nothing is cut off.`
  const key = c.env.GEMINI_API_KEY
  if (!key) return c.json({ error: 'Postcards are unavailable right now. Try again in a bit.' }, 503)
  const [card] = await d
    .insert(postcards)
    .values({
      flikkable_id: f.id,
      user_id: userId,
      user_name: me?.display_name ?? 'A player',
      owner_id: f.owner_id,
      character_name: f.name,
      character_emoji: f.emoji,
      place: location,
      job_id: GEMINI_JOB,
      status: 'running',
    })
    .returning()
  if (!card) return c.json({ error: 'Couldn’t start that postcard.' }, 500)
  const work = (async () => {
    try {
      const image = await geminiPostcard(key, prompt, photo)
      await new Storage(c.env).put('storage', postcardKey(card.id), image.bytes, { httpMetadata: { contentType: image.mime } })
      await d.update(postcards).set({ status: 'succeeded', error: null }).where(eq(postcards.id, card.id))
    } catch (err) {
      const raw = err instanceof Error ? err.message : ''
      const message = /prohibited|safety|blocked|unable to process/i.test(raw)
        ? 'This photo couldn’t be turned into a postcard. Try another one.'
        : 'The postcard couldn’t be made. Try again in a bit.'
      console.error('postcard generation failed', raw.slice(0, 300))
      await d.update(postcards).set({ status: 'failed', error: message }).where(eq(postcards.id, card.id))
    }
  })()
  c.executionCtx.waitUntil(work)
  return c.json({ postcard: card })
})

extraRoutes.get('/game/postcards', async (c) => {
  const userId = c.get('userId')
  const d = db(c)
  const rows = await d
    .select()
    .from(postcards)
    .where(or(eq(postcards.user_id, userId), and(eq(postcards.owner_id, userId), eq(postcards.sent_to_owner, true), ne(postcards.user_id, userId))))
    .orderBy(desc(postcards.created_at))
    .limit(200)
  const fresh = await refreshPostcards(c, rows)
  return c.json({
    mine: fresh.filter((p) => p.user_id === userId && p.status !== 'failed'),
    received: fresh.filter((p) => p.user_id !== userId && p.status === 'succeeded'),
  })
})

extraRoutes.get('/game/postcards/:id', async (c) => {
  const [row] = await db(c).select().from(postcards).where(eq(postcards.id, c.req.param('id')))
  if (!row) return c.json({ error: 'Postcard not found.' }, 404)
  const [fresh] = await refreshPostcards(c, [row])
  return c.json({ postcard: fresh })
})

extraRoutes.get('/game/postcards/:id/image', async (c) => {
  const [row] = await db(c).select().from(postcards).where(eq(postcards.id, c.req.param('id')))
  if (!row || row.status !== 'succeeded') return c.json({ error: 'Not ready.' }, 404)
  if (row.job_id === GEMINI_JOB) {
    const obj = await new Storage(c.env).get('storage', postcardKey(row.id))
    if (!obj) return c.json({ error: 'Not ready.' }, 404)
    return new Response(obj.body as unknown as ReadableStream, {
      headers: { 'Content-Type': obj.httpMetadata?.contentType ?? 'image/jpeg', 'Cache-Control': 'private, max-age=86400' },
    })
  }
  const res = await newlyAi(c.env, row.user_id).output(row.job_id)
  return new Response(res.body, {
    headers: { 'Content-Type': res.headers.get('Content-Type') ?? 'image/png', 'Cache-Control': 'private, max-age=86400' },
  })
})

extraRoutes.post('/game/postcards/:id/send', async (c) => {
  const userId = c.get('userId')
  const d = db(c)
  const [row] = await d.select().from(postcards).where(eq(postcards.id, c.req.param('id')))
  if (!row || row.user_id !== userId) return c.json({ error: 'Postcard not found.' }, 404)
  if (row.owner_id === userId) return c.json({ error: 'This one is yours already.' }, 400)
  const [updated] = await d.update(postcards).set({ sent_to_owner: true, sent_at: new Date() }).where(eq(postcards.id, row.id)).returning()
  return c.json({ postcard: updated })
})

// ---------- Templates (players) ----------

extraRoutes.get('/game/templates', async (c) => {
  const userId = c.get('userId')
  const d = db(c)
  const [rows, unlocks] = await Promise.all([
    d.select().from(characterTemplates).where(eq(characterTemplates.status, 'succeeded')).orderBy(desc(characterTemplates.created_at)).limit(100),
    d.select().from(templateUnlocks).where(eq(templateUnlocks.user_id, userId)),
  ])
  const unlocked = new Set(unlocks.map((u) => u.template_id))
  return c.json({
    templates: rows
      .filter((t) => t.is_published || unlocked.has(t.id))
      .map((t) => ({ ...t, unlocked: unlocked.has(t.id) })),
  })
})

extraRoutes.get('/game/templates/:id/image', async (c) => {
  const [row] = await db(c).select().from(characterTemplates).where(eq(characterTemplates.id, c.req.param('id')))
  if (!row || row.status !== 'succeeded') return c.json({ error: 'Not ready.' }, 404)
  const res = await newlyAi(c.env, 'templates').output(row.job_id)
  return new Response(res.body, {
    headers: { 'Content-Type': res.headers.get('Content-Type') ?? 'image/png', 'Cache-Control': 'private, max-age=604800' },
  })
})

extraRoutes.post('/game/templates/:id/unlock', async (c) => {
  const userId = c.get('userId')
  const d = db(c)
  const [t] = await d.select().from(characterTemplates).where(eq(characterTemplates.id, c.req.param('id')))
  if (!t) return c.json({ error: 'That character is gone.' }, 404)
  const [already] = await d
    .select()
    .from(templateUnlocks)
    .where(and(eq(templateUnlocks.user_id, userId), eq(templateUnlocks.template_id, t.id)))
  if (already) return c.json({ ok: true })
  const [me] = await d.select().from(profiles).where(eq(profiles.user_id, userId))
  if (!me) return c.json({ error: 'Finish setting up first.' }, 400)
  if (me.stamps < t.stamp_cost) return c.json({ error: `Not enough stamps! You need ${t.stamp_cost} but have ${me.stamps}` }, 400)
  await d.update(profiles).set({ stamps: me.stamps - t.stamp_cost }).where(eq(profiles.user_id, userId))
  await d.insert(templateUnlocks).values({ user_id: userId, template_id: t.id })
  return c.json({ ok: true })
})

// ---------- Templates (admin) ----------

extraRoutes.get('/admin/templates', async (c) => {
  if (!(await requireAdmin(c))) return c.json({ error: 'Admins only.' }, 403)
  const rows = await db(c).select().from(characterTemplates).orderBy(desc(characterTemplates.created_at)).limit(200)
  return c.json({ templates: await refreshTemplates(c, rows) })
})

extraRoutes.post('/admin/templates/generate', async (c) => {
  if (!(await requireAdmin(c))) return c.json({ error: 'Admins only.' }, 403)
  const body = await c.req.json<{ style?: string; count?: number; rarity?: string }>()
  const style = (body.style ?? '').trim().slice(0, 300)
  const count = Math.max(1, Math.min(10, Math.round(body.count ?? 5)))
  if (!style) return c.json({ error: 'Please enter a style description' }, 400)
  const picked = RARITIES.find((r) => r === body.rarity)
  const ai = newlyAi(c.env, 'templates')
  const d = db(c)
  const stamp = Date.now()
  const existing = await d.select({ name: characterTemplates.name }).from(characterTemplates).limit(300)
  const taken = new Set(existing.map((e) => e.name.toLowerCase()))
  // Each character gets its own subject so a batch never repeats itself: travel objects and
  // places as much as creatures (a suitcase, a globe, a hot air balloon).
  let ideas: { name: string; subject: string }[] = []
  try {
    let text = ''
    const stream = ai.streamText(
      {
        prompt: `Invent ${count} characters for a cute travel/adventure game where characters are flicked around the world. Style: ${style}.
Each character must be a DIFFERENT kind of thing; do not make them all animals. Mix living travel objects (a suitcase, a globe, a passport, a hot air balloon, a camera, a compass, a postcard, a paper plane, a backpack, a lighthouse, a snow globe, a tiny train) with the occasional creature, and never repeat a subject.
Give each a fun, memorable 1-2 word name. Do not use any of these taken names: ${[...taken].slice(0, 150).join(', ') || 'none'}.
Reply with only a JSON array: [{"name": "...", "subject": "a short description of what it is and one distinctive detail"}]`,
        maxTokens: 900,
      },
      `tplnames-${stamp}`,
    )
    for await (const chunk of stream) text += chunk
    const match = text.match(/\[[\s\S]*\]/)
    const parsed = match ? (JSON.parse(match[0]) as unknown[]) : []
    const seen = new Set<string>()
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue
      const { name, subject } = item as { name?: unknown; subject?: unknown }
      if (typeof name !== 'string' || typeof subject !== 'string') continue
      const key = name.trim().toLowerCase()
      const subjectKey = subject.trim().toLowerCase()
      if (!key || taken.has(key) || seen.has(key) || seen.has(subjectKey)) continue
      seen.add(key)
      seen.add(subjectKey)
      ideas.push({ name: name.trim(), subject: subject.trim().slice(0, 200) })
    }
  } catch {
    ideas = []
  }
  const FALLBACK = ['a cheerful little suitcase with travel stickers', 'a smiling globe with tiny legs', 'a striped hot air balloon', 'a passport with a winking face', 'a vintage camera with big eyes', 'a brass compass with a curly mustache', 'a folded paper plane', 'a red backpack with pockets', 'a snow globe with a tiny city', 'a little steam train']
  // Save every requested character first, then start as many images as the AI service accepts now.
  const rows = await d
    .insert(characterTemplates)
    .values(
      Array.from({ length: count }, (_, i) => {
        const idea = ideas[i] ?? { name: `Traveler ${stamp % 1000}-${i + 1}`, subject: FALLBACK[(stamp + i) % FALLBACK.length]! }
        return {
          name: idea.name.slice(0, 24),
          description: `${idea.subject.charAt(0).toUpperCase()}${idea.subject.slice(1)}, ready for adventure!`.slice(0, 200),
          prompt: `Single character only: ${idea.subject}, as a cute game character with a friendly face. Style: ${style}. Vibrant colors, plain white background, square format, one character centered, no text`,
          rarity: picked ?? RARITIES[Math.floor(Math.random() * RARITIES.length)]!,
          job_id: '',
          status: 'queued',
        }
      }),
    )
    .returning()
  const created: CharacterTemplateRow[] = []
  for (const row of rows) created.push(await startTemplateJob(c, row))
  return c.json({ templates: created })
})

extraRoutes.patch('/admin/templates/:id', async (c) => {
  if (!(await requireAdmin(c))) return c.json({ error: 'Admins only.' }, 403)
  const body = await c.req.json<{ is_published?: boolean; is_locked?: boolean; stamp_cost?: number; name?: string }>()
  const set: Partial<CharacterTemplateRow> = {}
  if (typeof body.is_published === 'boolean') set.is_published = body.is_published
  if (typeof body.is_locked === 'boolean') set.is_locked = body.is_locked
  if (typeof body.stamp_cost === 'number' && body.stamp_cost >= 0) set.stamp_cost = Math.round(Math.min(body.stamp_cost, 100000))
  if (typeof body.name === 'string' && body.name.trim()) set.name = body.name.trim().slice(0, 24)
  const [row] = await db(c).update(characterTemplates).set(set).where(eq(characterTemplates.id, c.req.param('id'))).returning()
  if (!row) return c.json({ error: 'Template not found.' }, 404)
  return c.json({ template: row })
})

extraRoutes.delete('/admin/templates/:id', async (c) => {
  if (!(await requireAdmin(c))) return c.json({ error: 'Admins only.' }, 403)
  const id = c.req.param('id')
  const d = db(c)
  await d.delete(templateUnlocks).where(eq(templateUnlocks.template_id, id))
  await d.delete(characterTemplates).where(eq(characterTemplates.id, id))
  return c.json({ ok: true })
})

// ---------- Users (admin) ----------

extraRoutes.post('/admin/invite', async (c) => {
  const role = await adminRole(c)
  if (!role) return c.json({ error: 'Admins only.' }, 403)
  const body = await c.req.json<{ email?: string; role?: 'user' | 'admin' }>()
  const email = (body.email ?? '').trim().toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return c.json({ error: 'Please enter an email' }, 400)
  if (body.role === 'admin') {
    if (role !== 'master') return c.json({ error: 'Only the master admin can invite admins.' }, 403)
    const [player] = await db(c).select({ user_id: profiles.user_id }).from(profiles).where(eq(profiles.email, email))
    await db(c)
      .insert(admins)
      .values({ email, role: 'admin', granted_by: c.get('email') ?? c.get('userId'), user_id: player?.user_id ?? null })
      .onConflictDoNothing()
  }
  try {
    await sendEmail(c.env, {
      to: email,
      subject: 'You’re invited to play Flikkables',
      text: `You’ve been invited to play Flikkables${body.role === 'admin' ? ' as an admin' : ''}.\n\nGet the Flikkables app and sign up with this email address (${email}) to start flikking characters around the world.`,
    })
  } catch (err) {
    const reason = err instanceof NewlyEmailError ? err.message : 'The invitation email couldn’t be sent.'
    return c.json({ ok: true, emailed: false, reason })
  }
  return c.json({ ok: true, emailed: true })
})

extraRoutes.post('/admin/dummy', async (c) => {
  if (!(await requireAdmin(c))) return c.json({ error: 'Admins only.' }, 403)
  const body = await c.req.json<{ email?: string; password?: string; name?: string }>()
  const email = (body.email ?? '').trim().toLowerCase()
  const password = body.password ?? ''
  const name = (body.name ?? '').trim().slice(0, 24)
  if (!email || !password || !name) return c.json({ error: 'Please fill in all fields' }, 400)
  if (password.length < 8) return c.json({ error: 'Password needs at least 8 characters.' }, 400)
  const res = await fetch(`${AUTH_URL}/api/auth/sign-up/email`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password, name }),
  })
  const data = (await res.json().catch(() => ({}))) as { user?: { id: string }; message?: string }
  if (!res.ok || !data.user) return c.json({ error: data.message ?? 'Couldn’t create that user.' }, 400)
  return c.json({ ok: true, user_id: data.user.id })
})
