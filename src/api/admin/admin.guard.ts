import { type CanActivate, type ExecutionContext, Injectable } from '@nestjs/common';
import { UserRole } from '@prisma-generated/enums';
import { PrismaService } from '@prisma';
import type { AuthenticatedRequest } from '../auth/types/auth.type';
import type { AdminUserResponseDto } from './dto/admin-users-response.dto';

export interface AdminRequest extends AuthenticatedRequest {
    admin: AdminUserResponseDto;
}

@Injectable()
export class AdminGuard implements CanActivate {
    constructor(private readonly prisma: PrismaService) {}

    async canActivate(context: ExecutionContext): Promise<boolean> {
        const request = context.switchToHttp().getRequest<AdminRequest>();
        if (!request.user?.userId) {
            return false;
        }

        const account = await this.prisma.user.findUnique({
            where: { id: request.user.userId },
            select: { id: true, name: true, email: true, role: true, createdAt: true },
        });

        if (account?.role !== UserRole.ADMIN) {
            return false;
        }

        request.admin = account;
        return true;
    }
}
