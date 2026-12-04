import { randomUUID } from 'node:crypto'
import type { RequestHandler } from 'express'
import jwt from 'jsonwebtoken'
import { HttpError } from './http.js'
import { publicUser, readStore, withStoreLock, writeStore } from './store.js'

const jwtSecret = process.env.JWT_SECRET || 'development-secret-change-before-deploy'

if (process.env.NODE_ENV === 'production' && !process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET is required in production')
}

export function createToken(userId: string) {
  const tokenId = randomUUID()
  const token = jwt.sign({ sub: userId, jti: tokenId }, jwtSecret, { expiresIn: '12h' })
  return { token, tokenId }
}

export const requireAuth: RequestHandler = async (request, _response, next) => {
  const authorization = request.header('authorization')
  if (!authorization?.startsWith('Bearer ')) throw new HttpError(401, 'Sign in to continue')

  try {
    const token = authorization.slice('Bearer '.length)
    const payload = jwt.verify(token, jwtSecret)
    if (typeof payload === 'string' || typeof payload.sub !== 'string' || typeof payload.jti !== 'string') {
      throw new HttpError(401, 'Invalid session')
    }

    const store = await readStore()
    if (store.revokedTokens.includes(payload.jti)) throw new HttpError(401, 'Session has expired')
    const user = store.users.find((candidate) => candidate.id === payload.sub && candidate.status === 'active')
    if (!user) throw new HttpError(401, 'Account is unavailable')

    request.authUser = publicUser(user)
    request.tokenId = payload.jti
    next()
  } catch (error) {
    if (error instanceof HttpError) throw error
    throw new HttpError(401, 'Invalid or expired session')
  }
}

export function requireRole(...roles: Array<'admin' | 'seller' | 'buyer'>): RequestHandler {
  return (request, _response, next) => {
    if (!request.authUser || !roles.includes(request.authUser.role)) {
      next(new HttpError(403, 'You do not have permission to perform this action'))
      return
    }
    next()
  }
}

export async function revokeToken(tokenId: string) {
  await withStoreLock(async () => {
    const store = await readStore()
    if (!store.revokedTokens.includes(tokenId)) store.revokedTokens.push(tokenId)
    await writeStore(store)
  })
}
