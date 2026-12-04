import { Router } from 'express'
import { randomUUID } from 'node:crypto'
import bcrypt from 'bcryptjs'
import { z } from 'zod'
import { requireAuth, requireRole } from '../auth.js'
import { HttpError } from '../http.js'
import { publicUser, readStore, withStoreLock, writeStore } from '../store.js'

const router = Router()
const createUserSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().email().max(254),
  phone: z.string().trim().max(30).default(''),
  password: z.string().min(8).max(128),
  role: z.enum(['admin', 'seller', 'buyer']),
  sellerName: z.string().trim().max(100).optional(),
})
const updateUserSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  email: z.string().email().max(254).optional(),
  phone: z.string().trim().max(30).optional(),
  password: z.string().min(8).max(128).optional(),
  role: z.enum(['admin', 'seller', 'buyer']).optional(),
  status: z.enum(['active', 'blocked']).optional(),
  sellerName: z.string().trim().max(100).nullable().optional(),
}).refine((value) => Object.keys(value).length > 0)

router.use(requireAuth)

router.get('/users', requireRole('admin'), async (_request, response) => {
  const store = await readStore()
  response.json(store.users.map(publicUser))
})

router.post('/users', requireRole('admin'), async (request, response) => {
  const parsed = createUserSchema.safeParse(request.body)
  if (!parsed.success) throw new HttpError(400, 'Provide valid account details and a password of at least 8 characters')
  const user = await withStoreLock(async () => {
    const store = await readStore()
    if (store.users.some((candidate) => candidate.email.toLowerCase() === parsed.data.email.toLowerCase())) {
      throw new HttpError(409, 'An account with that email already exists')
    }
    const created = {
      id: `user_${randomUUID()}`,
      name: parsed.data.name,
      email: parsed.data.email,
      phone: parsed.data.phone,
      passwordHash: await bcrypt.hash(parsed.data.password, 12),
      role: parsed.data.role,
      sellerName: parsed.data.role === 'seller' ? parsed.data.sellerName || parsed.data.name : null,
      status: 'active' as const,
      createdAt: new Date().toISOString(),
    }
    store.users.push(created)
    await writeStore(store)
    return created
  })
  response.status(201).json(publicUser(user))
})

router.patch('/users/:id', requireRole('admin'), async (request, response) => {
  const parsed = updateUserSchema.safeParse(request.body)
  if (!parsed.success) throw new HttpError(400, 'Provide valid account fields to update')
  const user = await withStoreLock(async () => {
    const store = await readStore()
    const target = store.users.find((candidate) => candidate.id === request.params.id)
    if (!target) throw new HttpError(404, 'User not found')
    if (target.id === request.authUser!.id && (parsed.data.status === 'blocked' || parsed.data.role === 'seller' || parsed.data.role === 'buyer')) {
      throw new HttpError(409, 'You cannot block or change your own administrator account')
    }
    if (parsed.data.email && store.users.some((candidate) =>
      candidate.id !== target.id && candidate.email.toLowerCase() === parsed.data.email!.toLowerCase(),
    )) throw new HttpError(409, 'An account with that email already exists')

    const wasActiveAdmin = target.role === 'admin' && target.status === 'active'
    const willBeActiveAdmin = (parsed.data.role || target.role) === 'admin'
      && (parsed.data.status || target.status) === 'active'
    if (wasActiveAdmin && !willBeActiveAdmin
      && store.users.filter((candidate) => candidate.role === 'admin' && candidate.status === 'active').length <= 1) {
      throw new HttpError(409, 'The marketplace must have at least one active administrator')
    }

    if (parsed.data.password) target.passwordHash = await bcrypt.hash(parsed.data.password, 12)
    if (parsed.data.name !== undefined) target.name = parsed.data.name
    if (parsed.data.email !== undefined) target.email = parsed.data.email
    if (parsed.data.phone !== undefined) target.phone = parsed.data.phone
    if (parsed.data.role !== undefined) target.role = parsed.data.role
    if (parsed.data.status !== undefined) target.status = parsed.data.status
    if (target.role === 'seller') {
      if (parsed.data.sellerName !== undefined) target.sellerName = parsed.data.sellerName || target.name
      else if (!target.sellerName) target.sellerName = target.name
    } else {
      target.sellerName = null
    }
    await writeStore(store)
    return target
  })
  response.json(publicUser(user))
})

router.delete('/users/:id', requireRole('admin'), async (request, response) => {
  await withStoreLock(async () => {
    const store = await readStore()
    const target = store.users.find((candidate) => candidate.id === request.params.id)
    if (!target) throw new HttpError(404, 'User not found')
    if (target.id === request.authUser!.id) throw new HttpError(409, 'You cannot delete your own account')
    if (target.role === 'admin' && target.status === 'active'
      && store.users.filter((candidate) => candidate.role === 'admin' && candidate.status === 'active').length <= 1) {
      throw new HttpError(409, 'The marketplace must have at least one active administrator')
    }
    store.users = store.users.filter((candidate) => candidate.id !== target.id)
    delete store.carts[target.id]
    delete store.wishlists[target.id]
    for (const product of store.products) {
      if (product.sellerId === target.id) product.sellerId = null
    }
    await writeStore(store)
  })
  response.status(204).end()
})

router.get('/dashboard', requireRole('admin', 'seller'), async (request, response) => {
  const store = await readStore()
  const role = request.authUser!.role
  const products = role === 'admin'
    ? store.products
    : store.products.filter((product) => product.sellerId === request.authUser!.id)
  const orders = role === 'admin'
    ? store.orders
    : store.orders.filter((order) => order.items.some((item) => item.sellerId === request.authUser!.id))
  response.json({
    products: products.length,
    activeProducts: products.filter((product) => product.status === 'active').length,
    orders: orders.length,
    pendingOrders: orders.filter((order) => order.status === 'confirmed' || order.status === 'processing').length,
    revenue: orders.filter((order) => order.status !== 'cancelled')
      .reduce((sum, order) => sum + (role === 'admin'
        ? order.subtotal
        : order.items.filter((item) => item.sellerId === request.authUser!.id)
          .reduce((subtotal, item) => subtotal + item.price * item.quantity, 0)), 0),
    users: role === 'admin' ? store.users.length : undefined,
  })
})

export default router
