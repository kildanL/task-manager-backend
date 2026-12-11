import { ApiProperty } from '@nestjs/swagger';

export class AdminDeletedRecordDto {
    @ApiProperty({ format: 'uuid' })
    id: string;
}
