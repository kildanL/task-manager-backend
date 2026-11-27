import type { ConfigService } from '@nestjs/config';

export function getFrontendOrigins(config: ConfigService): string[] {
    const frontendOrigin = config.getOrThrow<string>('FRONTEND_ORIGIN');
    const adminOrigin = config.get<string>('ADMIN_FRONTEND_ORIGIN');
    return adminOrigin ? [frontendOrigin, adminOrigin] : [frontendOrigin];
}
