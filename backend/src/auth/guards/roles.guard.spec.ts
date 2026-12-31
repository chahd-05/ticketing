import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from './roles.guard';
import { UserRole } from '../../users/enums/user-role.enum';
import { ROLES_KEY } from '../decorators/roles.decorator';

describe('RolesGuard', () => {
    let guard: RolesGuard;

    const mockReflector = {
        getAllAndOverride: jest.fn(),
    };

    const createContext = (role?: UserRole): ExecutionContext => {
        const request = {
            user: role ? { role } : undefined,
        };

        return {
            getHandler: jest.fn(),
            getClass: jest.fn(),
            switchToHttp: jest.fn().mockReturnValue({
                getRequest: jest.fn().mockReturnValue(request),
            }),
        } as unknown as ExecutionContext;
    };

    beforeEach(() => {
        jest.clearAllMocks();
        guard = new RolesGuard(mockReflector as unknown as Reflector);
    });

    it('should allow access when no roles are required', () => {
        mockReflector.getAllAndOverride.mockReturnValue([]);

        expect(guard.canActivate(createContext())).toBe(true);
        expect(mockReflector.getAllAndOverride).toHaveBeenCalledWith(
            ROLES_KEY,
            expect.any(Array),
        );
    });

    it('should allow an ADMIN user when ADMIN role is required', () => {
        mockReflector.getAllAndOverride.mockReturnValue([UserRole.ADMIN]);

        expect(guard.canActivate(createContext(UserRole.ADMIN))).toBe(true);
    });

    it('should deny a USER when ADMIN role is required', () => {
        mockReflector.getAllAndOverride.mockReturnValue([UserRole.ADMIN]);

        expect(guard.canActivate(createContext(UserRole.USER))).toBe(false);
    });

    it('should deny an ADMIN when USER role is required', () => {
        mockReflector.getAllAndOverride.mockReturnValue([UserRole.USER]);

        expect(guard.canActivate(createContext(UserRole.ADMIN))).toBe(false);
    });
});