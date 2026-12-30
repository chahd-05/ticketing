import { Body, Controller, Post} from "@nestjs/common";
import { UsersService } from "./users.service";
import { RegisterDto } from "./dto/register.dto";

@Controller('auth')
export class UserController {
    constructor (
        private readonly usersService: UsersService
    ) {}

    @Post('register')
    register(@Body() registerDto: RegisterDto) {
        return this.usersService.register(registerDto);
    }
}