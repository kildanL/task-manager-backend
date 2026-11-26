/**
 * Возвращает текущую календарную дату в часовом поясе Europe/Moscow,
 * представленную объектом Date с временем 00:00:00.000 UTC.
 *
 * Используется для сравнения с дедлайнами, хранящимися как дата без времени
 * (@db.Date). Результат не является моментом наступления полуночи в Москве.
 *
 * @param now — Исходный момент времени. По умолчанию используется текущее время.
 * @returns Московская календарная дата, представленная как полночь UTC.
 * @throws {Error} Если не удалось определить год, месяц или день.
 *
 * @example
 * // В Москве уже 14 ноября, хотя в UTC ещё 13 ноября.
 * getTodayDate(new Date('2026-11-13T22:00:00.000Z'));
 * // Date: 2026-11-14T00:00:00.000Z
 */
export function getTodayDate(now: Date = new Date()): Date {
    const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: 'Europe/Moscow',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
    }).formatToParts(now);

    const year = parts.find((part) => part.type === 'year')?.value;
    const month = parts.find((part) => part.type === 'month')?.value;
    const day = parts.find((part) => part.type === 'day')?.value;

    if (!year || !month || !day) {
        throw new Error('Unable to determine today date');
    }

    return new Date(`${year}-${month}-${day}T00:00:00.000Z`);
}
