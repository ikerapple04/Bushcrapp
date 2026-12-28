/** El lector de XML pesa: en la web se descarga la primera vez que se abre un archivo. */
export const loadGpx = async (xml: string) => (await import("@/domain/gpx")).parseGpx(xml);
