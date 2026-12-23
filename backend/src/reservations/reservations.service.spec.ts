import { ConflictException, NotFoundException } from '@nestjs/common';
import { ReservationsService } from './reservations.service';

describe('ReservationsService', () => {
    let service: ReservationsService;

    const mockUpdateOne = jest.fn();
    const mockFindById = jest.fn();
    const mockFindOneAndUpdate = jest.fn();

    const mockEventModel = {
        findById: mockFindById,
        findOneAndUpdate: mockFindOneAndUpdate,
        updateOne: mockUpdateOne,
    };

    const mockReservationModel = {
        create: jest.fn(),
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
                service.create({
                    eventId: '6b2beee6ef4fce98e0e96695',
                    categoryId: '6b2beee6ef4fce98e0e96696',
                    quantity: 2,
                }),
            ).rejects.toThrow(NotFoundException);

            expect(mockReservationModel.create).not.toHaveBeenCalled();
        });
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
            service.create({
                eventId: '6b2beee6ef4fce98e0e96695',
                categoryId: '6b2beee6ef4fce98e0e96697',
                quantity: 2,
            }),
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
            service.create({
                eventId: '6b2beee6ef4fce98e0e96695',
                categoryId: '6b2beee6ef4fce98e0e96696',
                quantity: 2,
            }),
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
            event: dto.eventId,
            categoryId: dto.categoryId,
            quantity: 2,
            status: 'CONFIRMED',
        };

        mockReservationModel.create.mockResolvedValue(savedReservation);

        const result = await service.create(dto);

        expect(mockFindOneAndUpdate).toHaveBeenCalled();
        expect(mockReservationModel.create).toHaveBeenCalledWith(
            expect.objectContaining({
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

        await expect(service.create(dto)).rejects.toThrow(
            'Reservation creation failed',
        );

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