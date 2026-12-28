import { isRunning, setReceiver, start, stop } from "./gps.android";

const mock = { state: "NOT_RUNNING", dispose: jest.fn(), emit: (_: unknown) => {}, fail: false };
jest.mock("expo-location/next", () => ({
  BackgroundSessionState: { NOT_RUNNING: "NOT_RUNNING", PENDING: "PENDING", PROMOTED: "PROMOTED" },
  LocationProfile: { FITNESS: "fitness" },
  Location: {
  getBackgroundSessionStatus: () => ({ state: mock.state }),
  ensureBackgroundSessionStarted: async () => {
    if (mock.state === "PENDING") throw new Error("cerrándose");
    mock.state = "PROMOTED";
  },
  stopBackgroundSession: async () => void (mock.state = "NOT_RUNNING"),
  watchPosition: ({ onPosition }: { onPosition: (p: unknown) => void }) => {
    if (mock.fail) throw new Error("sin GPS");
    mock.emit = onPosition;
    return { dispose: mock.dispose };
  },
  },
}));
afterEach(async () => {
  mock.fail = false;
  await stop();
});

test("entrega cada posición en cuanto llega", async () => {
  const receive = jest.fn(async () => {});
  setReceiver(receive);
  await start();
  expect(await isRunning()).toBe(true);
  mock.emit({ coordinates: { longitude: 0.6, latitude: 42.6 }, horizontalAccuracy: 5, timestamp: 9 });
  expect(receive).toHaveBeenCalledWith([{ position: [0.6, 42.6], accuracyM: 5, at: 9 }]);
});

test("espera a que se cierre el servicio anterior antes de empezar otra ruta", async () => {
  mock.state = "PENDING";
  setTimeout(() => void (mock.state = "NOT_RUNNING"), 150);
  await start();
  expect(await isRunning()).toBe(true);
});

test("si el GPS falla, no deja la notificación de seguimiento puesta", async () => {
  mock.fail = true;
  await expect(start()).rejects.toThrow();
  expect(mock.state).toBe("NOT_RUNNING");
});
