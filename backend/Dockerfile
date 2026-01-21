FROM node:18-alpine

WORKDIR /app

# Configure npm for better network resilience
RUN npm config set fetch-retries 5 && \
    npm config set fetch-retry-mintimeout 20000 && \
    npm config set fetch-retry-maxtimeout 120000 && \
    npm config set fetch-timeout 300000

# Copy package files
COPY package*.json ./

# Install all dependencies (including dev dependencies for development)
# Add retry logic for network issues
RUN npm install --legacy-peer-deps || \
    (sleep 5 && npm install --legacy-peer-deps) || \
    (sleep 10 && npm install --legacy-peer-deps)

# Copy source code
COPY . .

# Expose port
EXPOSE 3000

# Default to development mode (can be overridden)
CMD ["npm", "run", "start:dev"]
