import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtStrategy } from './jwt.strategy';
import { UsersService } from '../users.service';
import { UserRole } from '../enums/user-role.enum';

describe('JwtStrategy', () => {
    let strategy: JwtStrategy;

    const mockUsersService = {
        findById: jest.fn(),
    };

    const mockConfigService = {
        getOrThrow: jest.fn().mockReturnValue('test-secret'),
    };

    beforeEach(() => {
        jest.clearAllMocks();

        strategy = new JwtStrategy(
            mockConfigService as unknown as ConfigService,
            mockUsersService as unknown as UsersService,
        );
    });

    it('should return user information for an existing user', async () => {
        mockUsersService.findById.mockResolvedValue({
            _id: { toString: () => 'user-id-123' },
            email: 'user@example.com',
            role: UserRole.USER,
        });

        const result = await strategy.validate({ sub: 'user-id-123' });

        expect(mockUsersService.findById).toHaveBeenCalledWith('user-id-123');
        expect(result).toEqual({
            id: 'user-id-123',
            email: 'user@example.com',
            role: UserRole.USER,
        });
    });

    it('should throw UnauthorizedException when user no longer exists', async () => {
        mockUsersService.findById.mockResolvedValue(null);

        await expect(
            strategy.validate({ sub: 'deleted-user-id' }),
        ).rejects.toThrow(UnauthorizedException);
    });
});