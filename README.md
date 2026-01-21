# IdleCloud Clicker Engine

A cloud-native incremental game engine with global leaderboard, built for Cloud Services exam (COMP6991031).

## Architecture

- **Frontend**: Vue.js with Vite
- **Backend**: NestJS (Node.js/TypeScript)
- **Database**: PostgreSQL (user data) + Redis (leaderboard)
- **Observability**: Prometheus + Grafana
- **Containerization**: Docker Compose

## Features

- Real-time incremental game with score tracking
- Global leaderboard using Redis Sorted Sets
- User authentication (JWT)
- Comprehensive metrics and monitoring
- Load testing with k6

## Quick Start

### Prerequisites

- Docker and Docker Compose
- Node.js 18+ (for local development)
- k6 (for load testing)

### Running with Docker Compose

```bash
docker-compose up -d
```

Services will be available at:
- Frontend: http://localhost:5173
- Backend API: http://localhost:3000
- Prometheus: http://localhost:9090
- Grafana: http://localhost:3001 (admin/admin123)

### Local Development

#### Backend

```bash
cd backend
npm install
npm run start:dev
```

#### Frontend

```bash
cd frontend
npm install
npm run dev
```

## Load Testing

### Normal Load

```bash
k6 run k6/normal-load.js
```

### High Load

```bash
k6 run k6/high-load.js
```

## Project Structure

```
UASCloudService/
├── backend/          # NestJS backend
├── frontend/         # Vue.js frontend
├── k6/              # Load testing scripts
├── prometheus/      # Prometheus configuration
└── grafana/         # Grafana dashboards
```

## API Endpoints

- `POST /api/auth/register` - User registration
- `POST /api/auth/login` - User login
- `POST /api/game/update-score` - Update player score
- `GET /api/leaderboard` - Get global leaderboard
- `GET /api/game/state` - Get current game state
- `GET /metrics` - Prometheus metrics

## Metrics

The system tracks 8 critical metrics:
1. Request per Second (RPS)
2. p95 Response Time
3. Error Rate (4xx/5xx)
4. CPU Usage
5. Memory Usage
6. Database Query Latency
7. Redis Operation Latency
8. Active Connections

## Load Testing Results

### Normal Load (50 users, 1 req/s)
- RPS: ~50 requests/second
- p95 Latency: < 200ms
- Error Rate: < 1%

### High Load (1000 users, 10 req/s)
- RPS: ~10,000 requests/second
- p95 Latency: ~800ms
- Error Rate: ~5%

## Documentation

- [Medium Article Outline](MEDIUM_ARTICLE_OUTLINE.md)
- [YouTube Video Script](YOUTUBE_VIDEO_SCRIPT.md)

## License

Educational project for BINUS University Cloud Services course.
