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

    async function createTestReservation(
        eventId: string,
        categoryId: string,
        quantity = 2,
    ) {
        return request(app.getHttpServer())
            .post('/reservations')
            .send({
                eventId,
                categoryId,
                quantity,
            })
            .expect(201);
    }

    describe('POST /reservations', () => {
        it('should create a reservation and decrement ticket stock', async () => {
            const { eventId, categoryId } = await createTestEvent(10);

            const response = await createTestReservation(
                eventId,
                categoryId,
                2,
            );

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

    describe('GET /reservations', () => {
        it('should return reservations with populated event details', async () => {
            const { eventId, categoryId } = await createTestEvent();

            await createTestReservation(eventId, categoryId);

            const response = await request(app.getHttpServer())
                .get('/reservations')
                .expect(200);

            expect(response.body).toHaveLength(1);
            expect(response.body[0].event).toBeDefined();
            expect(response.body[0].event._id).toBe(eventId);
            expect(response.body[0].event.title).toBe('E2E Test Event');
            expect(response.body[0].quantity).toBe(2);
        });

        it('should filter reservations by status', async () => {
            const { eventId, categoryId } = await createTestEvent();

            await createTestReservation(eventId, categoryId);

            const response = await request(app.getHttpServer())
                .get('/reservations')
                .query({ status: 'CONFIRMED' })
                .expect(200);

            expect(response.body).toHaveLength(1);
            expect(response.body[0].status).toBe('CONFIRMED');
        });

        it('should filter reservations by eventId and categoryId', async () => {
            const firstEvent = await createTestEvent();
            const secondEvent = await createTestEvent();

            await createTestReservation(
                firstEvent.eventId,
                firstEvent.categoryId,
            );

            await createTestReservation(
                secondEvent.eventId,
                secondEvent.categoryId,
            );

            const response = await request(app.getHttpServer())
                .get('/reservations')
                .query({
                    eventId: firstEvent.eventId,
                    categoryId: firstEvent.categoryId,
                })
                .expect(200);

            expect(response.body).toHaveLength(1);
            expect(response.body[0].event._id).toBe(firstEvent.eventId);
            expect(response.body[0].categoryId).toBe(
                firstEvent.categoryId,
            );
        });
    });

    describe('PATCH /reservations/:id/cancel', () => {
        it('should cancel a reservation and restore ticket stock', async () => {
            const { eventId, categoryId } = await createTestEvent(10);

            const reservationResponse = await createTestReservation(
                eventId,
                categoryId,
                2,
            );

            const reservationId = reservationResponse.body._id;

            const eventBeforeCancellation = await request(app.getHttpServer())
                .get(`/events/${eventId}`)
                .expect(200);

            expect(
                eventBeforeCancellation.body.ticketCategories[0].remaining,
            ).toBe(8);

            const response = await request(app.getHttpServer())
                .patch(`/reservations/${reservationId}/cancel`)
                .expect(200);

            expect(response.body.status).toBe('CANCELLED');
            expect(response.body.event._id).toBe(eventId);

            const updatedEvent = await request(app.getHttpServer())
                .get(`/events/${eventId}`)
                .expect(200);

            expect(updatedEvent.body.ticketCategories[0].remaining).toBe(10);
        });

        it('should return 409 when cancelling an already cancelled reservation without restoring stock twice', async () => {
            const { eventId, categoryId } = await createTestEvent(10);

            const reservationResponse = await createTestReservation(
                eventId,
                categoryId,
                2,
            );

            const reservationId = reservationResponse.body._id;

            await request(app.getHttpServer())
                .patch(`/reservations/${reservationId}/cancel`)
                .expect(200);

            await request(app.getHttpServer())
                .patch(`/reservations/${reservationId}/cancel`)
                .expect(409);

            const updatedEvent = await request(app.getHttpServer())
                .get(`/events/${eventId}`)
                .expect(200);

            expect(updatedEvent.body.ticketCategories[0].remaining).toBe(10);
        });

        it('should show cancelled reservations in the listing', async () => {
            const { eventId, categoryId } = await createTestEvent();

            const reservationResponse = await createTestReservation(
                eventId,
                categoryId,
            );

            await request(app.getHttpServer())
                .patch(
                    `/reservations/${reservationResponse.body._id}/cancel`,
                )
                .expect(200);

            const response = await request(app.getHttpServer())
                .get('/reservations')
                .query({ status: 'CANCELLED' })
                .expect(200);

            expect(response.body).toHaveLength(1);
            expect(response.body[0].status).toBe('CANCELLED');
        });

        it('should return 404 when reservation does not exist', async () => {
            await request(app.getHttpServer())
                .patch(
                    `/reservations/${new Types.ObjectId().toString()}/cancel`,
                )
                .expect(404);
        });
    });
});