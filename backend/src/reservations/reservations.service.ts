import {
    ConflictException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';

import { Event, EventDocument } from '../events/schemas/event.schema';
import {
    Reservation,
    ReservationDocument,
    ReservationStatus,
} from './schemas/reservation.schema';
import { createReservationDto } from './dto/create-reservation.dto';
import { FindReservationsDto } from './dto/find-reservations.dto';

@Injectable()
export class ReservationsService {
    constructor(
        @InjectModel(Event.name)
        private readonly eventModel: Model<EventDocument>,

        @InjectModel(Reservation.name)
        private readonly reservationModel: Model<ReservationDocument>,
    ) {}

    async create(dto: createReservationDto, userId: string) {
        const event = await this.eventModel.findById(dto.eventId);

        if (!event) {
            throw new NotFoundException('Event not found');
        }

        const categoryExists = event.ticketCategories.some(
            (category) => category._id.toString() === dto.categoryId,
        );

        if (!categoryExists) {
            throw new NotFoundException('Ticket category not found');
        }

        const updatedEvent = await this.eventModel.findOneAndUpdate(
            {
                _id: new Types.ObjectId(dto.eventId),
                ticketCategories: {
                    $elemMatch: {
                        _id: new Types.ObjectId(dto.categoryId),
                        remaining: { $gte: dto.quantity },
                    },
                },
            },
            {
                $inc: {
                    'ticketCategories.$.remaining': -dto.quantity,
                },
            },
            { new: true },
        );

        if (!updatedEvent) {
            throw new ConflictException('Insufficient ticket stock');
        }

        try {
            return await this.reservationModel.create({
                user: new Types.ObjectId(userId),
                event: new Types.ObjectId(dto.eventId),
                categoryId: new Types.ObjectId(dto.categoryId),
                quantity: dto.quantity,
                status: ReservationStatus.CONFIRMED,
            });
        } catch (error) {
            await this.eventModel.updateOne(
                {
                    _id: new Types.ObjectId(dto.eventId),
                    'ticketCategories._id': new Types.ObjectId(dto.categoryId),
                },
                {
                    $inc: {
                        'ticketCategories.$.remaining': dto.quantity,
                    },
                },
            );

            throw error;
        }
    }

    async findAll(filters: FindReservationsDto, userId: string) {
        const query: Record<string, unknown> = {
            user: new Types.ObjectId(userId),
        };

        if (filters.status) {
            query.status = filters.status;
        }

        if (filters.eventId) {
            query.event = new Types.ObjectId(filters.eventId);
        }

        if (filters.categoryId) {
            query.categoryId = new Types.ObjectId(filters.categoryId);
        }

        return this.reservationModel
            .find(query)
            .populate('event')
            .sort({ createdAt: -1 });
    }

    async cancel(id: string, userId: string) {
        const ownerId = new Types.ObjectId(userId);

        const reservation = await this.reservationModel.findOneAndUpdate(
            {
                _id: new Types.ObjectId(id),
                user: ownerId,
                status: ReservationStatus.CONFIRMED,
            },
            {
                $set: {
                    status: ReservationStatus.CANCELLED,
                },
            },
            { returnDocument: 'after' },
        );

        if (!reservation) {
            const existingReservation =
                await this.reservationModel.findOne({
                    _id: new Types.ObjectId(id),
                    user: ownerId,
                }
                    
                );

            if (!existingReservation) {
                throw new NotFoundException('Reservation not found');
            }

            throw new ConflictException('Reservation is already cancelled');
        }

        try {
            const stockResult = await this.eventModel.updateOne(
                {
                    _id: reservation.event,
                    'ticketCategories._id': reservation.categoryId,
                },
                {
                    $inc: {
                        'ticketCategories.$.remaining': reservation.quantity,
                    },
                },
            );

            if (stockResult.matchedCount !== 1) {
                throw new NotFoundException(
                    'Event or ticket category not found',
                );
            }
        } catch (error) {
            // Restore the reservation status if stock restoration fails.
            await this.reservationModel.updateOne(
                {
                    _id: reservation._id,
                    status: ReservationStatus.CANCELLED,
                },
                {
                    $set: {
                        status: ReservationStatus.CONFIRMED,
                    },
                },
            );

            throw error;
        }

        return this.reservationModel
            .findById(reservation._id)
            .populate('event');
    }
}