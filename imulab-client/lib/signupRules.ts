export type SignupForm = { inviteCode: string; name: string; email: string; password: string };
export type SignupErrors = Partial<Record<keyof SignupForm, string>>;

export const PASSWORD_MIN = 8;

/** Checks the form before it is sent. The server must check it all again. */
export function signupErrors(form: SignupForm): SignupErrors {
  const errors: SignupErrors = {};
  if (!form.inviteCode.trim()) errors.inviteCode = "Enter the code from your invitation.";
  if (!form.name.trim()) errors.name = "Enter your name.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) errors.email = "Enter a full email address.";
  if (form.password.length < PASSWORD_MIN) errors.password = `Use at least ${PASSWORD_MIN} characters.`;
  return errors;
}
