import type { Order, Product, PublicUser, Role } from './types'

const TOKEN_KEY = 'marketplace:session'

export type ApiOrder = {
  id: string
  buyerId: string
  buyerName: string
  buyerEmail: string
  items: Array<{ productId: string; name: string; sellerId: string | null; seller: string; image: string; price: number; quantity: number }>
  subtotal: number
  status: string
  paymentMethod: 'COD'
  address: { fullName: string; street: string; city: string; postal: string }
  createdAt: string
}

export type CartItem = Product & { quantity: number }
export type Dashboard = { products: number; activeProducts: number; orders: number; pendingOrders: number; revenue: number; users?: number }
export type AccountData = { cart: CartItem[]; wishlist: string[]; orders: Order[]; managedProducts: Product[]; dashboard: Dashboard | null }

export function getSessionToken() {
  return sessionStorage.getItem(TOKEN_KEY)
}

export function setSessionToken(token: string | null) {
  if (token) sessionStorage.setItem(TOKEN_KEY, token)
  else sessionStorage.removeItem(TOKEN_KEY)
}

export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers)
  if (init.body) headers.set('Content-Type', 'application/json')
  const token = getSessionToken()
  if (token) headers.set('Authorization', `Bearer ${token}`)

  const response = await fetch(`/api${path}`, { ...init, headers })
  if (response.status === 401) setSessionToken(null)
  if (!response.ok) {
    let message = `Request failed (${response.status})`
    try {
      const body = await response.json() as { error?: string }
      if (body.error) message = body.error
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error
    }
    throw new Error(message)
  }
  if (response.status === 204) return undefined as T
  return response.json() as Promise<T>
}

export async function login(email: string, password: string) {
  const result = await apiRequest<{ token: string; user: PublicUser }>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  })
  setSessionToken(result.token)
  return result.user
}

export async function loadAccountData(role: Role): Promise<AccountData> {
  if (role === 'buyer') {
    const [cart, wishlist, orders] = await Promise.all([
      apiRequest<{ items: CartItem[] }>('/cart'),
      apiRequest<Product[]>('/wishlist'),
      apiRequest<ApiOrder[]>('/orders'),
    ])
    return {
      cart: cart.items,
      wishlist: wishlist.map((product) => product.id),
      orders: orders.map(mapOrder),
      managedProducts: [],
      dashboard: null,
    }
  }

  const [managedProducts, orders, dashboard] = await Promise.all([
    apiRequest<Product[]>('/products/manage'),
    apiRequest<ApiOrder[]>('/orders'),
    apiRequest<Dashboard>('/admin/dashboard'),
  ])
  return {
    cart: [],
    wishlist: [],
    orders: orders.map(mapOrder),
    managedProducts,
    dashboard,
  }
}

export function mapOrder(order: ApiOrder): Order {
  return {
    id: order.id,
    date: new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' }).format(new Date(order.createdAt)),
    total: order.subtotal,
    items: order.items.reduce((sum, item) => sum + item.quantity, 0),
    status: order.status,
    address: `${order.address.fullName}, ${order.address.street}, ${order.address.city} ${order.address.postal}`,
  }
}

export type { PublicUser, Role }
