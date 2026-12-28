import { formatDate, formatDuration, formatKm, formatM } from "./format";
import { simplify } from "./geo";
test("formatos en español", () => {
  expect(formatKm(12540)).toBe("12,5 km");
  expect(formatKm(344)).toBe("340 m");
  expect(formatM(3404.4)).toBe("3.404 m");
  expect(formatM(null)).toBe("Sin datos");
  expect(formatDuration(315)).toBe("5 h 15 min");
  expect(formatDuration(null)).toBe("Sin datos");
  expect(formatDate("2026-07-04T23:59:00Z")).toBe("4 jul 2026");
  expect(formatDate("ayer")).toBeNull();
});
test("simplifica rectas y conserva esquinas", () => {
  const pts = [0, 1, 2, 3].map((i) => ({ lng: 0, lat: 42 + i * 0.01 })).concat([{ lng: 0.05, lat: 42.03 }]);
  expect(simplify(pts, 20)).toEqual([pts[0], pts[3], pts[4]]);
});
