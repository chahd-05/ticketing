import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import request from 'supertest';
import { App } from 'supertest/types';
import { Model, Types } from 'mongoose';
import * as bcrypt from 'bcrypt';

import { AppModule } from '../src/app.module';
import { Event } from '../src/events/schemas/event.schema';
import { User } from '../src/users/schemas/user.schema';
import { UserRole } from '../src/users/enums/user-role.enum';
import { LoggingInterceptor } from '../src/common/pipes/interceptors/logging.interceptor';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';

describe('Events (e2e)', () => {
  let app: INestApplication<App>;
  let eventModel: Model<any>;
  let userModel: Model<any>;

  let adminToken: string;
  let userToken: string;

  const createdEventIds: string[] = [];
  const createdUserIds: string[] = [];

  beforeAll(async () => {
    process.env.MONGODBURI =
      'mongodb://localhost:27017/ticketing_test';
    process.env.JWT_SECRET = 'e2e-test-secret-key';
    process.env.JWT_EXPIRES_IN = '1d';
    process.env.CORS_ORIGINS = 'http://localhost:5000';

    const moduleFixture: TestingModule =
      await Test.createTestingModule({
        imports: [AppModule],
      }).compile();

    app = moduleFixture.createNestApplication();

    app.enableCors({
      origin: process.env.CORS_ORIGINS.split(',')
        .map((origin) => origin.trim())
        .filter((origin) => origin.length > 0),
    });

    app.useGlobalPipes(
      new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true,
      }),
    );

    app.useGlobalInterceptors(new LoggingInterceptor());
    app.useGlobalFilters(new HttpExceptionFilter());

    await app.init();

    eventModel = app.get(getModelToken(Event.name));
    userModel = app.get(getModelToken(User.name));
  });

  beforeEach(async () => {
    adminToken = await createAdmin();
    userToken = await createUser();
  });

  afterEach(async () => {
    if (createdEventIds.length > 0) {
      await eventModel.deleteMany({
        _id: {
          $in: createdEventIds.map((id) => new Types.ObjectId(id)),
        },
      });

      createdEventIds.length = 0;
    }

    if (createdUserIds.length > 0) {
      await userModel.deleteMany({
        _id: {
          $in: createdUserIds.map((id) => new Types.ObjectId(id)),
        },
      });

      createdUserIds.length = 0;
    }
  });

  afterAll(async () => {
    await app.close();
  });

  async function createAdmin(): Promise<string> {
    const email = `admin-${new Types.ObjectId().toString()}@example.com`;
    const password = 'Password123!';
    const hashedPassword = await bcrypt.hash(password, 10);

    const admin = await userModel.create({
      email,
      password: hashedPassword,
      role: UserRole.ADMIN,
    });

    createdUserIds.push(admin._id.toString());

    const response = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email, password })
      .expect(201);

    return response.body.access_token as string;
  }

  async function createUser(): Promise<string> {
    const email = `user-${new Types.ObjectId().toString()}@example.com`;
    const password = 'Password123!';

    const response = await request(app.getHttpServer())
      .post('/auth/register')
      .send({ email, password })
      .expect(201);

    createdUserIds.push(response.body.id.toString());

    const loginResponse = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email, password })
      .expect(201);

    return loginResponse.body.access_token as string;
  }

  const validEvent = {
    title: 'E2E Test Event',
    description: 'Event for events E2E tests',
    date: '2027-06-15T18:00:00.000Z',
    category: 'Concert',
    ticketCategories: [
      {
        name: 'Standard',
        price: 100,
        capacity: 50,
      },
    ],
  };

  describe('POST /events', () => {
    it('should create an event with valid data as ADMIN', async () => {
      const response = await request(app.getHttpServer())
        .post('/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(validEvent)
        .expect(201);

      expect(response.body.title).toBe(validEvent.title);
      expect(response.body.ticketCategories[0].remaining).toBe(50);

      createdEventIds.push(response.body._id);
    });

    it('should reject event creation by a regular USER', async () => {
      await request(app.getHttpServer())
        .post('/events')
        .set('Authorization', `Bearer ${userToken}`)
        .send(validEvent)
        .expect(403);
    });

    it('should reject event creation without authentication', async () => {
      await request(app.getHttpServer())
        .post('/events')
        .send(validEvent)
        .expect(401);
    });

    it('should reject invalid event data', async () => {
      await request(app.getHttpServer())
        .post('/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({})
        .expect(400);
    });
  });

  describe('GET /events/:id', () => {
    it('should reject a malformed ObjectId', async () => {
      await request(app.getHttpServer())
        .get('/events/invalid-id')
        .expect(400);
    });

    it('should return 404 when the event does not exist', async () => {
      await request(app.getHttpServer())
        .get('/events/507f1f77bcf86cd799439011')
        .expect(404);
    });
  });
});