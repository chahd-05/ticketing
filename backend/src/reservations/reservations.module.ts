import { Module } from "@nestjs/common";
import { MongooseModule } from "@nestjs/mongoose";
import {
    Reservation,
    ReservationSchema
} from "./schemas/reservation.schema";
import { Event, EventSchema } from "../events/schemas/event.schema";
import { ReservationsService } from "./reservations.service";
import { ReservationController } from "./reservations.controller";

@Module({
    imports: [
        MongooseModule.forFeature([
            { name: Reservation.name, schema: ReservationSchema },
            { name: Event.name, schema: EventSchema}
        ]),
    ],
    controllers: [ReservationController],
    providers: [ReservationsService],
})
export class ReservationsModule {}