.PHONY: build up down logs clean test

# Build and start all services
build:
	docker-compose build

# Start all services
up:
	docker-compose up -d

# Start with build
up-build:
	docker-compose up --build -d

# Stop all services
down:
	docker-compose down

# View logs
logs:
	docker-compose logs -f

# Clean up containers and volumes
clean:
	docker-compose down -v
	docker system prune -f

# Check service health
health:
	@echo "Checking service health..."
	@curl -s http://localhost:8080/health || echo "API Gateway: DOWN"
	@curl -s http://localhost:8081/health || echo "User Service: DOWN"
	@curl -s http://localhost:8082/health || echo "Product Service: DOWN"
	@curl -s http://localhost:8083/health || echo "Cart Service: DOWN"
	@curl -s http://localhost:8084/health || echo "Order Service: DOWN"
	@curl -s http://localhost:8085/health || echo "Payment Service: DOWN"
	@curl -s http://localhost:8086/health || echo "Notification Service: DOWN"

# Development setup
dev-setup:
	@echo "Setting up development environment..."
	@for service in api-gateway user-service product-service cart-service order-service payment-service notification-service; do \
		echo "Installing dependencies for $$service..."; \
		cd $$service && npm install && cd ..; \
	done

# Run tests (placeholder)
test:
	@echo "Running tests..."
	@echo "Tests not implemented yet"