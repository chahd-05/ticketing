import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import { HydratedDocument, Types } from "mongoose";

export type EventDocument = HydratedDocument<Event>;

@Schema()
export class TicketCategory {
    _id: Types.ObjectId;
    
    @Prop({ required: true, trim: true })
    name: string;

    @Prop({ required: true, min: 0.01 })
    price: number;

    @Prop({ required: true, min: 0 })
    capacity: number;

    @Prop({ required: true, min: 0 })
    remaining: number;
}

export const TicketCategorySchema =
    SchemaFactory.createForClass(TicketCategory);

    TicketCategorySchema.path('remaining').validate(
    function (value: number) {
        return value <= this.capacity;
    },
    'Remaining stock cannot exceed total capacity',
);

@Schema({ timestamps: true })
export class Event {
    @Prop({ required: true, trim: true })
    title: string;

    @Prop({ trim: true })
    description: string;

    @Prop({ required: true })
    date: Date;

    @Prop({ required: true, trim: true })
    category: string;

    @Prop({ type: [TicketCategorySchema], default: [] })
    ticketCategories: TicketCategory[];
}

export const EventSchema = SchemaFactory.createForClass(Event);

