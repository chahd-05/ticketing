
import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import request from 'supertest';
import { App } from 'supertest/types';
import { Model, Types } from 'mongoose';

import { AppModule } from '../src/app.module';
import { Event } from '../src/events/schemas/event.schema';
import { Reservation } from '../src/reservations/schemas/reservation.schema';

describe('Reservations (e2e)', () => {
  let app: INestApplication<App>;
  let eventModel: Model<any>;
  let reservationModel: Model<any>;

  beforeAll(async () => {
    // Use a separate database for E2E tests.
    process.env.MONGODBURI =
      'mongodb://localhost:27017/ticketing_test';

    const moduleFixture: TestingModule =
      await Test.createTestingModule({
        imports: [AppModule],
      }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();

    eventModel = app.get(getModelToken(Event.name));
    reservationModel = app.get(getModelToken(Reservation.name));
  });

  afterEach(async () => {
    // Clean test data after every test.
    await reservationModel.deleteMany({});
    await eventModel.deleteMany({});
  });

  afterAll(async () => {
    await app.close();
  });

  async function createTestEvent(capacity = 10) {
    const response = await request(app.getHttpServer())
      .post('/events')
      .send({
        title: 'E2E Test Event',
        description: 'Event for reservation E2E tests',
        date: '2027-06-15T18:00:00.000Z',
        category: 'Concert',
        ticketCategories: [
          {
            name: 'Standard',
            price: 100,
            capacity,
          },
        ],
      })
      .expect(201);

    return {
      eventId: response.body._id,
      categoryId: response.body.ticketCategories[0]._id,
    };
  }

  describe('POST /reservations', () => {
    it('should create a reservation and decrement ticket stock', async () => {
      const { eventId, categoryId } = await createTestEvent(10);

      const response = await request(app.getHttpServer())
        .post('/reservations')
        .send({
          eventId,
          categoryId,
          quantity: 2,
        })
        .expect(201);

      expect(response.body.quantity).toBe(2);
      expect(response.body.status).toBe('CONFIRMED');

      const updatedEvent = await request(app.getHttpServer())
        .get(`/events/${eventId}`)
        .expect(200);

      expect(updatedEvent.body.ticketCategories[0].remaining).toBe(8);
    });

    it('should return 409 when ticket stock is insufficient', async () => {
      const { eventId, categoryId } = await createTestEvent(2);

      await request(app.getHttpServer())
        .post('/reservations')
        .send({
          eventId,
          categoryId,
          quantity: 3,
        })
        .expect(409);

      const updatedEvent = await request(app.getHttpServer())
        .get(`/events/${eventId}`)
        .expect(200);

      expect(updatedEvent.body.ticketCategories[0].remaining).toBe(2);
    });

    it('should return 404 when ticket category does not exist', async () => {
      const { eventId } = await createTestEvent();

      await request(app.getHttpServer())
        .post('/reservations')
        .send({
          eventId,
          categoryId: new Types.ObjectId().toString(),
          quantity: 1,
        })
        .expect(404);
    });

    it('should return 404 when event does not exist', async () => {
      await request(app.getHttpServer())
        .post('/reservations')
        .send({
          eventId: new Types.ObjectId().toString(),
          categoryId: new Types.ObjectId().toString(),
          quantity: 1,
        })
        .expect(404);
    });
  });
});
