import { loginSchema, registerSchema } from '@cloudvault/shared';

export type FieldErrors<T extends string> = Partial<Record<T, string>>;

interface IssueLike {
  path: Array<string | number>;
  message: string;
}

function mapIssues<T extends string>(issues: IssueLike[]): FieldErrors<T> {
  const errors: FieldErrors<T> = {};
  for (const issue of issues) {
    const field = issue.path[0] as T | undefined;
    if (field && !errors[field]) {
      errors[field] = issue.message;
    }
  }
  return errors;
}

export function validateLoginForm(values: {
  email: string;
  password: string;
}): FieldErrors<'email' | 'password'> | null {
  const result = loginSchema.safeParse(values);
  if (result.success) return null;
  return mapIssues<'email' | 'password'>(result.error.issues);
}

export function validateRegisterForm(values: {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
}): FieldErrors<'name' | 'email' | 'password' | 'confirmPassword'> | null {
  const result = registerSchema.safeParse({
    name: values.name,
    email: values.email,
    password: values.password,
  });

  const errors: FieldErrors<'name' | 'email' | 'password' | 'confirmPassword'> = result.success
    ? {}
    : mapIssues<'name' | 'email' | 'password' | 'confirmPassword'>(result.error.issues);

  if (values.password !== values.confirmPassword) {
    errors.confirmPassword = 'Passwords do not match';
  }

  return Object.keys(errors).length > 0 ? errors : null;
}
