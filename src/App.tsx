import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import {
  ArrowRight, BadgeCheck, ChevronDown, ChevronRight, CreditCard, Heart,
  Menu, Minus, Package, Plus, Search, ShieldCheck, ShoppingBag, SlidersHorizontal,
  Sparkles, Star, Truck, UserRound, X, LogOut,
} from 'lucide-react'
import { apiRequest, getSessionToken, loadAccountData, login, mapOrder, setSessionToken } from './api'
import type { ApiOrder, CartItem } from './api'
import { AddProductModal, CheckoutModal } from './components/MarketplaceModals'
import OrdersPage from './components/OrdersPage'
import ProductCard from './components/ProductCard'
import WorkspacePage from './components/WorkspacePage'
import type { DeliveryDetails, ProductDraft } from './components/MarketplaceModals'
import type { Order, Product, PublicUser, View } from './types'
import './App.css'

const money = (value: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value)
const defaultCategories = ['Fashion', 'Electronics', 'Home & Living', 'Beauty']

function App() {
  const [products, setProducts] = useState<Product[]>([])
  const [managedProducts, setManagedProducts] = useState<Product[]>([])
  const [cart, setCart] = useState<CartItem[]>([])
  const [wishlist, setWishlist] = useState<string[]>([])
  const [orders, setOrders] = useState<Order[]>([])
  const [view, setView] = useState<View>('shop')
  const [category, setCategory] = useState('All products')
  const [categories, setCategories] = useState(defaultCategories)
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState('Featured')
  const [drawer, setDrawer] = useState<'cart' | 'wishlist' | 'account' | null>(null)
  const [selected, setSelected] = useState<Product | null>(null)
  const [checkoutOpen, setCheckoutOpen] = useState(false)
  const [toast, setToast] = useState('')
  const [mobileMenu, setMobileMenu] = useState(false)
  const [formOpen, setFormOpen] = useState(false)
  const [editingProduct, setEditingProduct] = useState<Product | null>(null)
  const [user, setUser] = useState<PublicUser | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const categoryOptions = ['All products', ...categories]

  const visibleProducts = useMemo(() => {
    const matching = products.filter((product) =>
      (category === 'All products' || product.category === category)
      && `${product.name} ${product.category} ${product.seller}`.toLowerCase().includes(query.toLowerCase()),
    )
    if (sort === 'Price: low to high') matching.sort((a, b) => a.price - b.price)
    if (sort === 'Top rated') matching.sort((a, b) => b.rating - a.rating)
    return matching
  }, [products, category, query, sort])
  const cartCount = cart.reduce((total, item) => total + item.quantity, 0)
  const cartProducts = cart.map((line) => ({ product: line, productId: line.id, quantity: line.quantity }))
  const subtotal = cart.reduce((total, line) => total + line.price * line.quantity, 0)

  function notify(message: string) {
    setToast(message)
    window.setTimeout(() => setToast(''), 2400)
  }

  async function refreshPublicData() {
    const [nextProducts, nextCategories] = await Promise.all([
      apiRequest<Product[]>('/products'),
      apiRequest<string[]>('/categories'),
    ])
    setProducts(nextProducts)
    setCategories(nextCategories)
  }

  async function refreshAccountData(account: PublicUser) {
    const data = await loadAccountData(account.role)
    setCart(data.cart)
    setWishlist(data.wishlist)
    setOrders(data.orders)
    setManagedProducts(data.managedProducts)
  }

  useEffect(() => {
    let active = true
    async function initialize() {
      try {
        const [nextProducts, nextCategories] = await Promise.all([
          apiRequest<Product[]>('/products'),
          apiRequest<string[]>('/categories'),
        ])
        if (!active) return
        setProducts(nextProducts)
        setCategories(nextCategories)
        if (getSessionToken()) {
          const result = await apiRequest<{ user: PublicUser }>('/auth/me')
          if (!active) return
          setUser(result.user)
          const data = await loadAccountData(result.user.role)
          if (!active) return
          setCart(data.cart)
          setWishlist(data.wishlist)
          setOrders(data.orders)
          setManagedProducts(data.managedProducts)
        }
      } catch (error) {
        if (active) {
          setLoadError(error instanceof Error ? error.message : 'Unable to load marketplace data')
          setSessionToken(null)
        }
      } finally {
        if (active) setLoading(false)
      }
    }
    void initialize()
    return () => { active = false }
  }, [])

  async function addToCart(product: Product, quantity = 1) {
    if (!user || user.role !== 'buyer') {
      setDrawer('account')
      notify('Sign in with a buyer account to add items to your bag')
      return
    }
    if (product.stock < 1) {
      notify('This item is out of stock')
      return
    }
    try {
      await apiRequest('/cart', { method: 'POST', body: JSON.stringify({ productId: product.id, quantity }) })
      await refreshAccountData(user)
      notify('Added to your bag')
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Unable to add this item')
    }
  }

  async function changeQuantity(productId: string, amount: number) {
    if (!user) return
    const current = cart.find((line) => line.id === productId)
    if (!current) return
    try {
      const quantity = current.quantity + amount
      if (quantity <= 0) await apiRequest(`/cart/${encodeURIComponent(productId)}`, { method: 'DELETE' })
      else await apiRequest(`/cart/${encodeURIComponent(productId)}`, { method: 'PUT', body: JSON.stringify({ quantity }) })
      await refreshAccountData(user)
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Unable to update your bag')
    }
  }

  async function toggleWishlist(productId: string) {
    if (!user || user.role !== 'buyer') {
      setDrawer('account')
      notify('Sign in with a buyer account to save products')
      return
    }
    try {
      if (wishlist.includes(productId)) {
        await apiRequest(`/wishlist/${encodeURIComponent(productId)}`, { method: 'DELETE' })
        setWishlist((current) => current.filter((id) => id !== productId))
        notify('Removed from wishlist')
      } else {
        await apiRequest('/wishlist', { method: 'POST', body: JSON.stringify({ productId }) })
        setWishlist((current) => [...current, productId])
        notify('Saved to your wishlist')
      }
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Unable to update your wishlist')
    }
  }

  async function checkout(details: DeliveryDetails) {
    if (!user || !cart.length) return
    setBusy(true)
    try {
      const createdOrder = await apiRequest<ApiOrder>('/orders', { method: 'POST', body: JSON.stringify({ address: details }) })
      setOrders((current) => [mapOrder(createdOrder), ...current])
      setCart([])
      setCheckoutOpen(false)
      setDrawer(null)
      setView('orders')
      try {
        await refreshPublicData()
        notify('Order placed — thank you!')
      } catch (error) {
        notify(`Order placed, but inventory refresh failed: ${error instanceof Error ? error.message : 'unknown error'}`)
      }
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Unable to place your order')
    } finally {
      setBusy(false)
    }
  }

  async function saveProduct(draft: ProductDraft) {
    if (!user || (user.role !== 'admin' && user.role !== 'seller')) return
    setBusy(true)
    try {
      const payload = {
        ...draft,
        image: draft.image || 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=800&q=85',
      }
      let savedProduct: Product
      if (editingProduct) {
        savedProduct = await apiRequest<Product>(`/products/${encodeURIComponent(editingProduct.id)}`, { method: 'PUT', body: JSON.stringify(payload) })
        setProducts((current) => current.map((product) => product.id === savedProduct.id ? savedProduct : product))
        setManagedProducts((current) => current.map((product) => product.id === savedProduct.id ? savedProduct : product))
      } else {
        savedProduct = await apiRequest<Product>('/products', { method: 'POST', body: JSON.stringify(payload) })
        setProducts((current) => [savedProduct, ...current])
        setManagedProducts((current) => [savedProduct, ...current])
      }
      setCategories((current) => current.includes(savedProduct.category) ? current : [...current, savedProduct.category])
      setEditingProduct(null)
      setFormOpen(false)
      notify(editingProduct ? 'Product updated successfully' : 'Product published successfully')
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Unable to save product')
    } finally {
      setBusy(false)
    }
  }

  async function deleteProduct(product: Product) {
    if (!user || !window.confirm(`Delete "${product.name}"?`)) return
    try {
      await apiRequest(`/products/${encodeURIComponent(product.id)}`, { method: 'DELETE' })
      setProducts((current) => current.filter((entry) => entry.id !== product.id))
      setManagedProducts((current) => current.filter((entry) => entry.id !== product.id))
      setWishlist((current) => current.filter((id) => id !== product.id))
      notify('Product deleted')
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Unable to delete product')
    }
  }

  async function advanceOrder(order: Order) {
    if (!user || (user.role !== 'admin' && user.role !== 'seller')) return
    const nextStatus = order.status === 'confirmed' ? 'processing' : order.status === 'processing' ? 'shipped' : 'delivered'
    try {
      await apiRequest(`/orders/${encodeURIComponent(order.id)}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      })
      await refreshAccountData(user)
      notify(`Order marked ${nextStatus}`)
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Unable to update order')
    }
  }

  async function cancelOrder(order: Order) {
    if (!user || user.role !== 'buyer') return
    try {
      await apiRequest(`/orders/${encodeURIComponent(order.id)}/cancel`, { method: 'POST' })
      await refreshPublicData()
      await refreshAccountData(user)
      notify('Order cancelled')
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Unable to cancel order')
    }
  }

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setLoadError('')
    try {
      const account = await login(email, password)
      setUser(account)
      await refreshAccountData(account)
      setPassword('')
      setDrawer(null)
      setView(account.role === 'buyer' ? 'shop' : account.role)
      notify(`Signed in as ${account.role}`)
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Unable to sign in')
    } finally {
      setBusy(false)
    }
  }

  async function signOut() {
    let revokeFailure: string | null = null
    try {
      await apiRequest('/auth/logout', { method: 'POST' })
    } catch (error) {
      console.error('Unable to revoke session on logout', error)
      revokeFailure = error instanceof Error ? error.message : 'Unknown server error'
    } finally {
      setSessionToken(null)
      setUser(null)
      setCart([])
      setWishlist([])
      setOrders([])
      setManagedProducts([])
      setView('shop')
      notify(revokeFailure ? `Signed out locally, but server session revocation failed: ${revokeFailure}` : 'You have signed out')
    }
  }

  return (
    <div className="storefront">
      <div className="announcement"><Sparkles size={14} /> Meet the independent makers behind your everyday favorites.<button onClick={() => document.getElementById('market-story')?.scrollIntoView({ behavior: 'smooth' })}>Our story <ArrowRight size={12}/></button></div>
      <header className="site-header">
        <button className="mobile-menu icon-action" onClick={() => setMobileMenu(!mobileMenu)} aria-label="Toggle menu"><Menu size={21}/></button>
        <button className="wordmark" onClick={() => { setView('shop'); setCategory('All products') }}><span className="logo-mark">m</span> market<span className="wordmark-dot">.</span></button>
        <nav className={mobileMenu ? 'main-nav open' : 'main-nav'}>
          <button className={view === 'shop' ? 'nav-active' : ''} onClick={() => { setView('shop'); setMobileMenu(false) }}>Shop</button>
          <button onClick={() => { setCategory('Fashion'); setView('shop'); setMobileMenu(false) }}>Fashion</button>
          <button onClick={() => { setCategory('Home & Living'); setView('shop'); setMobileMenu(false) }}>Home & Living</button>
          <button onClick={() => document.getElementById('market-story')?.scrollIntoView({ behavior: 'smooth' })}>Our story</button>
        </nav>
        <label className="header-search"><Search size={17}/><input aria-label="Search products" placeholder="Search for anything..." value={query} onChange={(event) => { setQuery(event.target.value); setView('shop') }}/><kbd>⌘ K</kbd></label>
        <div className="header-actions">
          <button className="icon-action account-action" onClick={() => setDrawer(drawer === 'account' ? null : 'account')} aria-label="Account"><UserRound size={20}/></button>
          <button className="icon-action" onClick={() => setDrawer('wishlist')} aria-label="Wishlist"><Heart size={20}/>{wishlist.length > 0 && <span className="count-badge">{wishlist.length}</span>}</button>
          <button className="icon-action bag-action" onClick={() => setDrawer('cart')} aria-label="Shopping bag"><ShoppingBag size={20}/>{cartCount > 0 && <span className="count-badge">{cartCount}</span>}</button>
        </div>
      </header>

      <main>
        {view === 'shop' && <>
          <section className="hero">
            <div className="hero-copy"><span className="eyebrow"><Sparkles size={14}/> THE GOOD FINDS EDIT</span><h1>Find your<br/>everyday <em>favorite.</em></h1><p>Thoughtful pieces for the way you live. Discover independent makers and everyday essentials, all in one place.</p><button className="dark-button" onClick={() => { setCategory('All products'); document.getElementById('products')?.scrollIntoView({ behavior: 'smooth' }) }}>Explore the collection <ArrowRight size={17}/></button><div className="hero-proof"><div className="avatar-stack"><span>J</span><span>M</span><span>A</span><span>+</span></div><span>Loved by <strong>12,000+</strong> happy shoppers</span></div></div>
            <div className="hero-art"><div className="hero-image"><img src="https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=1200&q=90" alt="Curated fashion and lifestyle essentials"/></div><div className="hero-note"><span>THE WEEKEND EDIT</span><strong>Good things,<br/>well chosen.</strong><span>Discover the collection <ArrowRight size={13}/></span></div><div className="hero-sticker"><span>GOOD<br/>FINDS<br/>ONLY</span><Star size={15}/></div></div>
          </section>
          <section className="trust-strip"><div><Truck size={18}/><span><strong>Free shipping</strong> over ₹999</span></div><div><ShieldCheck size={18}/><span><strong>Shop with confidence</strong> every time</span></div><div><BadgeCheck size={18}/><span><strong>Independent brands</strong> we believe in</span></div><div><CreditCard size={18}/><span><strong>Easy returns</strong> within 30 days</span></div></section>
          <section className="collection-section" id="products">
            <div className="section-heading"><div><span className="eyebrow">A FEW THINGS WE LOVE</span><h2>Curated for you<span>.</span></h2><p>Good design, useful details, and a little joy in the everyday.</p></div><button className="text-link" onClick={() => { setCategory('All products'); setQuery('') }}>View all products <ArrowRight size={16}/></button></div>
            <div className="category-row">{categoryOptions.map((item) => <button key={item} className={category === item ? 'category-pill active' : 'category-pill'} onClick={() => setCategory(item)}>{item}</button>)}<label className="sort-control"><SlidersHorizontal size={15}/><select aria-label="Sort products" value={sort} onChange={(event) => setSort(event.target.value)}><option>Featured</option><option>Price: low to high</option><option>Top rated</option></select><ChevronDown size={14}/></label></div>
            <div className="product-grid">
              {loading && <div className="empty-products"><span>Loading marketplace…</span></div>}
              {loadError && !products.length && <div className="empty-products"><strong>Marketplace is unavailable</strong><span>{loadError}</span></div>}
              {visibleProducts.map((product) => <ProductCard key={product.id} product={product} isFavorite={wishlist.includes(product.id)} onSelect={setSelected} onToggleFavorite={toggleWishlist} onAddToCart={addToCart} formatPrice={money}/>)}
              {!loading && !loadError && !visibleProducts.length && <div className="empty-products"><Search size={26}/><strong>No finds just yet</strong><span>Try another search or category.</span></div>}
            </div>
          </section>
          <section className="brand-story" id="market-story"><span className="eyebrow">A MARKETPLACE WITH A POINT OF VIEW</span><h2>Made by people.<br/><em>Chosen with care.</em></h2><p>We bring together independent makers and everyday essentials that earn their place in your home. Fewer, better finds — and the stories behind them.</p><button className="text-link" onClick={() => document.getElementById('products')?.scrollIntoView({ behavior: 'smooth' })}>Meet your next favorite <ArrowRight size={16}/></button></section>
          <section className="newsletter"><div><span className="eyebrow">A GOOD EMAIL, OCCASIONALLY</span><h2>Good things in your inbox.</h2><p>New finds, thoughtful stories, and a little treat for your next order.</p></div><form onSubmit={(event) => { event.preventDefault(); notify('You’re on the list — welcome!') }}><input type="email" placeholder="Your email address" required/><button className="dark-button">Count me in <ArrowRight size={16}/></button></form></section>
        </>}

        {view === 'orders' && <OrdersPage orders={orders} formatPrice={money} onBack={() => setView('shop')} onShop={() => setView('shop')} canManageOrders={user?.role === 'admin' || user?.role === 'seller'} canCancelOrders={user?.role === 'buyer'} onAdvanceOrder={advanceOrder} onCancelOrder={cancelOrder}/>}

        {(view === 'seller' || view === 'admin') && <WorkspacePage view={view} products={managedProducts} orders={orders} formatPrice={money} onBack={() => setView('shop')} onAddProduct={() => { setEditingProduct(null); setFormOpen(true) }} onEditProduct={(product) => { setEditingProduct(product); setFormOpen(true) }} onDeleteProduct={deleteProduct} onViewOrders={() => setView('orders')}/>}
      </main>

      <footer className="site-footer"><div className="footer-main"><div className="footer-brand"><button className="wordmark" onClick={() => setView('shop')}><span className="logo-mark">m</span> market<span className="wordmark-dot">.</span></button><p>Good things for everyday living.<br/>Found with care, made to be loved.</p></div><div><strong>Explore</strong><button onClick={() => { setView('shop'); setCategory('Fashion') }}>Fashion</button><button onClick={() => { setView('shop'); setCategory('Home & Living') }}>Home & Living</button><button onClick={() => { setView('shop'); setCategory('Beauty') }}>Beauty & care</button></div><div><strong>Help</strong><button onClick={() => notify('Contact us at hello@marketplace.local')}>Contact us</button><button onClick={() => notify('Returns are accepted within 30 days')}>Shipping & returns</button><button onClick={() => setView('orders')}>Track an order</button></div><div><strong>For business</strong><button onClick={() => user?.role === 'seller' ? setView('seller') : setDrawer('account')}>Seller studio</button><button onClick={() => user?.role === 'admin' ? setView('admin') : setDrawer('account')}>Marketplace admin</button></div></div><div className="footer-bottom"><span>© 2026 market. Made for finding your next favorite.</span><span>Thoughtful finds. Independent makers.</span></div></footer>

      {drawer && <><button className="overlay" onClick={() => setDrawer(null)} aria-label="Close panel"/><aside className="side-drawer"><div className="drawer-heading"><div><span className="eyebrow">{drawer === 'cart' ? 'YOUR SELECTION' : drawer === 'wishlist' ? 'SAVED FOR LATER' : 'WELCOME TO MARKET'}</span><h2>{drawer === 'cart' ? `Your bag (${cartCount})` : drawer === 'wishlist' ? 'Your wishlist' : 'Your account'}</h2></div><button className="icon-action" onClick={() => setDrawer(null)} aria-label="Close"><X size={20}/></button></div>
        {drawer === 'account' ? <div className="account-panel"><div className="account-avatar"><UserRound size={26}/></div>{user ? <><h3>Hello, {user.name}.</h3><p>Signed in as <strong>{user.role}</strong> · {user.email}</p>{user.role === 'buyer' ? <button className="account-link" onClick={() => { setDrawer(null); setView('orders') }}><Package size={18}/> Your orders <ChevronRight size={16}/></button> : <button className="account-link" onClick={() => { setDrawer(null); setView(user.role === 'admin' ? 'admin' : 'seller') }}><Package size={18}/> Open {user.role === 'admin' ? 'admin dashboard' : 'seller studio'} <ChevronRight size={16}/></button>}<button className="account-link" onClick={signOut}><LogOut size={18}/> Sign out <ChevronRight size={16}/></button></> : <><h3>Welcome to market.</h3><p>Sign in to shop, manage your orders, or run your seller account.</p><form className="account-login" onSubmit={signIn}><label>Email<input type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)}/></label><label>Password<input type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)}/></label><button className="dark-button" type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'} <ArrowRight size={16}/></button></form><p className="demo-note">Demo accounts: admin@ecommerce.com, seller@ecommerce.com, buyer@ecommerce.com. Passwords: Admin@123, Seller@123, Buyer@123.</p></>}</div>
          : <>{(drawer === 'cart' ? cartProducts : products.filter((product) => wishlist.includes(product.id)).map((product) => ({ product, productId: product.id, quantity: 1 }))).length ? <div className="drawer-items">{(drawer === 'cart' ? cartProducts : products.filter((product) => wishlist.includes(product.id)).map((product) => ({ product, productId: product.id, quantity: 1 }))).map((line) => <article className="drawer-item" key={line.product.id}><img src={line.product.image} alt={line.product.name}/><div className="drawer-item-info"><strong>{line.product.name}</strong><span>{line.product.category}</span><b>{money(line.product.price)}</b>{drawer === 'cart' && <div className="quantity-control"><button onClick={() => changeQuantity(line.productId, -1)} aria-label="Decrease quantity"><Minus size={13}/></button><span>{line.quantity}</span><button onClick={() => changeQuantity(line.productId, 1)} aria-label="Increase quantity"><Plus size={13}/></button></div>}</div><button className="remove-item" onClick={() => drawer === 'cart' ? changeQuantity(line.productId, -line.quantity) : toggleWishlist(line.productId)} aria-label="Remove item"><X size={16}/></button></article>)}</div> : <div className="drawer-empty"><ShoppingBag size={28}/><strong>Nothing here just yet.</strong><span>Let’s find something you’ll love.</span></div>}{drawer === 'cart' && cartProducts.length > 0 && <div className="drawer-checkout"><div><span>Subtotal</span><strong>{money(subtotal)}</strong></div><small>Shipping and any discounts are calculated at checkout.</small><button className="dark-button" onClick={() => user ? setCheckoutOpen(true) : setDrawer('account')}>Continue to checkout <ArrowRight size={16}/></button><button className="continue-shopping" onClick={() => setDrawer(null)}>Continue shopping</button></div>}</>}
      </aside></>}

      {selected && <div className="modal-backdrop" onClick={() => setSelected(null)}><section className="product-modal" onClick={(event) => event.stopPropagation()}><button className="modal-close icon-action" onClick={() => setSelected(null)} aria-label="Close"><X size={19}/></button><img src={selected.image} alt={selected.name}/><div className="modal-product-info"><span className="eyebrow">{selected.category} · {selected.seller}</span><h2>{selected.name}</h2><div className="modal-rating"><Star size={15} fill="currentColor"/>{selected.rating} <span>({selected.reviews} reviews)</span></div><div className="modal-price"><strong>{money(selected.price)}</strong><del>{money(selected.originalPrice)}</del></div><p>{selected.description}</p><div className="availability"><BadgeCheck size={16}/> {selected.stock > 0 ? `${selected.stock} available · Ships in 1–2 business days` : 'Currently out of stock'}</div><div className="modal-actions"><button className="dark-button" onClick={() => { void addToCart(selected); setSelected(null) }}>Add to bag <ShoppingBag size={16}/></button><button className="outline-button" onClick={() => void toggleWishlist(selected.id)}><Heart size={16}/> Save</button></div></div></section></div>}

      {formOpen && <AddProductModal onClose={() => { setFormOpen(false); setEditingProduct(null) }} onPublish={saveProduct} categories={categories} initialProduct={editingProduct}/>}
      {checkoutOpen && <CheckoutModal total={subtotal} formatPrice={money} onClose={() => setCheckoutOpen(false)} onSubmit={checkout}/>}

      {toast && <div className="toast"><BadgeCheck size={17}/>{toast}</div>}
      <button className="orders-fab" onClick={() => setView('orders')} title="Your orders"><Package size={17}/><span>Orders</span></button>
    </div>
  )
}

export default App
