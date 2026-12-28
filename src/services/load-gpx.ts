import { parseGpx } from "@/domain/gpx";

export const loadGpx = async (xml: string) => parseGpx(xml);
