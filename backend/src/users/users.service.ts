import { Injectable, ConflictException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import * as bcrypt from 'bcrypt';
import { User, UserDocument } from './schemas/user.schema';
import { RegisterDto } from './dto/register.dto';

@Injectable()
export class UsersService {
    constructor(
        @InjectModel(User.name)
        private userModel: Model<UserDocument>,
    ) {}

    async register(registerDto: RegisterDto) {
        const existingUser = await this.userModel.findOne({
            email: registerDto.email,
        });

        if (existingUser) {
            throw new ConflictException('Email already registered');
        }

        const hashedPassword = await bcrypt.hash(registerDto.password, 10);

        const user = await this.userModel.create({
            email: registerDto.email,
            password: hashedPassword,
        });

        return {
            id: user._id,
            email: user.email,
            role: user.role,
        };
    }
}