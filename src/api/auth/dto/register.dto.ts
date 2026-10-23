import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';

export class RegisterDto {
    @ApiProperty({
        description: 'Имя пользователя',
        example: 'Иван',
    })
    @IsString()
    @MinLength(2)
    @MaxLength(255)
    name: string;

    @ApiProperty({
        description: 'Электронная почта пользователя',
        example: 'user@example.com',
        minLength: 2,
        maxLength: 255,
    })
    @IsEmail()
    @MinLength(2)
    @MaxLength(255)
    email: string;

    @ApiProperty({
        description: 'Пароль пользователя',
        example: 'Password123!',
        minLength: 8,
        maxLength: 128,
        writeOnly: true,
    })
    @IsString()
    @MinLength(8)
    @MaxLength(128)
    password: string;
}
