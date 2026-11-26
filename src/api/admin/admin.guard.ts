import { type CanActivate, type ExecutionContext, Injectable } from '@nestjs/common';
import { UserRole } from '@prisma-generated/enums';
import { PrismaService } from '@prisma';
import type { AuthenticatedRequest } from '../auth/types/auth.type';

@Injectable()
export class AdminGuard implements CanActivate {
    constructor(private readonly prisma: PrismaService) {}

    async canActivate(context: ExecutionContext): Promise<boolean> {
        const { user } = context.switchToHttp().getRequest<AuthenticatedRequest>();
        if (!user?.userId) {
            return false;
        }

        const account = await this.prisma.user.findUnique({
            where: { id: user.userId },
            select: { role: true },
        });

        return account?.role === UserRole.ADMIN;
    }
}
