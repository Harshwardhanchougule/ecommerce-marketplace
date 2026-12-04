import { ArrowLeft, ArrowRight, Package, Pencil, Plus, Trash2 } from 'lucide-react'
import type { Order, Product } from '../types'

type Props = {
  view: 'seller' | 'admin'
  products: Product[]
  orders: Order[]
  formatPrice: (price: number) => string
  onBack: () => void
  onAddProduct: () => void
  onEditProduct: (product: Product) => void
  onDeleteProduct: (product: Product) => void
  onViewOrders: () => void
}

function WorkspacePage({ view, products, orders, formatPrice, onBack, onAddProduct, onEditProduct, onDeleteProduct, onViewOrders }: Props) {
  const sellerProducts = products
  return (
    <section className="workspace-page">
      <button className="back-link" onClick={onBack}><ArrowLeft size={16}/> Back to storefront</button>
      <div className="workspace-heading">
        <div>
          <span className="eyebrow">{view === 'admin' ? 'MARKETPLACE CONTROL' : 'YOUR BUSINESS'}</span>
          <h1>{view === 'admin' ? 'Marketplace overview' : 'Seller studio'}</h1>
          <p>{view === 'admin' ? 'A clear view of your marketplace activity.' : 'Manage your products and keep your shop moving.'}</p>
        </div>
        <button className="dark-button" onClick={onAddProduct}><Plus size={17}/> Add a product</button>
      </div>
      <div className="workspace-stats">
        <article><span>Active products</span><strong>{sellerProducts.length}</strong><small>{view === 'admin' ? 'Across the marketplace' : 'In your catalogue'}</small></article>
        <article><span>{view === 'admin' ? 'Orders placed' : 'Your orders'}</span><strong>{view === 'admin' ? orders.length : 0}</strong><small>{view === 'admin' ? 'From this browser' : 'No seller orders in this demo yet'}</small></article>
        <article><span>Inventory value</span><strong>{formatPrice(sellerProducts.reduce((sum, product) => sum + product.price * product.stock, 0))}</strong><small>Based on current stock</small></article>
      </div>
      <div className="workspace-table">
        <div className="table-heading">
          <div><strong>{view === 'admin' ? 'All marketplace products' : 'Your product catalogue'}</strong><span>Product inventory and listing status</span></div>
          <button className="outline-button" onClick={onViewOrders}>View orders <ArrowRight size={15}/></button>
        </div>
        {sellerProducts.length ? sellerProducts.map((product) => (
          <div className="inventory-row" key={product.id}>
            <img src={product.image} alt=""/>
            <div><strong>{product.name}</strong><span>{product.category} · {product.seller}</span></div>
            <span>{product.stock} in stock</span>
            <strong>{formatPrice(product.price)}</strong>
            <span className="order-status">{product.status === 'active' ? 'Active' : 'Inactive'}</span>
            <div className="inventory-actions">
              <button className="icon-action" onClick={() => onEditProduct(product)} aria-label={`Edit ${product.name}`}><Pencil size={15}/></button>
              <button className="icon-action" onClick={() => onDeleteProduct(product)} aria-label={`Delete ${product.name}`}><Trash2 size={15}/></button>
            </div>
          </div>
        )) : <div className="workspace-empty"><Package size={23}/><span>No products yet. Add your first listing to get started.</span></div>}
      </div>
    </section>
  )
}

export default WorkspacePage
