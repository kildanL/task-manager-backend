import type { Prisma } from '@prisma-generated/client';
import { TaskStatus } from '@prisma-generated/enums';
import { getTodayDate } from '@utils/get-today-date';
import { TaskView } from '@tasks';

/**
 * Формирует условия Prisma для выбранного системного раздела задач.
 *
 * Разделы:
 * - ALL — все задачи вне корзины, включая выполненные.
 * - INBOX — задачи вне корзины без категории, включая выполненные.
 * - TODAY — невыполненные задачи вне корзины с дедлайном сегодня или раньше.
 * - UPCOMING — невыполненные задачи вне корзины с дедлайном после сегодня.
 * - SOMEDAY — невыполненные задачи вне корзины без дедлайна.
 * - TRASH — только задачи в корзине, независимо от статуса.
 *
 * Сегодняшняя дата определяется в часовом поясе Europe/Moscow.
 * Невыполненными считаются задачи со статусом, отличным от DONE.
 *
 * Проверку владельца функция не выполняет: вызывающий код должен
 * добавить userId и объединить результат с остальными фильтрами через AND.
 *
 * @param view — Системный раздел.
 * @param now — Момент времени для определения сегодняшней даты.
 * По умолчанию используется текущее время.
 * @returns Условия отбора задач для выбранного раздела.
 */
export function getTaskViewFilter(view: TaskView, now: Date = new Date()): Prisma.TaskWhereInput {
    switch (view) {
        case TaskView.ALL:
            return {
                deletedAt: null,
            };

        case TaskView.INBOX:
            return {
                deletedAt: null,
                categoryId: null,
            };

        case TaskView.TODAY:
            return {
                deletedAt: null,
                status: { not: TaskStatus.DONE },
                dueDate: { lte: getTodayDate(now) },
            };

        case TaskView.UPCOMING:
            return {
                deletedAt: null,
                status: { not: TaskStatus.DONE },
                dueDate: { gt: getTodayDate(now) },
            };

        case TaskView.SOMEDAY:
            return {
                deletedAt: null,
                status: { not: TaskStatus.DONE },
                dueDate: null,
            };

        case TaskView.TRASH:
            return {
                deletedAt: { not: null },
            };
    }
}
