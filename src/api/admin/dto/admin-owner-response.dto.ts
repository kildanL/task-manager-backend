import { PickType } from '@nestjs/swagger';
import { AdminUserResponseDto } from './admin-users-response.dto';

export class AdminOwnerResponseDto extends PickType(AdminUserResponseDto, [
    'name',
    'email',
] as const) {}
