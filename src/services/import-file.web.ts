/** En la web los archivos llegan ya leídos; ver pick-file.ts. */
export const importFile = async (_uri: string, _name: string | null): Promise<string> => {
  throw new Error("Abre el archivo desde «Mis rutas».");
};
