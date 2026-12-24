import {
    Injectable,
    NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';

import { Event, EventDocument } from './schemas/event.schema';
import { CreateEventDto } from './dto/create-event.dto';
import { UpdateEventDto } from './dto/update-event.dto';
import { QueryEventsDto } from './dto/query-events.dto';

@Injectable()
export class EventsService {
    constructor(
        @InjectModel(Event.name)
        private readonly eventModel: Model<EventDocument>,
    ) { }

    async create(createEventDto: CreateEventDto) {
        const ticketCategories = createEventDto.ticketCategories.map(
            (category) => ({
                name: category.name,
                price: category.price,
                capacity: category.capacity,
                remaining: category.capacity,
            }),
        );

        const event = new this.eventModel({
            title: createEventDto.title,
            description: createEventDto.description,
            date: createEventDto.date,
            category: createEventDto.category,
            ticketCategories,
        });

        return event.save();
    }

    async findAll(query: QueryEventsDto) {
        const {
            category,
            search,
            startDate,
            endDate,
            page = 1,
            limit = 10,
        } = query;

        const filter: Record<string, any> = {};

        if (category) {
            filter.category = category;
        }

        if (search) {
            const escapedSearch = search.trim().replace(
                /[.*+?^${}()|[\]\\]/g,
                '\\$&',
            );

            filter.$or = [
                { title: { $regex: escapedSearch, $options: 'i' } },
                { description: { $regex: escapedSearch, $options: 'i' } },
            ];
        }

        if (startDate || endDate) {
            filter.date = {};

            if (startDate) {
                filter.date.$gte = new Date(startDate);
            }

            if (endDate) {
                filter.date.$lte = new Date(endDate);
            }
        }

        const skip = (page - 1) * limit;

        const [events, total] = await Promise.all([
            this.eventModel
                .find(filter)
                .sort({ date: 1 })
                .skip(skip)
                .limit(limit)
                .exec(),

            this.eventModel.countDocuments(filter).exec(),
        ]);

        return {
            data: events,
            meta: {
                total,
                page,
                limit,
                totalPages: Math.ceil(total / limit),
            },
        };
    }

    async findOne(id: string) {
        const event = await this.eventModel.findById(id).exec();

        if (!event) {
            throw new NotFoundException('Event not found');
        }

        return event;
    }

    async update(id: string, updateEventDto: UpdateEventDto) {
        const event = await this.eventModel.findById(id).exec();

        if (!event) {
            throw new NotFoundException('Event not found');
        }

        if (updateEventDto.ticketCategories) {
            event.ticketCategories = updateEventDto.ticketCategories.map(
                (category) => ({
                    name: category.name,
                    price: category.price,
                    capacity: category.capacity,
                    remaining: category.capacity,
                })
            ) as any;
        }

        const {
            ticketCategories: updatedCategories,
            ...otherFields
        } = updateEventDto;

        if (updatedCategories) {
            event.ticketCategories = updatedCategories.map((category) => ({
                name: category.name,
                price: category.price,
                capacity: category.capacity,
                remaining: category.capacity,
            })) as any;
        }

        Object.assign(event, otherFields);

        return event.save();
    }

    async remove(id: string) {
        const event = await this.eventModel.findByIdAndDelete(id).exec();

        if (!event) {
            throw new NotFoundException('Event not found');
        }

        return {
            message: 'Event deleted successfully',
        };
    }
}