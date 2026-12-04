import { Router } from 'express'
import { z } from 'zod'
import { requireAuth, requireRole } from '../auth.js'
import { HttpError } from '../http.js'
import { newId, readStore, withStoreLock, writeStore } from '../store.js'
import type { Order, OrderStatus } from '../types.js'

const cartRouter = Router()
const wishlistRouter = Router()
const ordersRouter = Router()
const quantitySchema = z.object({ quantity: z.number().int().min(1).max(1000) })
const addressSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  street: z.string().trim().min(5).max(200),
  city: z.string().trim().min(2).max(100),
  postal: z.string().trim().min(4).max(12),
})
const checkoutSchema = z.object({ address: addressSchema })
const statusSchema = z.object({ status: z.enum(['processing', 'shipped', 'delivered']) })

cartRouter.use(requireAuth, requireRole('buyer'))
cartRouter.get('/', async (request, response) => {
  const store = await readStore()
  const lines = store.carts[request.authUser!.id] || []
  const items = lines.flatMap((line) => {
    const product = store.products.find((candidate) => candidate.id === line.productId && candidate.status === 'active')
    return product ? [{ ...product, quantity: line.quantity }] : []
  })
  response.json({ items, subtotal: items.reduce((sum, item) => sum + item.price * item.quantity, 0) })
})

cartRouter.post('/', async (request, response) => {
  const parsed = z.object({ productId: z.string().min(1), quantity: quantitySchema.shape.quantity }).safeParse(request.body)
  if (!parsed.success) throw new HttpError(400, 'Provide a product and valid quantity')
  const cart = await withStoreLock(async () => {
    const store = await readStore()
    const product = store.products.find((candidate) => candidate.id === parsed.data.productId && candidate.status === 'active')
    if (!product) throw new HttpError(404, 'Product not found')
    const lines = store.carts[request.authUser!.id] || []
    const existing = lines.find((line) => line.productId === product.id)
    const nextQuantity = (existing?.quantity || 0) + parsed.data.quantity
    if (nextQuantity > product.stock) throw new HttpError(409, 'Requested quantity is not available')
    if (existing) existing.quantity = nextQuantity
    else lines.push({ productId: product.id, quantity: parsed.data.quantity })
    store.carts[request.authUser!.id] = lines
    await writeStore(store)
    return lines
  })
  response.json({ items: cart })
})

cartRouter.put('/:productId', async (request, response) => {
  const parsed = quantitySchema.safeParse(request.body)
  if (!parsed.success) throw new HttpError(400, 'Quantity must be a positive whole number')
  const lines = await withStoreLock(async () => {
    const store = await readStore()
    const product = store.products.find((candidate) => candidate.id === request.params.productId && candidate.status === 'active')
    if (!product) throw new HttpError(404, 'Product not found')
    if (parsed.data.quantity > product.stock) throw new HttpError(409, 'Requested quantity is not available')
    const cart = store.carts[request.authUser!.id] || []
    const line = cart.find((candidate) => candidate.productId === product.id)
    if (!line) throw new HttpError(404, 'Product is not in the cart')
    line.quantity = parsed.data.quantity
    store.carts[request.authUser!.id] = cart
    await writeStore(store)
    return cart
  })
  response.json({ items: lines })
})

cartRouter.delete('/:productId', async (request, response) => {
  await withStoreLock(async () => {
    const store = await readStore()
    store.carts[request.authUser!.id] = (store.carts[request.authUser!.id] || [])
      .filter((line) => line.productId !== request.params.productId)
    await writeStore(store)
  })
  response.status(204).end()
})

wishlistRouter.use(requireAuth, requireRole('buyer'))
wishlistRouter.get('/', async (request, response) => {
  const store = await readStore()
  const productIds = store.wishlists[request.authUser!.id] || []
  response.json(productIds.flatMap((id) => {
    const product = store.products.find((candidate) => candidate.id === id && candidate.status === 'active')
    return product ? [product] : []
  }))
})

wishlistRouter.post('/', async (request, response) => {
  const parsed = z.object({ productId: z.string().min(1) }).safeParse(request.body)
  if (!parsed.success) throw new HttpError(400, 'Provide a valid product')
  const productIds = await withStoreLock(async () => {
    const store = await readStore()
    const product = store.products.find((candidate) => candidate.id === parsed.data.productId && candidate.status === 'active')
    if (!product) throw new HttpError(404, 'Product not found')
    const ids = store.wishlists[request.authUser!.id] || []
    if (!ids.includes(product.id)) ids.push(product.id)
    store.wishlists[request.authUser!.id] = ids
    await writeStore(store)
    return ids
  })
  response.status(201).json({ productIds })
})

wishlistRouter.delete('/:productId', async (request, response) => {
  await withStoreLock(async () => {
    const store = await readStore()
    store.wishlists[request.authUser!.id] = (store.wishlists[request.authUser!.id] || [])
      .filter((id) => id !== request.params.productId)
    await writeStore(store)
  })
  response.status(204).end()
})

ordersRouter.use(requireAuth)
ordersRouter.get('/', async (request, response) => {
  const store = await readStore()
  const orders = store.orders.filter((order) => {
    if (request.authUser!.role === 'admin') return true
    if (request.authUser!.role === 'buyer') return order.buyerId === request.authUser!.id
    return order.items.some((item) => item.sellerId === request.authUser!.id)
  }).map((order) => {
    if (request.authUser!.role !== 'seller') return order
    const items = order.items.filter((item) => item.sellerId === request.authUser!.id)
    return {
      id: order.id,
      buyerName: order.buyerName,
      items,
      subtotal: items.reduce((sum, item) => sum + item.price * item.quantity, 0),
      status: order.status,
      paymentMethod: order.paymentMethod,
      address: order.address,
      createdAt: order.createdAt,
    }
  })
  response.json(orders)
})

ordersRouter.post('/', requireRole('buyer'), async (request, response) => {
  const parsed = checkoutSchema.safeParse(request.body)
  if (!parsed.success) throw new HttpError(400, 'Enter a complete delivery address')
  const order = await withStoreLock(async () => {
    const store = await readStore()
    const cart = store.carts[request.authUser!.id] || []
    if (!cart.length) throw new HttpError(400, 'Your cart is empty')
    const products = cart.map((line) => {
      const product = store.products.find((candidate) => candidate.id === line.productId && candidate.status === 'active')
      if (!product || product.stock < line.quantity) throw new HttpError(409, 'A product in your cart is no longer available')
      return { product, quantity: line.quantity }
    })
    const items = products.map(({ product, quantity }) => ({
      productId: product.id,
      name: product.name,
      sellerId: product.sellerId,
      seller: product.seller,
      image: product.image,
      price: product.price,
      quantity,
    }))
    const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0)
    const created: Order = {
      id: newId('order'),
      buyerId: request.authUser!.id,
      buyerName: request.authUser!.name,
      buyerEmail: request.authUser!.email,
      items,
      subtotal,
      status: 'confirmed',
      paymentMethod: 'COD',
      address: parsed.data.address,
      createdAt: new Date().toISOString(),
    }
    for (const { product, quantity } of products) product.stock -= quantity
    store.orders.unshift(created)
    store.carts[request.authUser!.id] = []
    await writeStore(store)
    return created
  })
  response.status(201).json(order)
})

ordersRouter.patch('/:id/status', requireRole('admin', 'seller'), async (request, response) => {
  const parsed = statusSchema.safeParse(request.body)
  if (!parsed.success) throw new HttpError(400, 'Invalid order status')
  const order = await withStoreLock(async () => {
    const store = await readStore()
    const target = store.orders.find((candidate) => candidate.id === request.params.id)
    if (!target) throw new HttpError(404, 'Order not found')
    if (request.authUser!.role === 'seller' && !target.items.some((item) => item.sellerId === request.authUser!.id)) {
      throw new HttpError(403, 'You can only manage orders containing your products')
    }
    const transitions: Record<OrderStatus, OrderStatus[]> = {
      confirmed: ['processing'],
      processing: ['shipped'],
      shipped: ['delivered'],
      delivered: [],
      cancelled: [],
    }
    if (!transitions[target.status].includes(parsed.data.status)) {
      throw new HttpError(409, `Cannot change an order from ${target.status} to ${parsed.data.status}`)
    }
    target.status = parsed.data.status
    await writeStore(store)
    return target
  })
  response.json({ id: order.id, status: order.status })
})

ordersRouter.post('/:id/cancel', requireRole('buyer'), async (request, response) => {
  const order = await withStoreLock(async () => {
    const store = await readStore()
    const target = store.orders.find((candidate) => candidate.id === request.params.id && candidate.buyerId === request.authUser!.id)
    if (!target) throw new HttpError(404, 'Order not found')
    if (target.status !== 'confirmed') throw new HttpError(409, 'Only newly confirmed orders can be cancelled')
    target.status = 'cancelled'
    for (const item of target.items) {
      const product = store.products.find((candidate) => candidate.id === item.productId)
      if (product) product.stock += item.quantity
    }
    await writeStore(store)
    return target
  })
  response.json(order)
})

export { cartRouter, ordersRouter, wishlistRouter }
