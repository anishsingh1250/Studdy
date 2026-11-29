/**
 * Which window is in front, on each platform, in get-windows' result shape.
 * - macOS / Linux: get-windows (macOS ships a tiny prebuilt Swift helper)
 * - Windows: calls user32/kernel32 directly through koffi (no compiler needed)
 */
import path from "node:path";

let impl = null;

async function load() {
  if (impl) return impl;
  if (process.platform === "win32") {
    const koffi = (await import("koffi")).default;
    const user32 = koffi.load("user32.dll");
    const kernel32 = koffi.load("kernel32.dll");
    const HANDLE = koffi.pointer("HANDLE", koffi.opaque());
    const GetForegroundWindow = user32.func("HANDLE __stdcall GetForegroundWindow()");
    const GetWindowTextW = user32.func("int __stdcall GetWindowTextW(HANDLE hWnd, _Out_ uint16_t *lpString, int nMaxCount)");
    const GetWindowThreadProcessId = user32.func("uint32_t __stdcall GetWindowThreadProcessId(HANDLE hWnd, _Out_ uint32_t *lpdwProcessId)");
    const OpenProcess = kernel32.func("HANDLE __stdcall OpenProcess(uint32_t dwDesiredAccess, bool bInheritHandle, uint32_t dwProcessId)");
    const QueryFullProcessImageNameW = kernel32.func("bool __stdcall QueryFullProcessImageNameW(HANDLE hProcess, uint32_t dwFlags, _Out_ uint16_t *lpExeName, _Inout_ uint32_t *lpdwSize)");
    const CloseHandle = kernel32.func("bool __stdcall CloseHandle(HANDLE hObject)");
    const FRIENDLY = {
      chrome: "Google Chrome",
      msedge: "Microsoft Edge",
      firefox: "Firefox",
      brave: "Brave",
      opera: "Opera",
      vivaldi: "Vivaldi",
      acrord32: "Adobe Acrobat Reader",
      acrobat: "Adobe Acrobat",
      winword: "Microsoft Word",
      whatsapp: "WhatsApp",
      discord: "Discord",
      code: "Code",
      explorer: "File Explorer",
    };
    impl = async () => {
      const hwnd = GetForegroundWindow();
      if (!hwnd) return undefined;
      const tbuf = Buffer.alloc(1024 * 2);
      const len = GetWindowTextW(hwnd, tbuf, 1024);
      const title = len > 0 ? koffi.decode(tbuf, "char16_t", len) : "";
      const pidOut = [0];
      GetWindowThreadProcessId(hwnd, pidOut);
      let exe = "";
      const h = OpenProcess(0x1000 /* PROCESS_QUERY_LIMITED_INFORMATION */, false, pidOut[0]);
      if (h) {
        const pbuf = Buffer.alloc(1024 * 2);
        const size = [1024];
        if (QueryFullProcessImageNameW(h, 0, pbuf, size)) exe = koffi.decode(pbuf, "char16_t", size[0]);
        CloseHandle(h);
      }
      const base = path.win32.basename(exe, path.win32.extname(exe));
      const name = FRIENDLY[base.toLowerCase()] ?? base;
      return { platform: "windows", title, owner: { name, processId: pidOut[0], path: exe, bundleId: "" } };
    };
  } else {
    const { activeWindow } = await import("get-windows");
    impl = (opts) => activeWindow(opts);
  }
  return impl;
}

export async function activeWindow(opts) {
  return (await load())(opts);
}
