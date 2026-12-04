import { Router } from 'express'
import { z } from 'zod'
import { requireAuth, requireRole } from '../auth.js'
import { HttpError } from '../http.js'
import { newId, readStore, withStoreLock, writeStore } from '../store.js'
import type { Product } from '../types.js'

const router = Router()
const productSchema = z.object({
  name: z.string().trim().min(3).max(80),
  category: z.string().trim().min(2).max(50),
  price: z.number().positive().max(10000000),
  originalPrice: z.number().positive().max(10000000),
  stock: z.number().int().min(0).max(100000),
  image: z.string().url().max(2048),
  description: z.string().trim().min(10).max(2000),
  status: z.enum(['active', 'inactive']).optional(),
})

router.get('/', async (request, response) => {
  const store = await readStore()
  const query = typeof request.query.q === 'string' ? request.query.q.trim().toLowerCase() : ''
  const category = typeof request.query.category === 'string' ? request.query.category : ''
  const products = store.products.filter((product) =>
    product.status === 'active'
    && (!category || product.category === category)
    && (!query || `${product.name} ${product.category} ${product.seller}`.toLowerCase().includes(query)),
  )
  response.json(products)
})

router.get('/manage', requireAuth, requireRole('admin', 'seller'), async (request, response) => {
  const store = await readStore()
  const products = request.authUser?.role === 'admin'
    ? store.products
    : store.products.filter((product) => product.sellerId === request.authUser?.id)
  response.json(products)
})

router.get('/:id', async (request, response) => {
  const store = await readStore()
  const product = store.products.find((candidate) => candidate.id === request.params.id && candidate.status === 'active')
  if (!product) throw new HttpError(404, 'Product not found')
  response.json(product)
})

router.post('/', requireAuth, requireRole('admin', 'seller'), async (request, response) => {
  const parsed = productSchema.safeParse(request.body)
  if (!parsed.success) throw new HttpError(400, 'Check the product details and try again')
  if (parsed.data.originalPrice < parsed.data.price) throw new HttpError(400, 'Original price must be at least the selling price')

  const created = await withStoreLock(async () => {
    const store = await readStore()
    const sellerName = request.authUser?.role === 'seller'
      ? request.authUser.sellerName || request.authUser.name
      : 'Marketplace Store'
    const product: Product = {
      ...parsed.data,
      id: newId('product'),
      seller: sellerName,
      sellerId: request.authUser?.role === 'seller' ? request.authUser.id : null,
      rating: 0,
      reviews: 0,
      status: parsed.data.status || 'active',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }
    store.products.unshift(product)
    if (!store.categories.includes(product.category)) store.categories.push(product.category)
    await writeStore(store)
    return product
  })
  response.status(201).json(created)
})

router.put('/:id', requireAuth, requireRole('admin', 'seller'), async (request, response) => {
  const parsed = productSchema.partial().safeParse(request.body)
  if (!parsed.success || !Object.keys(parsed.data || {}).length) throw new HttpError(400, 'Provide valid product fields to update')
  const updated = await withStoreLock(async () => {
    const store = await readStore()
    const index = store.products.findIndex((product) => product.id === request.params.id)
    if (index < 0) throw new HttpError(404, 'Product not found')
    const current = store.products[index]
    if (request.authUser?.role === 'seller' && current.sellerId !== request.authUser.id) {
      throw new HttpError(403, 'Sellers can only update their own products')
    }
    const next = { ...current, ...parsed.data, updatedAt: new Date().toISOString() }
    if (next.originalPrice < next.price) throw new HttpError(400, 'Original price must be at least the selling price')
    store.products[index] = next
    if (!store.categories.includes(next.category)) store.categories.push(next.category)
    await writeStore(store)
    return next
  })
  response.json(updated)
})

router.delete('/:id', requireAuth, requireRole('admin', 'seller'), async (request, response) => {
  await withStoreLock(async () => {
    const store = await readStore()
    const product = store.products.find((candidate) => candidate.id === request.params.id)
    if (!product) throw new HttpError(404, 'Product not found')
    if (request.authUser?.role === 'seller' && product.sellerId !== request.authUser.id) {
      throw new HttpError(403, 'Sellers can only delete their own products')
    }
    store.products = store.products.filter((candidate) => candidate.id !== product.id)
    for (const [userId, lines] of Object.entries(store.carts)) {
      store.carts[userId] = lines.filter((line) => line.productId !== product.id)
    }
    for (const [userId, productIds] of Object.entries(store.wishlists)) {
      store.wishlists[userId] = productIds.filter((productId) => productId !== product.id)
    }
    await writeStore(store)
  })
  response.status(204).end()
})

export default router
