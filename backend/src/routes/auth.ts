import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import bcrypt from 'bcryptjs'
import { z } from 'zod'
import { createToken, requireAuth, revokeToken } from '../auth.js'
import { HttpError } from '../http.js'
import { publicUser, readStore } from '../store.js'

const router = Router()
const loginLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 12, standardHeaders: 'draft-8', legacyHeaders: false })
const credentialsSchema = z.object({
  email: z.string().email().max(254),
  password: z.string().min(1).max(128),
})

router.post('/login', loginLimit, async (request, response) => {
  const parsed = credentialsSchema.safeParse(request.body)
  if (!parsed.success) throw new HttpError(400, 'Enter a valid email address and password')

  const store = await readStore()
  const user = store.users.find((candidate) => candidate.email.toLowerCase() === parsed.data.email.toLowerCase())
  if (!user || user.status !== 'active' || !user.passwordHash || !await bcrypt.compare(parsed.data.password, user.passwordHash)) {
    throw new HttpError(401, 'Email or password is incorrect')
  }

  const session = createToken(user.id)
  response.json({ token: session.token, user: publicUser(user) })
})

router.get('/me', requireAuth, (request, response) => {
  response.json({ user: request.authUser })
})

router.post('/logout', requireAuth, async (request, response) => {
  if (request.tokenId) await revokeToken(request.tokenId)
  response.status(204).end()
})

export default router
