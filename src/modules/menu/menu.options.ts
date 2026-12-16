import { randomUUID } from 'node:crypto';
import { z } from 'zod';

const choiceSchema = z.object({
  id: z.string().trim().min(1).max(40).optional(),
  name: z.string().trim().min(1, 'Name each choice.').max(60),
  priceDelta: z.number().int('Use whole naira amounts.').min(0).max(100_000).default(0),
});

const optionSchema = z
  .object({
    id: z.string().trim().min(1).max(40).optional(),
    name: z.string().trim().min(1, 'Name each option, e.g. Protein.').max(60),
    required: z.boolean().default(false),
    maxSelections: z.number().int().min(1).max(10).default(1),
    choices: z.array(choiceSchema).min(1, 'Add at least one choice.').max(20),
  })
  .refine((option) => option.maxSelections <= option.choices.length, 'Customers cannot pick more than the number of choices you added.');

export const menuOptionsSchema = z.array(optionSchema).max(10, 'Up to 10 options per item.');

export interface MenuChoice {
  id: string;
  name: string;
  priceDelta: number;
}

export interface MenuOption {
  id: string;
  name: string;
  required: boolean;
  maxSelections: number;
  choices: MenuChoice[];
}

export interface SelectedOption {
  optionId: string;
  choiceIds: string[];
}

export interface ChosenOption {
  option: string;
  choices: string[];
  priceDelta: number;
}

export function withIds(options: z.infer<typeof menuOptionsSchema>): MenuOption[] {
  return options.map((option) => ({
    id: option.id ?? randomUUID().slice(0, 8),
    name: option.name,
    required: option.required,
    maxSelections: option.maxSelections,
    choices: option.choices.map((choice) => ({
      id: choice.id ?? randomUUID().slice(0, 8),
      name: choice.name,
      priceDelta: choice.priceDelta,
    })),
  }));
}

export function readOptions(value: unknown): MenuOption[] {
  const parsed = menuOptionsSchema.safeParse(value);
  return parsed.success ? withIds(parsed.data) : [];
}
