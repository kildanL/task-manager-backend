import { Trim, ValidateIfDefined } from '@decorators';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsInt, IsString, Length, Max, Min } from 'class-validator';

const CATEGORY_COLORS = ['#8B5CF6', '#3B82F6', '#22C55E', '#F59E0B', '#EF4444'];

export class CreateCategoryDto {
    @ApiProperty({
        example: 'Работа',
        minLength: 1,
        maxLength: 250,
    })
    @Trim()
    @IsString()
    @Length(1, 250)
    name: string;

    @ApiPropertyOptional({
        enum: CATEGORY_COLORS,
        default: '#8B5CF6',
    })
    @ValidateIfDefined()
    @IsString()
    @IsIn(CATEGORY_COLORS)
    color?: string;

    @ApiPropertyOptional({
        default: 0,
        minimum: 0,
        maximum: 99999,
    })
    @ValidateIfDefined()
    @IsInt()
    @Min(0)
    @Max(99999)
    order?: number;
}
