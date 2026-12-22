import {
  INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import request from 'supertest';

import { EventsController } from '../src/events/events.controller';
import { EventsService } from '../src/events/events.service';
import { Event } from '../src/events/schemas/event.schema';

const mockSave = jest.fn();

class MockEventModel {
  static findById = jest.fn();

  constructor(public data: any) {}

  save() {
    return mockSave(this.data);
  }
}

describe('Events API (e2e)', () => {
  let app: INestApplication;

  beforeEach(async () => {
    jest.clearAllMocks();

    const moduleFixture: TestingModule =
      await Test.createTestingModule({
        controllers: [EventsController],
        providers: [
          EventsService,
          {
            provide: getModelToken(Event.name),
            useValue: MockEventModel,
          },
        ],
      }).compile();

    app = moduleFixture.createNestApplication();

    app.useGlobalPipes(
      new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true,
      }),
    );

    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  describe('POST /events', () => {
    it('should create an event with valid data', async () => {
      const event = {
        title: 'Test Event',
        description: 'Test description',
        date: '2027-01-15T18:00:00.000Z',
        category: 'Music',
        ticketCategories: [
          {
            name: 'Standard',
            price: 100,
            capacity: 50,
          },
        ],
      };

      mockSave.mockResolvedValue({
        ...event,
        _id: '507f1f77bcf86cd799439011',
      });

      const response = await request(app.getHttpServer())
        .post('/events')
        .send(event)
        .expect(201);

      expect(response.body.title).toBe('Test Event');
      expect(mockSave).toHaveBeenCalled();
    });

    it('should reject invalid event data', async () => {
      await request(app.getHttpServer())
        .post('/events')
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
      const exec = jest.fn().mockResolvedValue(null);

      MockEventModel.findById.mockReturnValue({ exec });

      await request(app.getHttpServer())
        .get('/events/507f1f77bcf86cd799439011')
        .expect(404);
    });
  });
});