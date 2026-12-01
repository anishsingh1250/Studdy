const { contextBridge, ipcRenderer } = require("electron");

// Only these channels can be reached from the windows.
const INVOKE = new Set([
  "state:get",
  "pair",
  "perm:open",
  "perm:request",
  "app:relaunch",
  "detect:now",
  "dashboard:open",
  "pip:ask",
  "pip:hide",
  "lock:open",
  "lock:get",
  "lock:cancel",
  "lock:submit",
  "setup:done",
  "buddy:mute",
  "tracking:resume",
  "recorder:result",
  "recorder:frame",
]);
const SEND = new Set(["widget:mouse", "widget:drag", "widget:dragend", "panel:toggle", "panel:hide", "buddy:boop"]);

contextBridge.exposeInMainWorld("clocked", {
  invoke: (channel, payload) => (INVOKE.has(channel) ? ipcRenderer.invoke(channel, payload) : Promise.reject(new Error(`Blocked: ${channel}`))),
  send: (channel, payload) => SEND.has(channel) && ipcRenderer.send(channel, payload),
  onState: (cb) => {
    const h = (_e, s) => cb(s);
    ipcRenderer.on("state", h);
    return () => ipcRenderer.removeListener("state", h);
  },
  onLook: (cb) => ipcRenderer.on("look", (_e, v) => cb(v)),
  onLockAction: (cb) => ipcRenderer.on("lock:action", (_e, a) => cb(a)),
  onRecorder: (cb) => ipcRenderer.on("recorder:cmd", (_e, cmd) => cb(cmd)),
});
