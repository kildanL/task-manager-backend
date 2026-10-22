import { ConfigService } from '@nestjs/config';
import { JwtModuleOptions } from '@nestjs/jwt';

export function getJwtConfig(config: ConfigService): JwtModuleOptions {
    return {
        secret: config.getOrThrow<string>('JWT_ACCESS_SECRET'),
        // TODO: поменять срок жизни токена на 1 день
        signOptions: { expiresIn: '1Day' },
    };
}
