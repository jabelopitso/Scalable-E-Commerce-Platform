const express = require('express');
const { createProxyMiddleware } = require('http-proxy-middleware');
const cors = require('cors');
const helmet = require('helmet');

const app = express();
const PORT = process.env.PORT || 8080;

app.use(helmet());
app.use(cors());
app.use(express.json());

// Service routes
const services = {
  '/api/users': 'http://user-service:8081',
  '/api/products': 'http://product-service:8082',
  '/api/cart': 'http://cart-service:8083',
  '/api/orders': 'http://order-service:8084',
  '/api/payments': 'http://payment-service:8085',
  '/api/notifications': 'http://notification-service:8086'
};

// Create proxies for each service
Object.keys(services).forEach(route => {
  app.use(route, createProxyMiddleware({
    target: services[route],
    changeOrigin: true,
    pathRewrite: {
      [`^${route}`]: ''
    }
  }));
});

app.get('/health', (req, res) => {
  res.json({ status: 'API Gateway is running', timestamp: new Date().toISOString() });
});

app.listen(PORT, () => {
  console.log(`API Gateway running on port ${PORT}`);
});