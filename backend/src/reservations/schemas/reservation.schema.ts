import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import {
    HydratedDocument,
    Schema as MongooseSchema,
    Types,
} from 'mongoose';

export type ReservationDocument = HydratedDocument<Reservation>;

export enum ReservationStatus {
    CONFIRMED = 'CONFIRMED',
    CANCELLED = 'CANCELLED',
}

@Schema({ timestamps: true })
export class Reservation {

    @Prop({
        type: MongooseSchema.Types.ObjectId,
        ref: 'User',
        required: true,
    })
    user: Types.ObjectId;

    @Prop({
        type: MongooseSchema.Types.ObjectId,
        ref: 'Event',
        required: true,
    })
    event: Types.ObjectId;

    @Prop({ type: MongooseSchema.Types.ObjectId, required: true })
    categoryId: Types.ObjectId;

    @Prop({
        required: true,
        min: 1,
        validate: {
            validator: Number.isInteger,
            message: 'Quantity must be a positive integer',
        },
    })
    quantity: number;

    @Prop({
        required: true,
        enum: ReservationStatus,
        default: ReservationStatus.CONFIRMED,
    })
    status: ReservationStatus;
}

export const ReservationSchema =
    SchemaFactory.createForClass(Reservation);