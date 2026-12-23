import {
    IsInt,
    IsMongoId,
    Min
} from "class-validator";

export class createReservationDto {
    @IsMongoId()
    eventId: string;

    @IsMongoId()
    categoryId: string

    @IsInt()
    @Min(1)
    quantity: number;
}