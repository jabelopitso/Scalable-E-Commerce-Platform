const express = require('express');
const { Pool } = require('pg');
const Joi = require('joi');

const app = express();
const PORT = process.env.PORT || 8085;

app.use(express.json());

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT || 5432,
  database: process.env.DB_NAME || 'ecommerce',
  user: process.env.DB_USER || 'admin',
  password: process.env.DB_PASSWORD || 'password'
});

async function initDB() {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS payments (
        id SERIAL PRIMARY KEY,
        order_id INTEGER NOT NULL,
        amount DECIMAL(10,2) NOT NULL,
        payment_method VARCHAR(50) NOT NULL,
        status VARCHAR(50) DEFAULT 'pending',
        transaction_id VARCHAR(255),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    
    console.log('Payments table initialized');
  } catch (error) {
    console.error('Database initialization error:', error);
  }
}

const paymentSchema = Joi.object({
  orderId: Joi.number().integer().positive().required(),
  amount: Joi.number().positive().required(),
  paymentMethod: Joi.string().valid('credit_card', 'paypal', 'stripe').required()
});

// Simulate payment processing
async function processPayment(paymentMethod, amount) {
  // Simulate processing delay
  await new Promise(resolve => setTimeout(resolve, 1000));
  
  // Simulate 95% success rate
  const success = Math.random() > 0.05;
  
  if (success) {
    return {
      success: true,
      transactionId: `txn_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
    };
  } else {
    throw new Error('Payment processing failed');
  }
}

app.post('/process', async (req, res) => {
  try {
    const { error } = paymentSchema.validate(req.body);
    if (error) return res.status(400).json({ error: error.details[0].message });

    const { orderId, amount, paymentMethod } = req.body;
    
    // Create payment record
    const paymentResult = await pool.query(
      'INSERT INTO payments (order_id, amount, payment_method) VALUES ($1, $2, $3) RETURNING *',
      [orderId, amount, paymentMethod]
    );
    
    const payment = paymentResult.rows[0];
    
    try {
      // Process payment with external gateway (simulated)
      const paymentResponse = await processPayment(paymentMethod, amount);
      
      // Update payment status
      await pool.query(
        'UPDATE payments SET status = $1, transaction_id = $2 WHERE id = $3',
        ['completed', paymentResponse.transactionId, payment.id]
      );
      
      res.json({
        paymentId: payment.id,
        status: 'completed',
        transactionId: paymentResponse.transactionId
      });
      
    } catch (paymentError) {
      // Update payment status to failed
      await pool.query(
        'UPDATE payments SET status = $1 WHERE id = $2',
        ['failed', payment.id]
      );
      
      res.status(400).json({
        paymentId: payment.id,
        status: 'failed',
        error: paymentError.message
      });
    }
    
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/:paymentId', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM payments WHERE id = $1', [req.params.paymentId]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Payment not found' });
    }
    
    res.json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/order/:orderId', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM payments WHERE order_id = $1', [req.params.orderId]);
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.post('/refund/:paymentId', async (req, res) => {
  try {
    const { amount } = req.body;
    
    const paymentResult = await pool.query('SELECT * FROM payments WHERE id = $1', [req.params.paymentId]);
    
    if (paymentResult.rows.length === 0) {
      return res.status(404).json({ error: 'Payment not found' });
    }
    
    const payment = paymentResult.rows[0];
    
    if (payment.status !== 'completed') {
      return res.status(400).json({ error: 'Cannot refund non-completed payment' });
    }
    
    // Simulate refund processing
    const refundAmount = amount || payment.amount;
    
    // Create refund record
    await pool.query(
      'INSERT INTO payments (order_id, amount, payment_method, status, transaction_id) VALUES ($1, $2, $3, $4, $5)',
      [payment.order_id, -refundAmount, payment.payment_method, 'refunded', `refund_${payment.transaction_id}`]
    );
    
    res.json({
      message: 'Refund processed successfully',
      refundAmount,
      refundId: `refund_${payment.transaction_id}`
    });
    
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/health', (req, res) => {
  res.json({ status: 'Payment Service is running' });
});

app.listen(PORT, async () => {
  await initDB();
  console.log(`Payment Service running on port ${PORT}`);
});