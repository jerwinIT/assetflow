// Form-level error (e.g. wrong password, server failure). role="alert" announces it.
export function FormAlert({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p
      role="alert"
      data-testid="form-alert"
      className="rounded-md bg-error/10 px-3 py-2 text-sm text-error-text inset-ring inset-ring-error/30"
    >
      {message}
    </p>
  );
}
