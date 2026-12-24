import {
    Body,
    Controller,
    Get,
    Param,
    Patch,
    Post,
    Query,
} from '@nestjs/common';

import { ReservationsService } from './reservations.service';
import { createReservationDto } from './dto/create-reservation.dto';
import { FindReservationsDto } from './dto/find-reservations.dto';
import { ParseObjectIdPipe } from '../common/pipes/parse-object-id.pipe';
@Controller('reservations')
export class ReservationsController {
    constructor(
        private readonly reservationsService: ReservationsService,
    ) { }

    @Post()
    create(@Body() createReservationDto: createReservationDto) {
        return this.reservationsService.create(createReservationDto);
    }

    @Get()
    findAll(@Query() filters: FindReservationsDto) {
        return this.reservationsService.findAll(filters);
    }

    @Patch(':id/cancel')
    cancel(@Param('id', ParseObjectIdPipe) id: string) {
        return this.reservationsService.cancel(id);
    }
}