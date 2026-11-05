import { type INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import basicAuth from 'express-basic-auth';

export function setupSwagger(app: INestApplication): void {
    const config = app.get(ConfigService);

    const username = config.getOrThrow<string>('SWAGGER_USER');
    const password = config.getOrThrow<string>('SWAGGER_PASSWORD');

    app.use(
        ['/docs', '/docs-json', '/docs-yaml'],
        basicAuth({
            users: {
                [username]: password,
            },
            challenge: true,
        }),
    );

    const swaggerConfig = new DocumentBuilder()
        .setTitle('Task Manager API')
        .setDescription('API для управления задачами')
        .setVersion('1.0')
        .addBearerAuth(
            {
                type: 'http',
                scheme: 'bearer',
                bearerFormat: 'JWT',
                description: 'Access-токен',
            },
            'access-token',
        )
        .addCookieAuth('refreshToken')
        .build();

    const swaggerDocument = () => SwaggerModule.createDocument(app, swaggerConfig);

    SwaggerModule.setup('docs', app, swaggerDocument);
}
