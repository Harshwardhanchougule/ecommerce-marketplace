import { Heart, Plus, Star } from 'lucide-react'
import type { Product } from '../types'

type Props = {
  product: Product
  isFavorite: boolean
  onSelect: (product: Product) => void
  onToggleFavorite: (productId: string) => void
  onAddToCart: (product: Product) => void
  formatPrice: (price: number) => string
}

function ProductCard({ product, isFavorite, onSelect, onToggleFavorite, onAddToCart, formatPrice }: Props) {
  return (
    <article className="product-card">
      <div className="product-image">
        <button className="product-open" onClick={() => onSelect(product)} aria-label={`View ${product.name}`}>
          <img src={product.image} alt="" loading="lazy"/>
        </button>
        {product.badge && <span className="product-badge">{product.badge}</span>}
        <button className={isFavorite ? 'favorite-button favorited' : 'favorite-button'} aria-label="Toggle wishlist" onClick={(event) => { event.stopPropagation(); onToggleFavorite(product.id) }}>
          <Heart size={17} fill={isFavorite ? 'currentColor' : 'none'}/>
        </button>
        <button className="quick-add" onClick={(event) => { event.stopPropagation(); onAddToCart(product) }}>
          <Plus size={16}/> Quick add
        </button>
      </div>
      <div className="product-info">
        <div className="product-meta"><span>{product.category}</span><span className="rating"><Star size={12} fill="currentColor"/>{product.rating}</span></div>
        <button className="product-name" onClick={() => onSelect(product)}>{product.name}</button>
        <span className="seller-name">by {product.seller}</span>
        <div className="product-price"><strong>{formatPrice(product.price)}</strong><del>{formatPrice(product.originalPrice)}</del></div>
      </div>
    </article>
  )
}

export default ProductCard
