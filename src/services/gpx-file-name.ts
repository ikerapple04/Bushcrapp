export const gpxFileName = (name: string) => `${name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80) || "ruta"}.gpx`;
