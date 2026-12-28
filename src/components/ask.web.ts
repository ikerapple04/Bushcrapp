export { errorText } from "./error-text";

export type Question = { title: string; message: string; options: string[]; destructive: boolean; answer: (option: number | null) => void };
let current: Question | null = null;
const listeners = new Set<() => void>();
const show = (next: Question | null) => {
  current = next;
  listeners.forEach((l) => l());
};
export const getQuestion = () => current;
export function onQuestion(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** Pregunta con varias respuestas. Devuelve cuál se elige, o null si se cancela. */
export function choose(title: string, message: string, options: string[], destructive = false): Promise<number | null> {
  current?.answer(null);
  return new Promise((resolve) =>
    show({ title, message, options, destructive, answer: (option) => (show(null), resolve(option)) }),
  );
}

/** Pregunta de sí o no. */
export const ask = async (title: string, message: string, confirm: string, destructive = false) =>
  (await choose(title, message, [confirm], destructive)) === 0;
