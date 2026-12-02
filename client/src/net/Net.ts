import type { ClientMsg, ServerMsg } from "@urban/shared";

type Handler = (m: ServerMsg) => void;

/** WebSocket client with automatic reconnection (exponential backoff). */
export class Net {
  private ws?: WebSocket;
  private handlers: Handler[] = [];
  private retry = 0;
  private closedByUser = false;
  online = false;
  onStatus: (online: boolean) => void = () => {};

  constructor(private url: string, private hello: () => ClientMsg) {}

  connect() {
    this.closedByUser = false;
    let ws: WebSocket;
    try { ws = new WebSocket(this.url); } catch { this.schedule(); return; }
    this.ws = ws;
    ws.onopen = () => {
      this.retry = 0;
      this.online = true;
      this.onStatus(true);
      this.send(this.hello());
    };
    ws.onmessage = (e) => {
      let m: ServerMsg;
      try { m = JSON.parse(e.data as string); } catch { return; }
      for (const h of this.handlers) h(m);
    };
    ws.onclose = () => {
      if (this.ws !== ws) return;
      this.online = false;
      this.onStatus(false);
      if (!this.closedByUser) this.schedule();
    };
    ws.onerror = () => ws.close();
  }

  private schedule() {
    const delay = Math.min(10000, 500 * 2 ** this.retry++);
    setTimeout(() => this.connect(), delay);
  }

  on(h: Handler) { this.handlers.push(h); }

  send(m: ClientMsg) {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(m));
  }

  close() { this.closedByUser = true; this.ws?.close(); }
}

export function serverBase(): { http: string; ws: string } {
  const env = (import.meta as unknown as { env: Record<string, string | undefined> }).env;
  const configured = env.VITE_SERVER_URL;
  const base = configured ?? (location.protocol.startsWith("http") ? location.origin : "http://localhost:2567");
  const ws = base.replace(/^http/, "ws") + "/ws";
  return { http: base, ws };
}
