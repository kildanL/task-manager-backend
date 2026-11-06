import { ValidateIf } from 'class-validator';

export function ValidateIfDefined(): PropertyDecorator {
    return ValidateIf((_object: unknown, value: unknown) => value !== undefined);
}
