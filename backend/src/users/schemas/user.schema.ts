import { HydratedDocument } from "mongoose";
import { UserRole } from "../enums/user-role.enum";
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';


export type UserDocument = HydratedDocument<User>;

@Schema({timestamps: true })
export class User {
    @Prop({required: true, unique: true, lowerCase: true, trim: true})
    email:string;

    @Prop({required: true, select: false})
    password:string;

    @Prop({type: String, required: true, enum: UserRole, default: UserRole.USER})
    role: UserRole;
}

export const UserSchema = SchemaFactory.createForClass(User);     