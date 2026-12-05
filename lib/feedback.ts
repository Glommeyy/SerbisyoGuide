export type FeedbackTone = 'success' | 'error' | 'info' | 'loading'

const messages = {
  'signed-in': ['success', 'Signed in successfully.'],
  'signed-out': ['success', 'Signed out successfully.'],
  'sign-in-failed': ['error', 'Could not sign in. Check your email and password.'],
  'sign-out-failed': ['error', 'Could not sign out. Please try again.'],
  'account-created': ['success', 'Account created. You’re signed in.'],
  'account-confirmed': ['success', 'Email confirmed. You’re signed in.'],
  'confirm-email': ['info', 'Check your email to confirm your account.'],
  'registration-failed': ['error', 'Could not create your account. Please try again.'],
  'weak-password': ['error', 'Choose a stronger password and try again.'],
  'confirmation-failed': ['error', 'Confirmation failed. Open the email link in the browser where you requested it, or request a new link.'],
  'invalid-email': ['error', 'Enter a valid email address.'],
  'reset-requested': ['info', 'If an account uses that email, you’ll receive a reset link. Check your inbox and spam folder.'],
  'reset-link-invalid': ['error', 'Could not verify the reset link. Request a new one.'],
  'reset-link-required': ['error', 'Open your reset link or request a new one.'],
  'passwords-do-not-match': ['error', 'Enter the same new password in both fields.'],
  'password-rejected': ['error', 'Choose a stronger password that is different from your current password.'],
  'password-update-failed': ['error', 'Could not update your password. Try again or request a new reset link.'],
  'password-updated': ['success', 'Password updated. Sign in with your new password.'],
  'account-unavailable': ['error', 'Accounts are unavailable. Please try again later.'],
  'service-saved': ['success', 'Service saved.'],
  'service-deleted': ['success', 'Service deleted.'],
} as const satisfies Record<string, readonly [FeedbackTone, string]>

export type FeedbackCode = keyof typeof messages
export type FeedbackParams = {feedback?: string | string[]}

export function feedbackMessage(value: FeedbackParams['feedback']) {
  return typeof value === 'string' && Object.hasOwn(messages, value) ? messages[value as FeedbackCode] : null
}
