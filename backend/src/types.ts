export type UserRole = 'admin' | 'seller' | 'buyer'
export type OrderStatus = 'confirmed' | 'processing' | 'shipped' | 'delivered' | 'cancelled'

export type User = {
  id: string
  name: string
  email: string
  phone: string
  passwordHash: string
  role: UserRole
  sellerName: string | null
  status: 'active' | 'blocked'
  createdAt: string
}

export type PublicUser = Omit<User, 'passwordHash'>

export type Product = {
  id: string
  name: string
  category: string
  price: number
  originalPrice: number
  rating: number
  reviews: number
  seller: string
  sellerId: string | null
  image: string
  badge?: string
  stock: number
  description: string
  status: 'active' | 'inactive'
  createdAt: string
  updatedAt: string
}

export type CartLine = { productId: string; quantity: number }
export type Address = { fullName: string; street: string; city: string; postal: string }

export type OrderItem = {
  productId: string
  name: string
  sellerId: string | null
  seller: string
  image: string
  price: number
  quantity: number
}

export type Order = {
  id: string
  buyerId: string
  buyerName: string
  buyerEmail: string
  items: OrderItem[]
  subtotal: number
  status: OrderStatus
  paymentMethod: 'COD'
  address: Address
  createdAt: string
}

export type StoreData = {
  users: User[]
  products: Product[]
  categories: string[]
  carts: Record<string, CartLine[]>
  wishlists: Record<string, string[]>
  orders: Order[]
  revokedTokens: string[]
}

declare global {
  // Express request augmentation is defined through its namespace declaration.
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      authUser?: PublicUser
      tokenId?: string
    }
  }
}
