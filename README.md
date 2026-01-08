# Scalable E-Commerce Platform

A microservices-based e-commerce platform built with Node.js, Docker, PostgreSQL, and Redis.

## Architecture

The platform consists of 6 core microservices:

- **API Gateway** (Port 8080) - Routes requests to appropriate services
- **User Service** (Port 8081) - Authentication and user management
- **Product Service** (Port 8082) - Product catalog and inventory
- **Cart Service** (Port 8083) - Shopping cart management
- **Order Service** (Port 8084) - Order processing and tracking
- **Payment Service** (Port 8085) - Payment processing simulation
- **Notification Service** (Port 8086) - Email and SMS notifications

## Prerequisites

- Docker and Docker Compose
- Node.js 18+ (for local development)

## Quick Start

1. **Clone and navigate to the project:**
   ```bash
   cd Scalable-E-Commerce-Platform
   ```

2. **Start all services:**
   ```bash
   docker-compose up --build
   ```

3. **Access the API Gateway:**
   ```
   http://localhost:8080
   ```

## API Endpoints

### User Service
- `POST /api/users/register` - Register new user
- `POST /api/users/login` - User login
- `GET /api/users/profile/:id` - Get user profile

### Product Service
- `GET /api/products` - List products (with pagination)
- `GET /api/products/:id` - Get product details
- `POST /api/products` - Create product
- `PUT /api/products/:id/stock` - Update stock

### Cart Service
- `GET /api/cart/:userId` - Get user's cart
- `POST /api/cart/:userId/items` - Add item to cart
- `PUT /api/cart/:userId/items/:productId` - Update item quantity
- `DELETE /api/cart/:userId/items/:productId` - Remove item
- `DELETE /api/cart/:userId` - Clear cart

### Order Service
- `POST /api/orders` - Create order
- `GET /api/orders/user/:userId` - Get user's orders
- `GET /api/orders/:orderId` - Get order details
- `PUT /api/orders/:orderId/status` - Update order status

### Payment Service
- `POST /api/payments/process` - Process payment
- `GET /api/payments/:paymentId` - Get payment details
- `POST /api/payments/refund/:paymentId` - Process refund

### Notification Service
- `POST /api/notifications/email` - Send email
- `POST /api/notifications/sms` - Send SMS
- `POST /api/notifications/order-notification` - Send order notification

## Example Usage

### 1. Register a User
```bash
curl -X POST http://localhost:8080/api/users/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "user@example.com",
    "password": "password123",
    "firstName": "John",
    "lastName": "Doe"
  }'
```

### 2. Add Product to Cart
```bash
curl -X POST http://localhost:8080/api/cart/1/items \
  -H "Content-Type: application/json" \
  -d '{
    "productId": 1,
    "quantity": 2
  }'
```

### 3. Create Order
```bash
curl -X POST http://localhost:8080/api/orders \
  -H "Content-Type: application/json" \
  -d '{
    "userId": 1,
    "shippingAddress": "123 Main St, City, State",
    "paymentMethod": "credit_card"
  }'
```

## Development

### Running Individual Services

Each service can be run independently:

```bash
cd user-service
npm install
npm start
```

### Database Schema

The platform uses PostgreSQL with the following main tables:
- `users` - User accounts
- `products` - Product catalog
- `orders` - Order records
- `order_items` - Order line items
- `payments` - Payment transactions

### Caching

Redis is used for:
- Shopping cart storage (with TTL)
- Session management
- Caching frequently accessed data

## Scaling Considerations

### Horizontal Scaling
- Each microservice can be scaled independently
- Use Docker Swarm or Kubernetes for orchestration
- Implement load balancing with NGINX or HAProxy

### Database Scaling
- Read replicas for product catalog
- Sharding for user data
- Separate databases per service for true microservices isolation

### Monitoring
- Add Prometheus for metrics collection
- Use Grafana for visualization
- Implement ELK stack for centralized logging

## Security Features

- Password hashing with bcrypt
- JWT token authentication
- Input validation with Joi
- CORS and Helmet middleware
- Environment variable configuration

## Production Deployment

1. **Environment Variables:**
   Create `.env` files for each service with production values

2. **SSL/TLS:**
   Configure HTTPS in the API Gateway

3. **Database:**
   Use managed PostgreSQL service (AWS RDS, Google Cloud SQL)

4. **Caching:**
   Use managed Redis service (AWS ElastiCache, Redis Cloud)

5. **Monitoring:**
   Implement health checks and monitoring

## Contributing

1. Fork the repository
2. Create feature branch
3. Make changes
4. Add tests
5. Submit pull request

## License

MIT License