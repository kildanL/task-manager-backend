import { ApiProperty } from '@nestjs/swagger';

export class AuthUserResponseDto {
    @ApiProperty({
        example: 'ea7f81cc-9562-4857-8c59-fdde822826e1',
    })
    id: string;

    @ApiProperty({
        example: 'Иван',
    })
    name: string;

    @ApiProperty({
        example: 'user@example.com',
    })
    email: string;
}

export class AuthResponseDto {
    @ApiProperty({
        type: () => AuthUserResponseDto,
    })
    user: AuthUserResponseDto;

    @ApiProperty({
        description: 'JWT access-токен',
        example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
    })
    accessToken: string;
}

export class AccessTokenResponseDto {
    @ApiProperty({
        description: 'Новый JWT access-токен',
        example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
    })
    accessToken: string;
}
