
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

@Injectable()
export class ReservationsService {
    constructor(
        @InjectModel(Event.name)
        private readonly eventModel: Model<EventDocument>,

        @InjectModel(Reservation.name)
        private readonly reservationModel: Model<ReservationDocument>,
    ) {}

    async create(dto: createReservationDto) {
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
}
