import { ArrowLeft, ArrowRight, Package, ShoppingBag } from 'lucide-react'
import type { Order } from '../types'

type Props = {
  orders: Order[]
  formatPrice: (price: number) => string
  onBack: () => void
  onShop: () => void
  canManageOrders: boolean
  canCancelOrders: boolean
  onAdvanceOrder: (order: Order) => void
  onCancelOrder: (order: Order) => void
}

function OrdersPage({ orders, formatPrice, onBack, onShop, canManageOrders, canCancelOrders, onAdvanceOrder, onCancelOrder }: Props) {
  return (
    <section className="workspace-page">
      <button className="back-link" onClick={onBack}><ArrowLeft size={16}/> Back to shopping</button>
      <div className="workspace-heading"><div><span className="eyebrow">YOUR ACCOUNT</span><h1>Your orders</h1><p>All the good things you’ve ordered, in one place.</p></div></div>
      {orders.length ? <div className="orders-list">{orders.map((order) => (
        <article className="order-card" key={order.id}>
          <div className="order-icon"><Package size={22}/></div>
          <div className="order-details"><strong>Order {order.id}</strong><span>Placed {order.date} · {order.items} items</span></div>
          <span className="order-status">{order.status}</span>
          <strong>{formatPrice(order.total)}</strong>
          {canManageOrders && ['confirmed', 'processing', 'shipped'].includes(order.status) && <button className="outline-button" onClick={() => onAdvanceOrder(order)}>{order.status === 'confirmed' ? 'Start processing' : order.status === 'processing' ? 'Mark shipped' : 'Mark delivered'}</button>}
          {canCancelOrders && order.status === 'confirmed' && <button className="outline-button" onClick={() => onCancelOrder(order)}>Cancel order</button>}
        </article>
      ))}</div> : <div className="empty-state"><ShoppingBag size={34}/><h3>No orders yet</h3><p>Your next favorite is waiting to be found.</p><button className="dark-button" onClick={onShop}>Explore the shop <ArrowRight size={16}/></button></div>}
    </section>
  )
}

export default OrdersPage
