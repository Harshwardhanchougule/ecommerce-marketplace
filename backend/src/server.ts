import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import { errorHandler, HttpError } from './http.js'
import adminRouter from './routes/admin.js'
import authRouter from './routes/auth.js'
import { cartRouter, ordersRouter, wishlistRouter } from './routes/commerce.js'
import categoriesRouter from './routes/categories.js'
import productsRouter from './routes/products.js'
import { initializeStore } from './store.js'

const defaultOrigins = ['http://localhost:5173', 'http://127.0.0.1:5173']
const allowedOrigins = process.env.CORS_ORIGIN?.split(',').map((origin) => origin.trim()).filter(Boolean) || defaultOrigins
const app = express()

app.disable('x-powered-by')
app.use(helmet())
app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true)
      return
    }
    callback(new HttpError(403, 'Origin is not allowed'))
  },
}))
app.use(express.json({ limit: '100kb' }))
app.get('/api/health', (_request, response) => response.json({ status: 'ok' }))
app.use('/api/auth', authRouter)
app.use('/api/products', productsRouter)
app.use('/api/categories', categoriesRouter)
app.use('/api/cart', cartRouter)
app.use('/api/wishlist', wishlistRouter)
app.use('/api/orders', ordersRouter)
app.use('/api/admin', adminRouter)
app.use((_request, response) => response.status(404).json({ error: 'Endpoint not found' }))
app.use(errorHandler)

const port = Number(process.env.PORT || 3001)
await initializeStore()
app.listen(port, () => {
  console.log(`Marketplace API listening on http://localhost:${port}`)
})
