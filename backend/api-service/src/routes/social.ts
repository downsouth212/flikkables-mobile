import { Hono, type Context } from 'hono'
import { and, asc, count, desc, eq, gt, isNull, or, sql } from 'drizzle-orm'
import type { HonoEnv } from '../env'
import { authMiddleware } from '../middleware/auth'
import { blockedUsers, cardLikes, chatMessages, friendships, profiles } from '../db/schema'
import { db } from './game'

type Ctx = Context<HonoEnv>

export const socialRoutes = new Hono<HonoEnv>()
socialRoutes.use('/game/owners/:id/like', authMiddleware)
socialRoutes.use('/game/chat', authMiddleware)
socialRoutes.use('/game/chat/*', authMiddleware)

// ---------- Card likes ----------

export async function likeInfo(c: Ctx, ownerId: string, userId: string) {
  const d = db(c)
  const [total] = await d.select({ n: count() }).from(cardLikes).where(eq(cardLikes.owner_id, ownerId))
  const [mine] = await d.select({ id: cardLikes.id }).from(cardLikes).where(and(eq(cardLikes.owner_id, ownerId), eq(cardLikes.liker_id, userId)))
  return { likes: total?.n ?? 0, liked: !!mine }
}

socialRoutes.post('/game/owners/:id/like', async (c) => {
  const userId = c.get('userId')
  const ownerId = c.req.param('id')
  if (ownerId === userId) return c.json({ error: "You can't like your own card." }, 400)
  const d = db(c)
  const [owner] = await d.select({ user_id: profiles.user_id }).from(profiles).where(eq(profiles.user_id, ownerId))
  if (!owner) return c.json({ error: 'That player is gone.' }, 404)
  await d.insert(cardLikes).values({ liker_id: userId, owner_id: ownerId }).onConflictDoNothing()
  return c.json(await likeInfo(c, ownerId, userId))
})

socialRoutes.delete('/game/owners/:id/like', async (c) => {
  const userId = c.get('userId')
  const ownerId = c.req.param('id')
  await db(c).delete(cardLikes).where(and(eq(cardLikes.owner_id, ownerId), eq(cardLikes.liker_id, userId)))
  return c.json(await likeInfo(c, ownerId, userId))
})

// ---------- Friend chat ----------

const MAX_BODY = 500

async function areFriends(c: Ctx, a: string, b: string) {
  const [row] = await db(c)
    .select({ id: friendships.id })
    .from(friendships)
    .where(
      and(
        eq(friendships.status, 'accepted'),
        or(and(eq(friendships.requester_id, a), eq(friendships.addressee_id, b)), and(eq(friendships.requester_id, b), eq(friendships.addressee_id, a))),
      ),
    )
  return !!row
}

async function isBlocked(c: Ctx, a: string, b: string) {
  const [row] = await db(c)
    .select({ id: blockedUsers.id })
    .from(blockedUsers)
    .where(or(and(eq(blockedUsers.blocker_id, a), eq(blockedUsers.blocked_id, b)), and(eq(blockedUsers.blocker_id, b), eq(blockedUsers.blocked_id, a))))
  return !!row
}

function chatOpen(p: { chat_enabled: boolean; chat_muted_ids: string[] }, other: string) {
  return p.chat_enabled && !p.chat_muted_ids.includes(other)
}

/** Why two players can't chat right now, or null when they can. */
async function chatBlocker(c: Ctx, me: string, friend: string) {
  const d = db(c)
  const rows = await d
    .select({ user_id: profiles.user_id, display_name: profiles.display_name, chat_enabled: profiles.chat_enabled, chat_muted_ids: profiles.chat_muted_ids })
    .from(profiles)
    .where(or(eq(profiles.user_id, me), eq(profiles.user_id, friend)))
  const mine = rows.find((r) => r.user_id === me)
  const theirs = rows.find((r) => r.user_id === friend)
  if (!mine || !theirs) return { error: 'That player is gone.', mine, theirs }
  if (!(await areFriends(c, me, friend)) || (await isBlocked(c, me, friend))) return { error: 'You can only chat with your friends.', mine, theirs }
  if (!mine.chat_enabled) return { error: 'Chat is turned off. Turn it on in Friends to send messages.', mine, theirs }
  if (mine.chat_muted_ids.includes(friend)) return { error: `Chat with ${theirs.display_name} is turned off.`, mine, theirs }
  if (!chatOpen(theirs, me)) return { error: `${theirs.display_name} isn't taking messages right now.`, mine, theirs }
  return { error: null, mine, theirs }
}

socialRoutes.get('/game/chat', async (c) => {
  const userId = c.get('userId')
  const d = db(c)
  const [me] = await d.select({ chat_enabled: profiles.chat_enabled, chat_muted_ids: profiles.chat_muted_ids }).from(profiles).where(eq(profiles.user_id, userId))
  const unread = await d
    .select({ from_user_id: chatMessages.from_user_id, n: sql<number>`count(*)::int` })
    .from(chatMessages)
    .where(and(eq(chatMessages.to_user_id, userId), isNull(chatMessages.read_at)))
    .groupBy(chatMessages.from_user_id)
  return c.json({
    enabled: me?.chat_enabled ?? true,
    muted_ids: me?.chat_muted_ids ?? [],
    unread: Object.fromEntries(unread.filter((u) => !(me?.chat_muted_ids ?? []).includes(u.from_user_id)).map((u) => [u.from_user_id, u.n])),
  })
})

socialRoutes.put('/game/chat/settings', async (c) => {
  const userId = c.get('userId')
  const body = await c.req.json<{ enabled?: boolean; friend_id?: string; friend_enabled?: boolean }>()
  const d = db(c)
  const [me] = await d.select({ chat_muted_ids: profiles.chat_muted_ids }).from(profiles).where(eq(profiles.user_id, userId))
  if (!me) return c.json({ error: 'Finish setting up first.' }, 400)
  let muted = me.chat_muted_ids
  if (body.friend_id && typeof body.friend_enabled === 'boolean') {
    muted = body.friend_enabled ? muted.filter((id) => id !== body.friend_id) : [...new Set([...muted, body.friend_id])]
  }
  const [updated] = await d
    .update(profiles)
    .set({ chat_muted_ids: muted, ...(typeof body.enabled === 'boolean' ? { chat_enabled: body.enabled } : {}) })
    .where(eq(profiles.user_id, userId))
    .returning({ chat_enabled: profiles.chat_enabled, chat_muted_ids: profiles.chat_muted_ids })
  return c.json({ enabled: updated?.chat_enabled ?? true, muted_ids: updated?.chat_muted_ids ?? muted })
})

socialRoutes.get('/game/chat/:friendId', async (c) => {
  const userId = c.get('userId')
  const friend = c.req.param('friendId')
  const since = c.req.query('since')
  const check = await chatBlocker(c, userId, friend)
  if (!check.theirs) return c.json({ error: 'That player is gone.' }, 404)
  const d = db(c)
  const pair = or(
    and(eq(chatMessages.from_user_id, userId), eq(chatMessages.to_user_id, friend)),
    and(eq(chatMessages.from_user_id, friend), eq(chatMessages.to_user_id, userId)),
  )
  const sinceDate = since ? new Date(since) : null
  const rows =
    sinceDate && !Number.isNaN(sinceDate.getTime())
      ? await d.select().from(chatMessages).where(and(pair, gt(chatMessages.created_at, sinceDate))).orderBy(asc(chatMessages.created_at)).limit(100)
      : (await d.select().from(chatMessages).where(pair).orderBy(desc(chatMessages.created_at)).limit(100)).reverse()
  await d
    .update(chatMessages)
    .set({ read_at: new Date() })
    .where(and(eq(chatMessages.from_user_id, friend), eq(chatMessages.to_user_id, userId), isNull(chatMessages.read_at)))
  return c.json({
    friend: { user_id: friend, display_name: check.theirs.display_name },
    can_send: check.error === null,
    reason: check.error,
    friend_enabled: check.mine ? !check.mine.chat_muted_ids.includes(friend) : true,
    messages: rows.map((m) => ({ id: m.id, mine: m.from_user_id === userId, body: m.body, created_at: m.created_at.toISOString() })),
  })
})

socialRoutes.post('/game/chat/:friendId', async (c) => {
  const userId = c.get('userId')
  const friend = c.req.param('friendId')
  const body = await c.req.json<{ body?: string }>()
  const text = (body.body ?? '').trim().slice(0, MAX_BODY)
  if (!text) return c.json({ error: 'Write a message first.' }, 400)
  const check = await chatBlocker(c, userId, friend)
  if (check.error) return c.json({ error: check.error }, 400)
  const [m] = await db(c).insert(chatMessages).values({ from_user_id: userId, to_user_id: friend, body: text }).returning()
  return c.json({ message: m ? { id: m.id, mine: true, body: m.body, created_at: m.created_at.toISOString() } : null })
})
