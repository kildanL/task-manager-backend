import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import { setupSwagger } from './common/config/swagger.config';
import { ConfigService } from '@nestjs/config';
import { getFrontendOrigins } from './common/config/frontend-origins';

async function bootstrap() {
    const app = await NestFactory.create(AppModule);
    const config = app.get(ConfigService);

    app.setGlobalPrefix('api');

    app.enableCors({
        origin: getFrontendOrigins(config),
        credentials: true,
    });

    app.use(cookieParser());

    app.useGlobalPipes(
        new ValidationPipe({
            whitelist: true,
            transform: true,
        }),
    );

    setupSwagger(app);

    await app.listen(process.env.PORT ?? 3001);
}
void bootstrap();
