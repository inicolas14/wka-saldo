import { z } from 'zod';

export const NAME_REQUIRED = 'Enter a name.';
/** The message for a Bill refused because its name is taken. */
export const NAME_TAKEN = 'An active Bill already has this name.';

export const billNameSchema = z.string().trim().min(1, NAME_REQUIRED);
