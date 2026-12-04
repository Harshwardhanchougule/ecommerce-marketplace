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

export type Order = {
  id: string
  date: string
  total: number
  items: number
  status: string
  address: string
}

export type CartLine = { productId: string; quantity: number }
export type Role = 'buyer' | 'seller' | 'admin'
export type View = 'shop' | 'orders' | 'seller' | 'admin'
export type PublicUser = {
  id: string
  name: string
  email: string
  phone: string
  role: Role
  sellerName: string | null
  status: 'active' | 'blocked'
  createdAt: string
}
