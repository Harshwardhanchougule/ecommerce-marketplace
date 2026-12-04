import { ArrowRight, X } from 'lucide-react'
import type { FormEvent } from 'react'
import type { Product } from '../types'

export type ProductDraft = { name: string; price: number; originalPrice: number; category: string; image: string; stock: number; description: string }
export type DeliveryDetails = { fullName: string; street: string; city: string; postal: string }

type ProductProps = { onClose: () => void; onPublish: (draft: ProductDraft) => void; categories: string[]; initialProduct?: Product | null }
type CheckoutProps = { total: number; formatPrice: (price: number) => string; onClose: () => void; onSubmit: (details: DeliveryDetails) => void }

export function AddProductModal({ onClose, onPublish, categories, initialProduct }: ProductProps) {
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    onPublish({
      name: String(form.get('name') || '').trim(),
      price: Number(form.get('price')),
      originalPrice: Number(form.get('originalPrice')),
      category: String(form.get('category') || '').trim(),
      image: String(form.get('image') || '').trim(),
      stock: Number(form.get('stock')),
      description: String(form.get('description') || '').trim(),
    })
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <form className="add-product-modal" onSubmit={submit} onClick={(event) => event.stopPropagation()}>
        <div className="drawer-heading"><div><span className="eyebrow">GROW YOUR SHOP</span><h2>{initialProduct ? 'Edit product' : 'Add a product'}</h2></div><button type="button" className="icon-action" onClick={onClose} aria-label="Close"><X size={20}/></button></div>
        <label>Product name<input name="name" minLength={3} maxLength={80} required defaultValue={initialProduct?.name} placeholder="e.g. Handmade ceramic mug"/></label>
        <div className="form-two">
          <label>Price (INR)<input name="price" type="number" min="1" step="1" required defaultValue={initialProduct?.price} placeholder="1200"/></label>
          <label>Original price (INR)<input name="originalPrice" type="number" min="1" step="1" required defaultValue={initialProduct?.originalPrice || ''} placeholder="1500"/></label>
        </div>
        <div className="form-two">
          <label>Category<select name="category" defaultValue={initialProduct?.category || categories[0]}>{categories.map((item) => <option key={item}>{item}</option>)}</select></label>
          <label>Stock<input name="stock" type="number" min="0" max="100000" step="1" required defaultValue={initialProduct?.stock ?? 10}/></label>
        </div>
        <label>Product image URL<input name="image" type="url" required defaultValue={initialProduct?.image} placeholder="https://…"/></label>
        <label>Description<textarea name="description" minLength={10} maxLength={2000} required defaultValue={initialProduct?.description} rows={3}/></label>
        <div className="form-actions"><button type="button" className="outline-button" onClick={onClose}>Cancel</button><button className="dark-button" type="submit">{initialProduct ? 'Save changes' : 'Publish product'} <ArrowRight size={16}/></button></div>
      </form>
    </div>
  )
}

export function CheckoutModal({ total, formatPrice, onClose, onSubmit }: CheckoutProps) {
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    onSubmit({
      fullName: String(form.get('fullName') || '').trim(),
      street: String(form.get('street') || '').trim(),
      city: String(form.get('city') || '').trim(),
      postal: String(form.get('postal') || '').trim(),
    })
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <form className="checkout-modal" onSubmit={submit} onClick={(event) => event.stopPropagation()}>
        <div className="drawer-heading"><div><span className="eyebrow">ALMOST YOURS</span><h2>Delivery details</h2></div><button type="button" className="icon-action" onClick={onClose} aria-label="Close"><X size={20}/></button></div>
        <p className="checkout-total">Order total <strong>{formatPrice(total)}</strong></p>
        <label>Full name<input name="fullName" autoComplete="name" required maxLength={100}/></label>
        <label>Street address<input name="street" autoComplete="street-address" required maxLength={160}/></label>
        <div className="form-two">
          <label>City<input name="city" autoComplete="address-level2" required maxLength={80}/></label>
          <label>Postal code<input name="postal" autoComplete="postal-code" required maxLength={16}/></label>
        </div>
        <label>Payment method<select aria-label="Payment method"><option>Cash on delivery</option></select></label>
        <div className="checkout-disclaimer">Demo checkout only. No payment is collected.</div>
        <div className="form-actions"><button type="button" className="outline-button" onClick={onClose}>Keep shopping</button><button className="dark-button" type="submit">Place demo order <ArrowRight size={16}/></button></div>
      </form>
    </div>
  )
}
