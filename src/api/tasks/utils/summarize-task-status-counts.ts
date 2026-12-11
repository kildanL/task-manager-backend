import { TaskStatus } from '@prisma-generated/enums';
import type { TaskStatsResponseDto } from '../dto/task-stats-response.dto';

type StatusCount = { status: TaskStatus; _count: { _all: number } };

export function summarizeTaskStatusCounts(groups: StatusCount[]): TaskStatsResponseDto {
    const counts = new Map(groups.map(({ status, _count }) => [status, _count._all]));
    const todo = counts.get(TaskStatus.TODO) ?? 0;
    const inProgress = counts.get(TaskStatus.IN_PROGRESS) ?? 0;
    const done = counts.get(TaskStatus.DONE) ?? 0;

    return { total: todo + inProgress + done, todo, inProgress, done };
}
