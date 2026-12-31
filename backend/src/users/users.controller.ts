import { Body, Controller, Post } from "@nestjs/common";
import { UsersService } from "./users.service";
import { RegisterDto } from "./dto/register.dto";
import { LoginDto } from "./dto/login.dto";

@Controller('auth')
export class UserController {
    constructor(
        private readonly usersService: UsersService
    ) { }

    @Post('register')
    register(@Body() registerDto: RegisterDto) {
        return this.usersService.register(registerDto);
    }

    @Post('login')
    login(@Body() loginDto: LoginDto) {
        return this.usersService.login(loginDto);
    }
}