import { ApiProperty } from '@nestjs/swagger';

export class CategoryResponseDto {
    @ApiProperty({
        format: 'uuid',
        example: 'ea7f81cc-9562-4857-8c59-fdde822826e1',
    })
    id: string;

    @ApiProperty({ example: 'Работа' })
    name: string;

    @ApiProperty({ example: '#8B5CF6' })
    color: string;

    @ApiProperty({ type: 'integer', example: 0 })
    order: number;

    @ApiProperty({
        format: 'uuid',
        example: '184252e1-4a93-4bac-bff7-26d41186e714',
    })
    userId: string;

    @ApiProperty({
        type: String,
        format: 'date-time',
        example: '2026-11-08T10:00:00.000Z',
    })
    createdAt: string;

    @ApiProperty({
        type: String,
        format: 'date-time',
        example: '2026-11-08T10:00:00.000Z',
    })
    updatedAt: string;
}

export class CategoryListResponseDto extends CategoryResponseDto {
    @ApiProperty({
        type: 'integer',
        description: 'Количество невыполненных задач вне корзины',
        example: 2,
    })
    taskCount: number;
}
