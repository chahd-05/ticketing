import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { UsersService } from './users.service';
import { UserRole } from './enums/user-role.enum';

describe('UsersService', () => {
    let service: UsersService;

    const mockUserModel = {
        findOne: jest.fn(),
        create: jest.fn(),
        findById: jest.fn(),
    };

    const mockJwtService = {
        sign: jest.fn(),
    };

    const userId = '6b36358a687a4fc4ee929b71';

    beforeEach(() => {
        jest.clearAllMocks();

        service = new UsersService(
            mockUserModel as any,
            mockJwtService as unknown as JwtService,
        );
    });

    describe('register', () => {
        it('should register a user with a hashed password', async () => {
            mockUserModel.findOne.mockResolvedValue(null);

            const savedUser = {
                _id: userId,
                email: 'test@example.com',
                password: 'hashed-password',
                role: UserRole.USER,
            };

            mockUserModel.create.mockResolvedValue(savedUser);

            const result = await service.register({
                email: 'test@example.com',
                password: 'password123',
            });

            expect(mockUserModel.create).toHaveBeenCalledWith({
                email: 'test@example.com',
                password: expect.not.stringMatching(/^password123$/),
            });

            const storedPassword =
                mockUserModel.create.mock.calls[0][0].password;

            expect(storedPassword).not.toBe('password123');
            expect(await bcrypt.compare('password123', storedPassword)).toBe(true);
            expect(result).toEqual({
                id: userId,
                email: 'test@example.com',
                role: UserRole.USER,
            });
            expect(result).not.toHaveProperty('password');
        });

        it('should throw ConflictException when email already exists', async () => {
            mockUserModel.findOne.mockResolvedValue({
                email: 'test@example.com',
            });

            await expect(
                service.register({
                    email: 'test@example.com',
                    password: 'password123',
                }),
            ).rejects.toThrow(ConflictException);

            expect(mockUserModel.create).not.toHaveBeenCalled();
        });
    });

    describe('login', () => {
        const user = {
            _id: { toString: () => userId },
            email: 'test@example.com',
            password: '',
            role: UserRole.USER,
        };

        it('should return a JWT and user data for valid credentials', async () => {
            user.password = await bcrypt.hash('password123', 10);

            const mockSelect = jest.fn().mockResolvedValue(user);
            mockUserModel.findOne.mockReturnValue({
                select: mockSelect,
            });

            mockJwtService.sign.mockReturnValue('signed-jwt-token');

            const result = await service.login({
                email: ' TEST@EXAMPLE.COM ',
                password: 'password123',
            });

            expect(mockUserModel.findOne).toHaveBeenCalledWith({
                email: 'test@example.com',
            });
            expect(mockSelect).toHaveBeenCalledWith('+password');
            expect(mockJwtService.sign).toHaveBeenCalledWith({
                sub: userId,
                role: UserRole.USER,
            });
            expect(result).toEqual({
                access_token: 'signed-jwt-token',
                user: {
                    id: user._id,
                    email: user.email,
                    role: user.role,
                },
            });
            expect(result.user).not.toHaveProperty('password');
        });

        it('should throw UnauthorizedException when email does not exist', async () => {
            mockUserModel.findOne.mockReturnValue({
                select: jest.fn().mockResolvedValue(null),
            });

            await expect(
                service.login({
                    email: 'unknown@example.com',
                    password: 'password123',
                }),
            ).rejects.toThrow(UnauthorizedException);

            expect(mockJwtService.sign).not.toHaveBeenCalled();
        });

        it('should throw UnauthorizedException when password is incorrect', async () => {
            user.password = await bcrypt.hash('correct-password', 10);

            mockUserModel.findOne.mockReturnValue({
                select: jest.fn().mockResolvedValue(user),
            });

            await expect(
                service.login({
                    email: 'test@example.com',
                    password: 'wrong-password',
                }),
            ).rejects.toThrow(UnauthorizedException);

            expect(mockJwtService.sign).not.toHaveBeenCalled();
        });
    });

    describe('findById', () => {
        it('should return only public user fields', async () => {
            const mockSelect = jest.fn().mockResolvedValue({
                _id: userId,
                email: 'test@example.com',
                role: UserRole.USER,
            });

            mockUserModel.findById.mockReturnValue({
                select: mockSelect,
            });

            const result = await service.findById(userId);

            expect(mockUserModel.findById).toHaveBeenCalledWith(userId);
            expect(mockSelect).toHaveBeenCalledWith('_id email role');
            expect(result).not.toHaveProperty('password');
        });
    });
});