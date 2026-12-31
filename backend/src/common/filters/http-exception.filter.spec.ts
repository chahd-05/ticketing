import {
  ArgumentsHost,
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { HttpExceptionFilter } from './http-exception.filter';

describe('HttpExceptionFilter', () => {
  let filter: HttpExceptionFilter;
  let response: {
    status: jest.Mock;
    json: jest.Mock;
  };
  let host: ArgumentsHost;

  beforeEach(() => {
    filter = new HttpExceptionFilter();

    response = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    };

    const request = { url: '/test' };

    host = {
      switchToHttp: jest.fn().mockReturnValue({
        getResponse: () => response,
        getRequest: () => request,
      }),
    } as unknown as ArgumentsHost;
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it.each([
    [400, new BadRequestException('Bad request')],
    [401, new UnauthorizedException('Unauthorized')],
    [403, new ForbiddenException('Forbidden')],
    [404, new NotFoundException('Not found')],
    [409, new ConflictException('Conflict')],
  ])('should return HTTP %i for known exceptions', (status, exception) => {
    filter.catch(exception as HttpException, host);

    expect(response.status).toHaveBeenCalledWith(status);

    expect(response.json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: status,
        timestamp: expect.any(String),
        path: '/test',
        message: expect.any(String),
      }),
    );
  });

  it('should return a safe 500 response for unknown errors', () => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation();

    const exception = new Error('Database internal details');

    filter.catch(exception, host);

    expect(response.status).toHaveBeenCalledWith(
      HttpStatus.INTERNAL_SERVER_ERROR,
    );

    expect(response.json).toHaveBeenCalledWith({
      statusCode: 500,
      timestamp: expect.any(String),
      path: '/test',
      message: 'Internal server error',
    });
  });
});