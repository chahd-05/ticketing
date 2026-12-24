import { NotFoundException } from '@nestjs/common';
import { EventsService } from './events.service';

describe('EventsService', () => {
    let service: EventsService;

    const mockSave = jest.fn();
    const mockFind = jest.fn();
    const mockCountDocuments = jest.fn();
    const mockFindById = jest.fn();

    class MockEventModel {
        constructor(public data: any) { }

        save = mockSave;

        static find = mockFind;
        static countDocuments = mockCountDocuments;
        static findById = mockFindById;
    }

    beforeEach(() => {
        jest.clearAllMocks();

        service = new EventsService(
            MockEventModel as unknown as any,
        );
    });

    describe('create', () => {
        it('should create an event and initialize remaining tickets', async () => {
            const dto = {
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

            const savedEvent = {
                ...dto,
                ticketCategories: [
                    {
                        ...dto.ticketCategories[0],
                        remaining: 50,
                    },
                ],
            };

            mockSave.mockResolvedValue(savedEvent);

            const result = await service.create(dto);

            expect(result).toEqual(savedEvent);
            expect(mockSave).toHaveBeenCalled();
        });
    });

    describe('findAll', () => {
        it('should return filtered events with pagination metadata', async () => {
            const events = [{ title: 'Test Event' }];

            const execFind = jest.fn().mockResolvedValue(events);
            const limit = jest.fn().mockReturnValue({ exec: execFind });
            const skip = jest.fn().mockReturnValue({ limit });
            const sort = jest.fn().mockReturnValue({ skip });

            mockFind.mockReturnValue({ sort });

            const execCount = jest.fn().mockResolvedValue(1);
            mockCountDocuments.mockReturnValue({ exec: execCount });

            const result = await service.findAll({
                category: 'Music',
                page: 1,
                limit: 10,
            });

            expect(mockFind).toHaveBeenCalledWith({
                category: 'Music',
            });

            expect(result).toEqual({
                data: events,
                meta: {
                    total: 1,
                    page: 1,
                    limit: 10,
                    totalPages: 1,
                },
            });
        });


        it('should apply search, date range filters and pagination', async () => {
            const events = [{ title: 'Jazz Event' }];

            const execFind = jest.fn().mockResolvedValue(events);
            const limit = jest.fn().mockReturnValue({ exec: execFind });
            const skip = jest.fn().mockReturnValue({ limit });
            const sort = jest.fn().mockReturnValue({ skip });

            mockFind.mockReturnValue({ sort });

            const execCount = jest.fn().mockResolvedValue(11);
            mockCountDocuments.mockReturnValue({ exec: execCount });

            const result = await service.findAll({
                search: ' jazz.* ',
                startDate: '2027-01-01T00:00:00.000Z',
                endDate: '2027-01-31T23:59:59.000Z',
                page: 2,
                limit: 5,
            });

            const expectedFilter = {
                $or: [
                    { title: { $regex: 'jazz\\.\\*', $options: 'i' } },
                    { description: { $regex: 'jazz\\.\\*', $options: 'i' } },
                ],
                date: {
                    $gte: new Date('2027-01-01T00:00:00.000Z'),
                    $lte: new Date('2027-01-31T23:59:59.000Z'),
                },
            };

            expect(mockFind).toHaveBeenCalledWith(expectedFilter);
            expect(mockCountDocuments).toHaveBeenCalledWith(expectedFilter);
            expect(sort).toHaveBeenCalledWith({ date: 1 });
            expect(skip).toHaveBeenCalledWith(5);
            expect(limit).toHaveBeenCalledWith(5);

            expect(result).toEqual({
                data: events,
                meta: {
                    total: 11,
                    page: 2,
                    limit: 5,
                    totalPages: 3,
                },
            });
        });
    });

    describe('findOne', () => {
        it('should throw NotFoundException when event does not exist', async () => {
            const exec = jest.fn().mockResolvedValue(null);

            mockFindById.mockReturnValue({ exec });

            await expect(
                service.findOne('000000000000000000000000'),
            ).rejects.toThrow(NotFoundException);
        });
    });
});