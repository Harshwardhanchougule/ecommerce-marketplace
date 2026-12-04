import { Router } from 'express'
import { z } from 'zod'
import { requireAuth, requireRole } from '../auth.js'
import { HttpError } from '../http.js'
import { readStore, withStoreLock, writeStore } from '../store.js'

const router = Router()
const categorySchema = z.object({ name: z.string().trim().min(2).max(50) })

router.get('/', async (_request, response) => {
  const store = await readStore()
  response.json(store.categories)
})

router.post('/', requireAuth, requireRole('admin'), async (request, response) => {
  const parsed = categorySchema.safeParse(request.body)
  if (!parsed.success) throw new HttpError(400, 'Category name must be between 2 and 50 characters')
  const categories = await withStoreLock(async () => {
    const store = await readStore()
    const name = parsed.data.name
    if (store.categories.some((category) => category.toLowerCase() === name.toLowerCase())) {
      throw new HttpError(409, 'Category already exists')
    }
    store.categories.push(name)
    await writeStore(store)
    return store.categories
  })
  response.status(201).json(categories)
})

router.delete('/:name', requireAuth, requireRole('admin'), async (request, response) => {
  await withStoreLock(async () => {
    const store = await readStore()
    const categoryName = typeof request.params.name === 'string' ? request.params.name : request.params.name?.[0]
    if (!categoryName) throw new HttpError(404, 'Category not found')
    const category = store.categories.find((name) => name.toLowerCase() === categoryName.toLowerCase())
    if (!category) throw new HttpError(404, 'Category not found')
    if (store.products.some((product) => product.category === category)) {
      throw new HttpError(409, 'Remove or reassign the category products before deleting it')
    }
    store.categories = store.categories.filter((name) => name !== category)
    await writeStore(store)
  })
  response.status(204).end()
})

export default router
