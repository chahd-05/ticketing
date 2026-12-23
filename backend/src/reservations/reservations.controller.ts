import {
    Body,
    Controller,
    Post
} from "@nestjs/common";

import { ReservationsService } from "./reservations.service";
import { createReservationDto } from "./dto/create-reservation.dto";

@Controller('reservations')
export class ReservationController {
    constructor(
        private readonly reservationsService: ReservationsService,
    ) { }

    @Post()
    create(@Body() createReservationDto: createReservationDto) {
        return this.reservationsService.create(createReservationDto);
    }
}