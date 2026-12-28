/** Sustituye a expo-sqlite en las pruebas con el SQLite real que trae Node. */
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";

type Params = (string | number | null | Uint8Array)[];
const flat = (params: any[]): Params => (params.length === 1 && Array.isArray(params[0]) ? params[0] : params);

class Database {
  private db: DatabaseSync;
  constructor(file: string) {
    if (file !== ":memory:") fs.mkdirSync(path.dirname(file), { recursive: true });
    this.db = new DatabaseSync(file);
  }
  async execAsync(sql: string) {
    this.db.exec(sql);
  }
  async runAsync(sql: string, ...params: any[]) {
    return this.db.prepare(sql).run(...flat(params));
  }
  async getAllAsync(sql: string, ...params: any[]) {
    return this.db.prepare(sql).all(...flat(params)).map((r) => ({ ...r }));
  }
  async getFirstAsync(sql: string, ...params: any[]) {
    const r = this.db.prepare(sql).get(...flat(params));
    return r ? { ...r } : null;
  }
  async withTransactionAsync(task: () => Promise<void>) {
    this.db.exec("BEGIN");
    try {
      await task();
      this.db.exec("COMMIT");
    } catch (e) {
      this.db.exec("ROLLBACK");
      throw e;
    }
  }
  async closeAsync() {
    this.db.close();
  }
}
export const openDatabaseAsync = async (name: string, _options?: object, directory?: string) =>
  new Database(directory ? path.join(directory, name) : ":memory:");
