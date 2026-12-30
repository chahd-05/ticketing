import { MongooseModule } from "@nestjs/mongoose";
import {User, UserSchema} from './schemas/user.schema';
import { Module } from "@nestjs/common";
import { UsersService } from "./users.service";
import { UserController } from "./users.controller";

@Module({
    imports: [
        MongooseModule.forFeature([
            {name: User.name, schema: UserSchema},
        ]),
    ],
    controllers: [UserController],
    providers: [UsersService],
    exports: [MongooseModule],
})
export class UsersModule {}