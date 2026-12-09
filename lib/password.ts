/** Password rule shown on sign-up and reset. */
export function passwordProblem(p: string) {
  if (p.length < 8) return "Usa al menos 8 caracteres.";
  if (!/[a-zA-Z]/.test(p) || !/[0-9]/.test(p)) return "Usa letras y al menos un número.";
  return null;
}
