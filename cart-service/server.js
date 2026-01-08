const express = require('express');
const redis = require('redis');
const axios = require('axios');
const Joi = require('joi');

const app = express();
const PORT = process.env.PORT || 8083;

app.use(express.json());

const redisClient = redis.createClient({
  host: process.env.REDIS_HOST || 'localhost',
  port: process.env.REDIS_PORT || 6379
});

const PRODUCT_SERVICE_URL = process.env.PRODUCT_SERVICE_URL || 'http://localhost:8082';

redisClient.on('error', (err) => console.log('Redis Client Error', err));
redisClient.connect();

const cartItemSchema = Joi.object({
  productId: Joi.number().integer().positive().required(),
  quantity: Joi.number().integer().positive().required()
});

app.get('/:userId', async (req, res) => {
  try {
    const cartData = await redisClient.get(`cart:${req.params.userId}`);
    
    if (!cartData) {
      return res.json({ items: [], total: 0 });
    }
    
    const cart = JSON.parse(cartData);
    
    // Fetch product details for each item
    const itemsWithDetails = await Promise.all(
      cart.items.map(async (item) => {
        try {
          const productResponse = await axios.get(`${PRODUCT_SERVICE_URL}/${item.productId}`);
          return {
            ...item,
            product: productResponse.data,
            subtotal: productResponse.data.price * item.quantity
          };
        } catch (error) {
          return { ...item, product: null, subtotal: 0 };
        }
      })
    );
    
    const total = itemsWithDetails.reduce((sum, item) => sum + item.subtotal, 0);
    
    res.json({
      items: itemsWithDetails,
      total: total.toFixed(2)
    });
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.post('/:userId/items', async (req, res) => {
  try {
    const { error } = cartItemSchema.validate(req.body);
    if (error) return res.status(400).json({ error: error.details[0].message });

    const { productId, quantity } = req.body;
    const userId = req.params.userId;
    
    // Verify product exists
    try {
      await axios.get(`${PRODUCT_SERVICE_URL}/${productId}`);
    } catch (error) {
      return res.status(404).json({ error: 'Product not found' });
    }
    
    const cartKey = `cart:${userId}`;
    const cartData = await redisClient.get(cartKey);
    
    let cart = cartData ? JSON.parse(cartData) : { items: [] };
    
    const existingItemIndex = cart.items.findIndex(item => item.productId === productId);
    
    if (existingItemIndex >= 0) {
      cart.items[existingItemIndex].quantity += quantity;
    } else {
      cart.items.push({ productId, quantity });
    }
    
    await redisClient.setEx(cartKey, 3600, JSON.stringify(cart)); // 1 hour expiry
    
    res.status(201).json({ message: 'Item added to cart' });
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.put('/:userId/items/:productId', async (req, res) => {
  try {
    const { quantity } = req.body;
    const userId = req.params.userId;
    const productId = parseInt(req.params.productId);
    
    if (quantity <= 0) {
      return res.status(400).json({ error: 'Quantity must be positive' });
    }
    
    const cartKey = `cart:${userId}`;
    const cartData = await redisClient.get(cartKey);
    
    if (!cartData) {
      return res.status(404).json({ error: 'Cart not found' });
    }
    
    const cart = JSON.parse(cartData);
    const itemIndex = cart.items.findIndex(item => item.productId === productId);
    
    if (itemIndex === -1) {
      return res.status(404).json({ error: 'Item not found in cart' });
    }
    
    cart.items[itemIndex].quantity = quantity;
    
    await redisClient.setEx(cartKey, 3600, JSON.stringify(cart));
    
    res.json({ message: 'Cart updated' });
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.delete('/:userId/items/:productId', async (req, res) => {
  try {
    const userId = req.params.userId;
    const productId = parseInt(req.params.productId);
    
    const cartKey = `cart:${userId}`;
    const cartData = await redisClient.get(cartKey);
    
    if (!cartData) {
      return res.status(404).json({ error: 'Cart not found' });
    }
    
    const cart = JSON.parse(cartData);
    cart.items = cart.items.filter(item => item.productId !== productId);
    
    await redisClient.setEx(cartKey, 3600, JSON.stringify(cart));
    
    res.json({ message: 'Item removed from cart' });
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.delete('/:userId', async (req, res) => {
  try {
    await redisClient.del(`cart:${req.params.userId}`);
    res.json({ message: 'Cart cleared' });
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/health', (req, res) => {
  res.json({ status: 'Cart Service is running' });
});

app.listen(PORT, () => {
  console.log(`Cart Service running on port ${PORT}`);
});