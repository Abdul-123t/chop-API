import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { Vendor } from '@/generated/prisma/client';
import { PayloadTooLargeError, ValidationError } from '@/lib/errors';
import { createRateLimiter } from '@/lib/security/rateLimit';
import { requireStorage } from '@/lib/storage/storage';
import { parseWith } from '@/lib/validation';
import { detectImageType, extensionFor } from '@/modules/uploads/image';
import { vendorsService } from '@/modules/vendors/vendors.service';

export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

const uploadLimiter = createRateLimiter(10 * 60 * 1000, 40);

const kindSchema = z.enum(['logo', 'cover', 'item'], 'Choose what the photo is for.');

async function readFile(request: Request): Promise<{ kind: z.infer<typeof kindSchema>; bytes: Uint8Array }> {
  const declared = Number(request.headers.get('content-length') ?? '0');
  if (declared > MAX_UPLOAD_BYTES + 64 * 1024) throw new PayloadTooLargeError();

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    throw new ValidationError('Send the photo as a file upload.');
  }

  const kind = parseWith(kindSchema, form.get('kind'));
  const file = form.get('file');
  if (!(file instanceof Blob) || file.size === 0) throw new ValidationError('Choose a photo to upload.');
  if (file.size > MAX_UPLOAD_BYTES) throw new ValidationError('Photos must be 4 MB or smaller.');
  return { kind, bytes: new Uint8Array(await file.arrayBuffer()) };
}

export const uploadsService = {
  async upload(vendor: Vendor, request: Request) {
    uploadLimiter.enforce(vendor.id);
    const { kind, bytes } = await readFile(request);
    const type = detectImageType(bytes);
    if (!type) throw new ValidationError('Use a JPG, PNG or WebP photo.');

    const path = `vendors/${vendor.id}/${kind}/${randomUUID()}.${extensionFor(type)}`;
    const url = await requireStorage().upload(path, bytes, type);

    if (kind === 'item') return { url };
    const profile = await vendorsService.setImage(vendor, kind, url);
    return { url, ...profile };
  },
};
