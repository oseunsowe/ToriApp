import { z } from 'zod';

// Nigerian phone: +234 followed by 10 digits (070/080/090/071/081 prefixes)
export const phoneSchema = z
  .string()
  .regex(/^\+234[789][01]\d{8}$/, 'Invalid Nigerian phone number');

export const otpSchema = z
  .string()
  .length(6, 'OTP must be exactly 6 digits')
  .regex(/^\d{6}$/, 'OTP must contain only digits');

export const usernameSchema = z
  .string()
  .regex(
    /^[a-zA-Z][a-zA-Z0-9_]{2,29}$/,
    'Username must start with a letter, be 3-30 chars, and contain only letters, numbers, underscores'
  );

export const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .regex(/[A-Z]/, 'Must contain at least one uppercase letter')
  .regex(/[0-9]/, 'Must contain at least one number');

export const RequestOtpSchema = z.object({
  phone: phoneSchema,
});

export const VerifyOtpSchema = z.object({
  phone: phoneSchema,
  otp: otpSchema,
});

export const RegisterEmailSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: passwordSchema,
  displayName: z.string().min(2).max(50),
});

export const LoginEmailSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export const SetupUsernameSchema = z.object({
  username: usernameSchema,
  displayName: z.string().min(2).max(50),
  language: z.enum(['en', 'pcm', 'ha', 'yo', 'ig']).default('en'),
});

export type RequestOtpInput = z.infer<typeof RequestOtpSchema>;
export type VerifyOtpInput = z.infer<typeof VerifyOtpSchema>;
export type RegisterEmailInput = z.infer<typeof RegisterEmailSchema>;
export type LoginEmailInput = z.infer<typeof LoginEmailSchema>;
export type SetupUsernameInput = z.infer<typeof SetupUsernameSchema>;
