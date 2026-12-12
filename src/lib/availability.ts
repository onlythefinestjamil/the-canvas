/** Why Generate must stay disabled. Null means the click can proceed. */
export function generationBlock(input: {
  available: boolean;
  name: string;
  prompt: string;
  creditsLeft: number;
  busy: boolean;
}): string | null {
  if (!input.available) return `${input.name} is not wired in this build. No request will be sent.`;
  if (input.creditsLeft <= 0) return 'No credits left this month.';
  if (!input.prompt.trim()) return 'Enter a prompt first.';
  if (input.busy) return 'A generation is already running.';
  return null;
}
