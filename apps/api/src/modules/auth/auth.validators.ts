// Re-export shared Zod schemas + add API-only extensions
export {
  RequestOtpSchema,
  VerifyOtpSchema,
  RegisterEmailSchema,
  LoginEmailSchema,
  SetupUsernameSchema,
} from '@toriapp/shared';

import { z } from 'zod';

export const ChangePhoneSchema = z.object({
  newPhone: z
    .string()
    .regex(/^\+234[789][01]\d{8}$/, 'Invalid Nigerian phone number'),
  otp: z.string().length(6).regex(/^\d{6}$/),
});

export const ForgotPasswordSchema = z.object({
  email: z.string().email(),
});

export const ResetPasswordSchema = z.object({
  token: z.string().min(1),
  newPassword: z
    .string()
    .min(8)
    .regex(/[A-Z]/, 'Must contain uppercase')
    .regex(/[0-9]/, 'Must contain number'),
});

export const RefreshTokenSchema = z.object({
  refreshToken: z.string().min(1),
});
