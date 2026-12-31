import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import request from 'supertest';
import { App } from 'supertest/types';
import { Model, Types } from 'mongoose';
import * as bcrypt from 'bcrypt';

import { AppModule } from '../src/app.module';
import { Event } from '../src/events/schemas/event.schema';
import { Reservation } from '../src/reservations/schemas/reservation.schema';
import { User } from '../src/users/schemas/user.schema';
import { UserRole } from '../src/users/enums/user-role.enum';
import { LoggingInterceptor } from '../src/common/pipes/interceptors/logging.interceptor';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';

describe('Reservations (e2e)', () => {
    let app: INestApplication<App>;

    let eventModel: Model<any>;
    let reservationModel: Model<any>;
    let userModel: Model<any>;

    let userToken: string;
    let adminToken: string;

    let userId: string;

    const createdUserIds: string[] = [];
    const createdEventIds: string[] = [];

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

        const corsOrigins = process.env.CORS_ORIGINS
            .split(',')
            .map((origin) => origin.trim())
            .filter((origin) => origin.length > 0);

        app.enableCors({ origin: corsOrigins });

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
        reservationModel = app.get(getModelToken(Reservation.name));
        userModel = app.get(getModelToken(User.name));
    });

    beforeEach(async () => {
        const user = await createUser();
        userId = user.id;
        userToken = user.token;

        const admin = await createAdmin();
        adminToken = admin.token;
    });

    afterEach(async () => {
        if (createdUserIds.length > 0) {
            await reservationModel.deleteMany({
                user: { $in: createdUserIds.map((id) => new Types.ObjectId(id)) },
            });

            await userModel.deleteMany({
                _id: { $in: createdUserIds },
            });

            createdUserIds.length = 0;
        }

        if (createdEventIds.length > 0) {
            await eventModel.deleteMany({
                _id: { $in: createdEventIds },
            });

            createdEventIds.length = 0;
        }
    });

    afterAll(async () => {
        await app.close();
    });

    async function createUser() {
        const email = `user-${new Types.ObjectId().toString()}@example.com`;
        const password = 'Password123!';

        const registerResponse = await request(app.getHttpServer())
            .post('/auth/register')
            .send({ email, password })
            .expect(201);

        const id = registerResponse.body.id.toString();
        createdUserIds.push(id);

        const loginResponse = await request(app.getHttpServer())
            .post('/auth/login')
            .send({ email, password })
            .expect(201);

        return {
            id,
            token: loginResponse.body.access_token as string,
        };
    }

    async function createAdmin() {
        const email = `admin-${new Types.ObjectId().toString()}@example.com`;
        const password = 'Password123!';

        const hashedPassword = await bcrypt.hash(password, 10);

        const admin = await userModel.create({
            email,
            password: hashedPassword,
            role: UserRole.ADMIN,
        });

        const id = admin._id.toString();
        createdUserIds.push(id);

        const loginResponse = await request(app.getHttpServer())
            .post('/auth/login')
            .send({ email, password })
            .expect(201);

        return {
            id,
            token: loginResponse.body.access_token as string,
        };
    }

    async function createTestEvent(capacity = 10) {
        const response = await request(app.getHttpServer())
            .post('/events')
            .set('Authorization', `Bearer ${adminToken}`)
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

        createdEventIds.push(response.body._id);

        return {
            eventId: response.body._id as string,
            categoryId: response.body.ticketCategories[0]._id as string,
        };
    }

    async function createTestReservation(
        eventId: string,
        categoryId: string,
        quantity = 2,
        token = userToken,
    ) {
        return request(app.getHttpServer())
            .post('/reservations')
            .set('Authorization', `Bearer ${token}`)
            .send({ eventId, categoryId, quantity })
            .expect(201);
    }

    describe('Authentication and authorization', () => {
        it('should reject reservation creation without a JWT', async () => {
            const { eventId, categoryId } = await createTestEvent();

            await request(app.getHttpServer())
                .post('/reservations')
                .send({ eventId, categoryId, quantity: 1 })
                .expect(401);
        });

        it('should reject reservation listing without a JWT', async () => {
            await request(app.getHttpServer())
                .get('/reservations')
                .expect(401);
        });

        it('should reject cancellation without a JWT', async () => {
            const { eventId, categoryId } = await createTestEvent();
            const reservation = await createTestReservation(eventId, categoryId);

            await request(app.getHttpServer())
                .patch(`/reservations/${reservation.body._id}/cancel`)
                .expect(401);
        });

        it('should reject an invalid JWT', async () => {
            await request(app.getHttpServer())
                .get('/reservations')
                .set('Authorization', 'Bearer invalid-token')
                .expect(401);
        });

        it('should reject event creation by a regular USER', async () => {
            await request(app.getHttpServer())
                .post('/events')
                .set('Authorization', `Bearer ${userToken}`)
                .send({
                    title: 'Forbidden Event',
                    description: 'USER cannot create events',
                    date: '2027-06-15T18:00:00.000Z',
                    category: 'Concert',
                    ticketCategories: [
                        { name: 'Standard', price: 100, capacity: 10 },
                    ],
                })
                .expect(403);
        });
    });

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
            expect(response.body.user).toBe(userId);

            const updatedEvent = await request(app.getHttpServer())
                .get(`/events/${eventId}`)
                .expect(200);

            expect(updatedEvent.body.ticketCategories[0].remaining).toBe(8);
        });

        it('should return 409 when ticket stock is insufficient', async () => {
            const { eventId, categoryId } = await createTestEvent(2);

            await request(app.getHttpServer())
                .post('/reservations')
                .set('Authorization', `Bearer ${userToken}`)
                .send({ eventId, categoryId, quantity: 3 })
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
                .set('Authorization', `Bearer ${userToken}`)
                .send({
                    eventId,
                    categoryId: new Types.ObjectId().toString().toString(),
                    quantity: 1,
                })
                .expect(404);
        });

        it('should return 404 when event does not exist', async () => {
            await request(app.getHttpServer())
                .post('/reservations')
                .set('Authorization', `Bearer ${userToken}`)
                .send({
                    eventId: new Types.ObjectId().toString().toString(),
                    categoryId: new Types.ObjectId().toString().toString(),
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
                .set('Authorization', `Bearer ${userToken}`)
                .expect(200);

            expect(response.body).toHaveLength(1);
            expect(response.body[0].event._id).toBe(eventId);
            expect(response.body[0].event.title).toBe('E2E Test Event');
            expect(response.body[0].quantity).toBe(2);
        });

        it('should only return reservations belonging to the authenticated user', async () => {
            const { eventId, categoryId } = await createTestEvent();

            await createTestReservation(eventId, categoryId);

            const anotherUser = await createUser();

            const response = await request(app.getHttpServer())
                .get('/reservations')
                .set('Authorization', `Bearer ${anotherUser.token}`)
                .expect(200);

            expect(response.body).toHaveLength(0);
        });

        it('should filter reservations by status', async () => {
            const { eventId, categoryId } = await createTestEvent();

            await createTestReservation(eventId, categoryId);

            const response = await request(app.getHttpServer())
                .get('/reservations')
                .set('Authorization', `Bearer ${userToken}`)
                .query({ status: 'CONFIRMED' })
                .expect(200);

            expect(response.body).toHaveLength(1);
            expect(response.body[0].status).toBe('CONFIRMED');
        });

        it('should filter reservations by eventId and categoryId', async () => {
            const firstEvent = await createTestEvent();
            const secondEvent = await createTestEvent();

            await createTestReservation(firstEvent.eventId, firstEvent.categoryId);
            await createTestReservation(secondEvent.eventId, secondEvent.categoryId);

            const response = await request(app.getHttpServer())
                .get('/reservations')
                .set('Authorization', `Bearer ${userToken}`)
                .query({
                    eventId: firstEvent.eventId,
                    categoryId: firstEvent.categoryId,
                })
                .expect(200);

            expect(response.body).toHaveLength(1);
            expect(response.body[0].event._id).toBe(firstEvent.eventId);
            expect(response.body[0].categoryId).toBe(firstEvent.categoryId);
        });
    });

    describe('PATCH /reservations/:id/cancel', () => {
        it('should cancel a reservation and restore ticket stock', async () => {
            const { eventId, categoryId } = await createTestEvent(10);

            const reservation = await createTestReservation(
                eventId,
                categoryId,
                2,
            );

            const reservationId = reservation.body._id;

            const eventBeforeCancellation = await request(app.getHttpServer())
                .get(`/events/${eventId}`)
                .expect(200);

            expect(eventBeforeCancellation.body.ticketCategories[0].remaining).toBe(8);

            const response = await request(app.getHttpServer())
                .patch(`/reservations/${reservationId}/cancel`)
                .set('Authorization', `Bearer ${userToken}`)
                .expect(200);

            expect(response.body.status).toBe('CANCELLED');
            expect(response.body.event._id).toBe(eventId);

            const updatedEvent = await request(app.getHttpServer())
                .get(`/events/${eventId}`)
                .expect(200);

            expect(updatedEvent.body.ticketCategories[0].remaining).toBe(10);
        });

        it('should return 404 when another user tries to cancel the reservation', async () => {
            const { eventId, categoryId } = await createTestEvent();

            const reservation = await createTestReservation(eventId, categoryId);
            const anotherUser = await createUser();

            await request(app.getHttpServer())
                .patch(`/reservations/${reservation.body._id}/cancel`)
                .set('Authorization', `Bearer ${anotherUser.token}`)
                .expect(404);
        });

        it('should return 409 when cancelling an already cancelled reservation without restoring stock twice', async () => {
            const { eventId, categoryId } = await createTestEvent(10);

            const reservation = await createTestReservation(eventId, categoryId, 2);
            const reservationId = reservation.body._id;

            await request(app.getHttpServer())
                .patch(`/reservations/${reservationId}/cancel`)
                .set('Authorization', `Bearer ${userToken}`)
                .expect(200);

            await request(app.getHttpServer())
                .patch(`/reservations/${reservationId}/cancel`)
                .set('Authorization', `Bearer ${userToken}`)
                .expect(409);

            const updatedEvent = await request(app.getHttpServer())
                .get(`/events/${eventId}`)
                .expect(200);

            expect(updatedEvent.body.ticketCategories[0].remaining).toBe(10);
        });

        it('should show cancelled reservations in the listing', async () => {
            const { eventId, categoryId } = await createTestEvent();

            const reservation = await createTestReservation(eventId, categoryId);

            await request(app.getHttpServer())
                .patch(`/reservations/${reservation.body._id}/cancel`)
                .set('Authorization', `Bearer ${userToken}`)
                .expect(200);

            const response = await request(app.getHttpServer())
                .get('/reservations')
                .set('Authorization', `Bearer ${userToken}`)
                .query({ status: 'CANCELLED' })
                .expect(200);

            expect(response.body).toHaveLength(1);
            expect(response.body[0].status).toBe('CANCELLED');
        });

        it('should return 404 when reservation does not exist', async () => {
            await request(app.getHttpServer())
                .patch(`/reservations/${new Types.ObjectId().toString().toString()}/cancel`)
                .set('Authorization', `Bearer ${userToken}`)
                .expect(404);
        });
    });

    describe('Global exception filter', () => {
        it('should return the standardized error response', async () => {
            const response = await request(app.getHttpServer())
                .get('/events/invalid-object-id')
                .expect(400);

            expect(response.body).toEqual(
                expect.objectContaining({
                    statusCode: 400,
                    path: '/events/invalid-object-id',
                    message: 'Invalid MongoDB ObjectId',
                }),
            );

            expect(response.body.timestamp).toEqual(expect.any(String));
            expect(Number.isNaN(Date.parse(response.body.timestamp))).toBe(false);
        });
    });

    describe('CORS', () => {
        it('should allow the configured origin', async () => {
            const response = await request(app.getHttpServer())
                .get('/events')
                .set('Origin', 'http://localhost:5000')
                .expect(200);

            expect(response.headers['access-control-allow-origin'])
                .toBe('http://localhost:5000');
        });

        it('should not allow an unconfigured origin', async () => {
            const response = await request(app.getHttpServer())
                .get('/events')
                .set('Origin', 'https://evil.example')
                .expect(200);

            expect(response.headers['access-control-allow-origin'])
                .toBeUndefined();
        });
    });
});