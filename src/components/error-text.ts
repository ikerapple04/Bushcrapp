export const errorText = (e: unknown) => (e instanceof Error && e.message ? e.message : "Algo ha fallado. Prueba otra vez.");
