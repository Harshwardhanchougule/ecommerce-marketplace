import { randomUUID } from 'node:crypto'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import bcrypt from 'bcryptjs'
import type { StoreData } from './types.js'

const dataDirectory = process.env.MARKETPLACE_DATA_DIR
  ? resolve(process.env.MARKETPLACE_DATA_DIR)
  : join(dirname(fileURLToPath(import.meta.url)), '../data')
const seedProducts = [
  { id: 'p-101', name: 'CloudSoft Everyday Sneakers', category: 'Fashion', price: 5399, originalPrice: 7499, rating: 4.8, reviews: 1240, seller: 'Northstar Goods', sellerId: 'seller_1', image: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=800&q=85', badge: 'BESTSELLER', stock: 24, description: 'Comfort-first everyday sneakers with a clean, versatile profile.' },
  { id: 'p-102', name: 'Studio Wireless Headphones', category: 'Electronics', price: 9999, originalPrice: 13299, rating: 4.7, reviews: 892, seller: 'Audio Haven', sellerId: 'seller_2', image: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=800&q=85', badge: '−25%', stock: 12, description: 'Wireless over-ear headphones tuned for everyday listening.' },
  { id: 'p-103', name: 'Ceramic Pour-Over Set', category: 'Home & Living', price: 2899, originalPrice: 3899, rating: 4.9, reviews: 368, seller: 'Sunday Studio', sellerId: 'seller_3', image: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=800&q=85', stock: 18, description: 'A handmade ceramic pour-over set for a slower morning ritual.' },
  { id: 'p-104', name: 'Everyday Leather Tote', category: 'Fashion', price: 6499, originalPrice: 8199, rating: 4.6, reviews: 516, seller: 'Marlow & Co.', sellerId: 'seller_4', image: 'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?auto=format&fit=crop&w=800&q=85', badge: '−20%', stock: 31, description: 'A roomy, durable tote designed to go everywhere.' },
  { id: 'p-105', name: 'Minimal Desk Lamp', category: 'Home & Living', price: 4399, originalPrice: 5699, rating: 4.8, reviews: 231, seller: 'Form Objects', sellerId: 'seller_5', image: 'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=800&q=85', stock: 9, description: 'Warm, focused light in a pared-back silhouette.' },
  { id: 'p-106', name: 'Daily Ritual Skincare Duo', category: 'Beauty', price: 2999, originalPrice: 3999, rating: 4.9, reviews: 704, seller: 'Goodkind Skin', sellerId: 'seller_6', image: 'https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?auto=format&fit=crop&w=800&q=85', badge: 'TOP RATED', stock: 40, description: 'A gentle daily skincare duo made for uncomplicated routines.' },
  { id: 'p-107', name: 'Ribbed Glass Water Bottle', category: 'Home & Living', price: 2299, originalPrice: 2899, rating: 4.5, reviews: 187, seller: 'Sunday Studio', sellerId: 'seller_3', image: 'https://images.unsplash.com/photo-1602143407151-7111542de6e8?auto=format&fit=crop&w=800&q=85', stock: 16, description: 'Reusable ribbed glass bottle with a comfortable carry lid.' },
  { id: 'p-108', name: 'Weekend Canvas Backpack', category: 'Fashion', price: 5999, originalPrice: 7999, rating: 4.7, reviews: 443, seller: 'Northstar Goods', sellerId: 'seller_1', image: 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=800&q=85', badge: '−25%', stock: 21, description: 'A practical canvas backpack for short trips and everyday carry.' },
]

let writeQueue: Promise<void> = Promise.resolve()

export async function initializeStore() {
  await mkdir(dataDirectory, { recursive: true })
  const file = join(dataDirectory, 'store.json')
  try {
    await readFile(file, 'utf8')
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
    const now = new Date().toISOString()
    const users: StoreData['users'] = [
      { id: 'admin_1', name: 'Marketplace Admin', email: 'admin@ecommerce.com', phone: '', passwordHash: await bcrypt.hash('Admin@123', 12), role: 'admin', sellerName: null, status: 'active', createdAt: now },
      { id: 'seller_1', name: 'Northstar Goods', email: 'seller@ecommerce.com', phone: '', passwordHash: await bcrypt.hash('Seller@123', 12), role: 'seller', sellerName: 'Northstar Goods', status: 'active', createdAt: now },
      { id: 'buyer_1', name: 'Demo Buyer', email: 'buyer@ecommerce.com', phone: '', passwordHash: await bcrypt.hash('Buyer@123', 12), role: 'buyer', sellerName: null, status: 'active', createdAt: now },
      ...['Audio Haven', 'Sunday Studio', 'Marlow & Co.', 'Form Objects', 'Goodkind Skin'].map((name, index) => ({
        id: `seller_${index + 2}`, name, email: `seller${index + 2}@ecommerce.com`, phone: '', passwordHash: '', role: 'seller' as const, sellerName: name, status: 'active' as const, createdAt: now,
      })),
    ]
    const store: StoreData = {
      users,
      products: seedProducts.map((product) => ({ ...product, status: 'active', createdAt: now, updatedAt: now })),
      categories: ['Fashion', 'Electronics', 'Home & Living', 'Beauty'],
      carts: {},
      wishlists: {},
      orders: [],
      revokedTokens: [],
    }
    await writeStore(store)
  }
}

export async function readStore(): Promise<StoreData> {
  const content = await readFile(join(dataDirectory, 'store.json'), 'utf8')
  return JSON.parse(content) as StoreData
}

export async function writeStore(store: StoreData) {
  const temporary = join(dataDirectory, `store.${randomUUID()}.tmp`)
  await writeFile(temporary, JSON.stringify(store, null, 2), 'utf8')
  await rename(temporary, join(dataDirectory, 'store.json'))
}

export function withStoreLock<T>(operation: () => Promise<T>): Promise<T> {
  const current = writeQueue.then(operation, operation)
  writeQueue = current.then(() => undefined, () => undefined)
  return current
}

export function publicUser(user: StoreData['users'][number]) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    sellerName: user.sellerName,
    status: user.status,
    createdAt: user.createdAt,
  }
}

export function newId(prefix: string) {
  return `${prefix}_${randomUUID()}`
}
