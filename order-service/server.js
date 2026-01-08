const express = require('express');
const { Pool } = require('pg');
const axios = require('axios');
const Joi = require('joi');

const app = express();
const PORT = process.env.PORT || 8084;

app.use(express.json());

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT || 5432,
  database: process.env.DB_NAME || 'ecommerce',
  user: process.env.DB_USER || 'admin',
  password: process.env.DB_PASSWORD || 'password'
});

const CART_SERVICE_URL = process.env.CART_SERVICE_URL || 'http://localhost:8083';
const PAYMENT_SERVICE_URL = process.env.PAYMENT_SERVICE_URL || 'http://localhost:8085';

async function initDB() {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS orders (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL,
        total_amount DECIMAL(10,2) NOT NULL,
        status VARCHAR(50) DEFAULT 'pending',
        shipping_address TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    
    await pool.query(`
      CREATE TABLE IF NOT EXISTS order_items (
        id SERIAL PRIMARY KEY,
        order_id INTEGER REFERENCES orders(id),
        product_id INTEGER NOT NULL,
        quantity INTEGER NOT NULL,
        price DECIMAL(10,2) NOT NULL
      )
    `);
    
    console.log('Orders tables initialized');
  } catch (error) {
    console.error('Database initialization error:', error);
  }
}

const orderSchema = Joi.object({
  userId: Joi.number().integer().positive().required(),
  shippingAddress: Joi.string().required(),
  paymentMethod: Joi.string().required()
});

app.post('/', async (req, res) => {
  const client = await pool.connect();
  
  try {
    const { error } = orderSchema.validate(req.body);
    if (error) return res.status(400).json({ error: error.details[0].message });

    const { userId, shippingAddress, paymentMethod } = req.body;
    
    // Get cart items
    const cartResponse = await axios.get(`${CART_SERVICE_URL}/${userId}`);
    const cart = cartResponse.data;
    
    if (!cart.items || cart.items.length === 0) {
      return res.status(400).json({ error: 'Cart is empty' });
    }
    
    await client.query('BEGIN');
    
    // Create order
    const orderResult = await client.query(
      'INSERT INTO orders (user_id, total_amount, shipping_address) VALUES ($1, $2, $3) RETURNING *',
      [userId, cart.total, shippingAddress]
    );
    
    const order = orderResult.rows[0];
    
    // Create order items
    for (const item of cart.items) {
      await client.query(
        'INSERT INTO order_items (order_id, product_id, quantity, price) VALUES ($1, $2, $3, $4)',
        [order.id, item.productId, item.quantity, item.product.price]
      );
    }
    
    // Process payment
    try {
      await axios.post(`${PAYMENT_SERVICE_URL}/process`, {
        orderId: order.id,
        amount: cart.total,
        paymentMethod
      });
      
      // Update order status
      await client.query('UPDATE orders SET status = $1 WHERE id = $2', ['confirmed', order.id]);
      
      // Clear cart
      await axios.delete(`${CART_SERVICE_URL}/${userId}`);
      
    } catch (paymentError) {
      await client.query('UPDATE orders SET status = $1 WHERE id = $2', ['payment_failed', order.id]);
      throw new Error('Payment processing failed');
    }
    
    await client.query('COMMIT');
    
    res.status(201).json({
      orderId: order.id,
      status: 'confirmed',
      totalAmount: order.total_amount
    });
    
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Order creation error:', error);
    res.status(500).json({ error: error.message || 'Internal server error' });
  } finally {
    client.release();
  }
});

app.get('/user/:userId', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT o.*, 
       json_agg(json_build_object('productId', oi.product_id, 'quantity', oi.quantity, 'price', oi.price)) as items
       FROM orders o
       LEFT JOIN order_items oi ON o.id = oi.order_id
       WHERE o.user_id = $1
       GROUP BY o.id
       ORDER BY o.created_at DESC`,
      [req.params.userId]
    );
    
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/:orderId', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT o.*, 
       json_agg(json_build_object('productId', oi.product_id, 'quantity', oi.quantity, 'price', oi.price)) as items
       FROM orders o
       LEFT JOIN order_items oi ON o.id = oi.order_id
       WHERE o.id = $1
       GROUP BY o.id`,
      [req.params.orderId]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Order not found' });
    }
    
    res.json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.put('/:orderId/status', async (req, res) => {
  try {
    const { status } = req.body;
    const validStatuses = ['pending', 'confirmed', 'shipped', 'delivered', 'cancelled'];
    
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }
    
    const result = await pool.query(
      'UPDATE orders SET status = $1 WHERE id = $2 RETURNING *',
      [status, req.params.orderId]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Order not found' });
    }
    
    res.json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/health', (req, res) => {
  res.json({ status: 'Order Service is running' });
});

app.listen(PORT, async () => {
  await initDB();
  console.log(`Order Service running on port ${PORT}`);
});