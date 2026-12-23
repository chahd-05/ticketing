import { IsEnum, IsMongoId, IsOptional } from 'class-validator';
import { ReservationStatus } from '../schemas/reservation.schema';

export class FindReservationsDto {
    @IsOptional()
    @IsEnum(ReservationStatus)
    status?: ReservationStatus;

    @IsOptional()
    @IsMongoId()
    eventId?: string;

    @IsOptional()
    @IsMongoId()
    categoryId?: string;
}