
import { ConflictException, NotFoundException } from '@nestjs/common';
import { ReservationsService } from './reservations.service';

describe('ReservationsService', () => {
    let service: ReservationsService;

    const userId = '6b36358a687a4fc4ee929b71';

    const mockUpdateOne = jest.fn();
    const mockFindById = jest.fn();
    const mockFindOneAndUpdate = jest.fn();

    const mockFindReservations = jest.fn();
    const mockPopulate = jest.fn();
    const mockSort = jest.fn();

    const mockReservationFindById = jest.fn();
    const mockReservationFindOneAndUpdate = jest.fn();
    const mockReservationFindOne = jest.fn();
    const mockReservationUpdateOne = jest.fn();

    const mockEventModel = {
        findById: mockFindById,
        findOneAndUpdate: mockFindOneAndUpdate,
        updateOne: mockUpdateOne,
    };

    const mockReservationModel = {
        create: jest.fn(),
        find: mockFindReservations,
        findById: mockReservationFindById,
        findOne: mockReservationFindOne,
        findOneAndUpdate: mockReservationFindOneAndUpdate,
        updateOne: mockReservationUpdateOne,
    };

    beforeEach(() => {
        jest.clearAllMocks();

        service = new ReservationsService(
            mockEventModel as any,
            mockReservationModel as any,
        );
    });

    describe('create', () => {
        it('should throw NotFoundException when event does not exist', async () => {
            mockFindById.mockResolvedValue(null);

            await expect(
                service.create(
                    {
                        eventId: '6b2beee6ef4fce98e0e96695',
                        categoryId: '6b2beee6ef4fce98e0e96696',
                        quantity: 2,
                    },
                    userId,
                ),
            ).rejects.toThrow(NotFoundException);

            expect(mockReservationModel.create).not.toHaveBeenCalled();
        });

        it('should throw NotFoundException when ticket category does not exist', async () => {
            mockFindById.mockResolvedValue({
                ticketCategories: [
                    {
                        _id: '6b2beee6ef4fce98e0e96696',
                        remaining: 10,
                    },
                ],
            });

            await expect(
                service.create(
                    {
                        eventId: '6b2beee6ef4fce98e0e96695',
                        categoryId: '6b2beee6ef4fce98e0e96697',
                        quantity: 2,
                    },
                    userId,
                ),
            ).rejects.toThrow('Ticket category not found');

            expect(mockReservationModel.create).not.toHaveBeenCalled();
        });

        it('should throw ConflictException when ticket stock is insufficient', async () => {
            mockFindById.mockResolvedValue({
                ticketCategories: [
                    {
                        _id: '6b2beee6ef4fce98e0e96696',
                        remaining: 1,
                    },
                ],
            });

            mockFindOneAndUpdate.mockResolvedValue(null);

            await expect(
                service.create(
                    {
                        eventId: '6b2beee6ef4fce98e0e96695',
                        categoryId: '6b2beee6ef4fce98e0e96696',
                        quantity: 2,
                    },
                    userId,
                ),
            ).rejects.toThrow(ConflictException);

            expect(mockReservationModel.create).not.toHaveBeenCalled();
        });

        it('should create a reservation and decrement ticket stock', async () => {
            const dto = {
                eventId: '6b2beee6ef4fce98e0e96695',
                categoryId: '6b2beee6ef4fce98e0e96696',
                quantity: 2,
            };

            mockFindById.mockResolvedValue({
                ticketCategories: [
                    {
                        _id: dto.categoryId,
                        remaining: 10,
                    },
                ],
            });

            mockFindOneAndUpdate.mockResolvedValue({
                ticketCategories: [
                    {
                        _id: dto.categoryId,
                        remaining: 8,
                    },
                ],
            });

            const savedReservation = {
                user: userId,
                event: dto.eventId,
                categoryId: dto.categoryId,
                quantity: 2,
                status: 'CONFIRMED',
            };

            mockReservationModel.create.mockResolvedValue(savedReservation);

            const result = await service.create(dto, userId);

            expect(mockFindOneAndUpdate).toHaveBeenCalled();
            expect(mockReservationModel.create).toHaveBeenCalledWith(
                expect.objectContaining({
                    user: expect.any(Object),
                    quantity: 2,
                    status: 'CONFIRMED',
                }),
            );
            expect(result).toEqual(savedReservation);
        });

        it('should restore ticket stock when reservation creation fails', async () => {
            const dto = {
                eventId: '6b2beee6ef4fce98e0e96695',
                categoryId: '6b2beee6ef4fce98e0e96696',
                quantity: 2,
            };

            mockFindById.mockResolvedValue({
                ticketCategories: [
                    { _id: dto.categoryId, remaining: 10 },
                ],
            });

            mockFindOneAndUpdate.mockResolvedValue({
                ticketCategories: [
                    { _id: dto.categoryId, remaining: 8 },
                ],
            });

            mockReservationModel.create.mockRejectedValue(
                new Error('Reservation creation failed'),
            );

            await expect(
                service.create(dto, userId),
            ).rejects.toThrow('Reservation creation failed');

            expect(mockUpdateOne).toHaveBeenCalledWith(
                expect.any(Object),
                {
                    $inc: {
                        'ticketCategories.$.remaining': 2,
                    },
                },
            );
        });
    });

    describe('findAll', () => {
        it('should return reservations with populated events sorted by creation date', async () => {
            const reservations = [{ _id: 'reservation-1' }];

            mockFindReservations.mockReturnValue({
                populate: mockPopulate,
            });
            mockPopulate.mockReturnValue({
                sort: mockSort,
            });
            mockSort.mockResolvedValue(reservations);

            const result = await service.findAll({}, userId);

            const query = mockFindReservations.mock.calls[0][0];

            expect(query.user.toString()).toBe(userId);
            expect(mockPopulate).toHaveBeenCalledWith('event');
            expect(mockSort).toHaveBeenCalledWith({ createdAt: -1 });
            expect(result).toEqual(reservations);
        });

        it('should filter reservations by status, eventId and categoryId', async () => {
            mockFindReservations.mockReturnValue({
                populate: mockPopulate,
            });
            mockPopulate.mockReturnValue({
                sort: mockSort,
            });
            mockSort.mockResolvedValue([]);

            await service.findAll(
                {
                    status: 'CONFIRMED' as any,
                    eventId: '6b2beee6ef4fce98e0e96695',
                    categoryId: '6b2beee6ef4fce98e0e96696',
                },
                userId,
            );

            const query = mockFindReservations.mock.calls[0][0];

            expect(query.user.toString()).toBe(userId);
            expect(query.status).toBe('CONFIRMED');
            expect(query.event.toString()).toBe(
                '6b2beee6ef4fce98e0e96695',
            );
            expect(query.categoryId.toString()).toBe(
                '6b2beee6ef4fce98e0e96696',
            );
        });
    });

    describe('cancel', () => {
        const reservation = {
            _id: '6b2bef83ef4fce98e0e96699',
            event: '6b2beee6ef4fce98e0e96695',
            categoryId: '6b2beee6ef4fce98e0e96696',
            quantity: 2,
            status: 'CANCELLED',
        };

        it('should throw NotFoundException when reservation does not exist', async () => {
            mockReservationFindOneAndUpdate.mockResolvedValue(null);
            mockReservationFindOne.mockResolvedValue(null);

            await expect(
                service.cancel(reservation._id, userId),
            ).rejects.toThrow(NotFoundException);

            expect(mockUpdateOne).not.toHaveBeenCalled();
        });

        it('should throw ConflictException when reservation is already cancelled', async () => {
            mockReservationFindOneAndUpdate.mockResolvedValue(null);
            mockReservationFindOne.mockResolvedValue(reservation);

            await expect(
                service.cancel(reservation._id, userId),
            ).rejects.toThrow(ConflictException);

            expect(mockUpdateOne).not.toHaveBeenCalled();
        });

        it('should restore stock when reservation is cancelled successfully', async () => {
            const populatedReservation = {
                ...reservation,
                event: {
                    _id: reservation.event,
                    name: 'Test Event',
                },
            };

            mockReservationFindOneAndUpdate.mockResolvedValue(reservation);
            mockUpdateOne.mockResolvedValue({ matchedCount: 1 });

            mockReservationFindById.mockReturnValue({
                populate: jest.fn().mockResolvedValue(populatedReservation),
            });

            const result = await service.cancel(reservation._id, userId);

            expect(mockReservationFindOneAndUpdate).toHaveBeenCalledWith(
                expect.objectContaining({
                    _id: expect.anything(),
                    user: expect.any(Object),
                    status: 'CONFIRMED',
                }),
                {
                    $set: { status: 'CANCELLED' },
                },
                { returnDocument: 'after' },
            );

            expect(mockUpdateOne).toHaveBeenCalledWith(
                expect.any(Object),
                {
                    $inc: {
                        'ticketCategories.$.remaining': 2,
                    },
                },
            );

            expect(result).toEqual(populatedReservation);
        });

        it('should restore reservation status if stock restoration fails', async () => {
            mockReservationFindOneAndUpdate.mockResolvedValue(reservation);
            mockUpdateOne.mockResolvedValue({ matchedCount: 0 });

            await expect(
                service.cancel(reservation._id, userId),
            ).rejects.toThrow(NotFoundException);

            expect(mockReservationUpdateOne).toHaveBeenCalledWith(
                expect.any(Object),
                {
                    $set: { status: 'CONFIRMED' },
                },
            );
        });
    });
});
