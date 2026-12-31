import {
    Body,
    Controller,
    Get,
    Param,
    Patch,
    Post,
    Query,
    UseGuards,
    Req,
} from '@nestjs/common';

import { ReservationsService } from './reservations.service';
import { createReservationDto } from './dto/create-reservation.dto';
import { FindReservationsDto } from './dto/find-reservations.dto';
import { ParseObjectIdPipe } from '../common/pipes/parse-object-id.pipe';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Controller('reservations')
@UseGuards(JwtAuthGuard)
export class ReservationsController {
    constructor(
        private readonly reservationsService: ReservationsService,
    ) { }

    @Post()
    create(
        @Body() createReservationDto: createReservationDto,
        @Req() req: {user: {id: string}},
    ) {
        return this.reservationsService.create(
            createReservationDto, 
            req.user.id,
        );
    }

    @Get()
    findAll(@Query() filters: FindReservationsDto,
    @Req() req: {user: {id: string}}
) {
        return this.reservationsService.findAll(
            filters,
            req.user.id,
        );
    }

    @Patch(':id/cancel')
    cancel(
        @Param('id', ParseObjectIdPipe) id: string,
        @Req() req: {user: {id: string}},
) {
        return this.reservationsService.cancel(id, req.user.id);
    }
}