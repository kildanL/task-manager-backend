export function formatDateOnly(date: Date | null | undefined): string | null {
    return date?.toISOString().slice(0, 10) ?? null;
}
