import { OmitType } from '@nestjs/swagger';
import { UpdateTaskDto } from '@tasks/dto/update-task.dto';

export class UpdateAdminTaskDto extends OmitType(UpdateTaskDto, ['categoryId'] as const) {}
