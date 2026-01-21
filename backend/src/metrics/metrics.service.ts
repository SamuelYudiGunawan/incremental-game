import { Injectable } from '@nestjs/common';
import { Counter, Histogram, Gauge, Registry, collectDefaultMetrics } from 'prom-client';

@Injectable()
export class MetricsService {
  private readonly registry: Registry;

  // HTTP Metrics
  public readonly httpRequestsTotal: Counter<string>;
  public readonly httpRequestDuration: Histogram<string>;
  public readonly httpErrorsTotal: Counter<string>;

  // Game Metrics
  public readonly gameScoreUpdatesTotal: Counter<string>;
  public readonly leaderboardOperationsTotal: Counter<string>;

  // Database Metrics
  public readonly databaseQueryDuration: Histogram<string>;
  public readonly databaseErrorsTotal: Counter<string>;

  // Redis Metrics
  public readonly redisOperationDuration: Histogram<string>;
  public readonly redisErrorsTotal: Counter<string>;

  // System Metrics
  public readonly activeConnections: Gauge<string>;
  public readonly errorRate: Gauge<string>;

  constructor() {
    this.registry = new Registry();
    
    // Collect default Node.js process metrics (CPU, memory, event loop, etc.)
    collectDefaultMetrics({ register: this.registry });

    // HTTP Metrics
    this.httpRequestsTotal = new Counter({
      name: 'http_requests_total',
      help: 'Total number of HTTP requests',
      labelNames: ['method', 'route', 'status'],
      registers: [this.registry],
    });

    this.httpRequestDuration = new Histogram({
      name: 'http_request_duration_seconds',
      help: 'HTTP request duration in seconds',
      labelNames: ['method', 'route'],
      buckets: [0.1, 0.5, 1, 2, 5],
      registers: [this.registry],
    });

    this.httpErrorsTotal = new Counter({
      name: 'http_errors_total',
      help: 'Total number of HTTP errors',
      labelNames: ['method', 'route', 'status'],
      registers: [this.registry],
    });

    // Game Metrics
    this.gameScoreUpdatesTotal = new Counter({
      name: 'game_score_updates_total',
      help: 'Total number of score updates',
      registers: [this.registry],
    });

    this.leaderboardOperationsTotal = new Counter({
      name: 'leaderboard_operations_total',
      help: 'Total number of leaderboard operations',
      labelNames: ['operation'],
      registers: [this.registry],
    });

    // Database Metrics
    this.databaseQueryDuration = new Histogram({
      name: 'database_query_duration_seconds',
      help: 'Database query duration in seconds',
      labelNames: ['operation'],
      buckets: [0.01, 0.05, 0.1, 0.5, 1, 2],
      registers: [this.registry],
    });

    this.databaseErrorsTotal = new Counter({
      name: 'database_errors_total',
      help: 'Total number of database errors',
      registers: [this.registry],
    });

    // Redis Metrics
    this.redisOperationDuration = new Histogram({
      name: 'redis_operation_duration_seconds',
      help: 'Redis operation duration in seconds',
      labelNames: ['operation'],
      buckets: [0.001, 0.005, 0.01, 0.05, 0.1],
      registers: [this.registry],
    });

    this.redisErrorsTotal = new Counter({
      name: 'redis_errors_total',
      help: 'Total number of Redis errors',
      registers: [this.registry],
    });

    // System Metrics
    this.activeConnections = new Gauge({
      name: 'active_connections',
      help: 'Number of active connections',
      registers: [this.registry],
    });

    this.errorRate = new Gauge({
      name: 'error_rate',
      help: 'Error rate percentage',
      registers: [this.registry],
    });
  }

  getRegistry(): Registry {
    return this.registry;
  }
}
