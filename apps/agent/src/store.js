import fs from "node:fs";
import path from "node:path";
import { app } from "electron";

/** Small JSON store in the app's userData folder, written atomically and debounced. */
export function createStore(name, defaults) {
  const file = path.join(app.getPath("userData"), name);
  let data = structuredClone(defaults);
  try {
    data = { ...data, ...JSON.parse(fs.readFileSync(file, "utf8")) };
  } catch {
    /* first run */
  }
  let timer = null;
  const flush = () => {
    clearTimeout(timer);
    timer = null;
    try {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(`${file}.tmp`, JSON.stringify(data));
      fs.renameSync(`${file}.tmp`, file);
    } catch (err) {
      console.error("[store] write failed", err);
    }
  };
  return {
    file,
    get data() {
      return data;
    },
    set(patch) {
      Object.assign(data, patch);
      this.schedule();
    },
    schedule() {
      if (!timer) timer = setTimeout(flush, 2500);
    },
    flush,
  };
}
