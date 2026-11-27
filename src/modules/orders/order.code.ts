import { randomBytes } from 'node:crypto';

const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const LENGTH = 6;

export function generateOrderCode(random: (size: number) => Uint8Array = randomBytes): string {
  const bytes = random(LENGTH);
  let code = 'CH';
  for (let index = 0; index < LENGTH; index += 1) code += ALPHABET[(bytes[index] ?? 0) % ALPHABET.length];
  return code;
}
