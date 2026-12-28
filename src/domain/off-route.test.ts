import { initialOffRoute, updateOffRoute } from "./off-route";

const run = (ds: number[], accuracyM: number | null = 10) => {
  let state = initialOffRoute;
  return ds.map((distanceM) => {
    const r = updateOffRoute(state, { distanceM, accuracyM });
    state = r.state;
    return r.alert;
  });
};
test("avisa a la tercera posición y no repite", () => {
  expect(run([60, 60, 60, 60])).toEqual([false, false, true, false]);
});
test("volver al camino reinicia la cuenta", () => {
  expect(run([60, 60, 20, 60, 60])).toEqual([false, false, false, false, false]);
});
test("solo se rearma por debajo de 30 m", () => {
  expect(run([60, 60, 60, 40, 60, 60, 60]).filter(Boolean)).toHaveLength(1);
  expect(run([60, 60, 60, 25, 60, 60, 60]).filter(Boolean)).toHaveLength(2);
});
test("ignora posiciones imprecisas", () => {
  expect(run([200, 200, 200, 200], 80)).toEqual([false, false, false, false]);
  expect(run([200, 200, 200, 200], null)).toEqual([false, false, false, false]);
});
