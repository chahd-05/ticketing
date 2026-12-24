import {
  CallHandler,
  ExecutionContext,
  HttpException,
  Injectable,
  Logger,
  NestInterceptor,
} from '@nestjs/common';
import { Observable, tap } from 'rxjs';

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger(LoggingInterceptor.name);

  intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Observable<unknown> {
    const startTime = Date.now();

    const http = context.switchToHttp();
    const request = http.getRequest();
    const response = http.getResponse();

    const method = request.method;
    const route = request.route?.path ?? request.originalUrl ?? request.url;

    return next.handle().pipe(
      tap({
        next: () => {
          this.logRequest(method, route, response.statusCode, startTime);
        },
        error: (error: unknown) => {
          const status =
            error instanceof HttpException ? error.getStatus() : 500;

          this.logRequest(method, route, status, startTime);
        },
      }),
    );
  }

  private logRequest(
    method: string,
    route: string,
    status: number,
    startTime: number,
  ): void {
    const duration = Date.now() - startTime;

    this.logger.log(
      `${method} ${route} | Status: ${status} | Duration: ${duration}ms`,
    );
  }
}