import { type INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

export function setupSwagger(app: INestApplication): void {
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
