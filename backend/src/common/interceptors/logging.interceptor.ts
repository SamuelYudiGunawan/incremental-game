import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  Inject,
  forwardRef,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { MetricsService } from '../../metrics/metrics.service';

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  constructor(
    @Inject(forwardRef(() => MetricsService))
    private readonly metricsService: MetricsService,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest();
    const { method, route } = request;
    const routePath = route?.path || 'unknown';
    const startTime = Date.now();

    // Increment active connections when request starts
    this.metricsService.activeConnections.inc();

    return next.handle().pipe(
      tap({
        next: () => {
          const duration = (Date.now() - startTime) / 1000;
          const status = context.switchToHttp().getResponse().statusCode;

          // Decrement active connections when request completes
          this.metricsService.activeConnections.dec();

          // Record metrics
          this.metricsService.httpRequestsTotal.inc({
            method,
            route: routePath,
            status: status.toString(),
          });

          this.metricsService.httpRequestDuration.observe(
            { method, route: routePath },
            duration,
          );

          // Track errors
          if (status >= 400) {
            this.metricsService.httpErrorsTotal.inc({
              method,
              route: routePath,
              status: status.toString(),
            });
          }
        },
        error: (error) => {
          const duration = (Date.now() - startTime) / 1000;
          const status = error.status || 500;

          // Decrement active connections when request errors
          this.metricsService.activeConnections.dec();

          this.metricsService.httpRequestsTotal.inc({
            method,
            route: routePath,
            status: status.toString(),
          });

          this.metricsService.httpRequestDuration.observe(
            { method, route: routePath },
            duration,
          );

          this.metricsService.httpErrorsTotal.inc({
            method,
            route: routePath,
            status: status.toString(),
          });
        },
      }),
    );
  }
}
