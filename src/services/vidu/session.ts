import {
  connInitMessage,
  editingMessage,
  hangupMessage,
  isRecord,
  validSession,
  viduSignalUrl,
  type CreateStreamRequest,
  type ViduBrowserSession,
} from './protocol';

const INIT_RETRY_MS = 2000;
const INIT_TIMEOUT_MS = 120000;
const EDIT_TIMEOUT_MS = 30000;

export interface LiveControl {
  session: ViduBrowserSession;
  update: (edit: CreateStreamRequest) => Promise<void>;
  hangup: () => Promise<void>;
}

function apiAuthHeaders(): Record<string, string> {
  const kioskKey = import.meta.env.VITE_KIOSK_API_KEY?.trim();
  if (!kioskKey) return {};
  return { 'X-API-Key': kioskKey };
}

function parseMessage(data: unknown): unknown {
  if (typeof data !== 'string') return null;
  try {
    return JSON.parse(data) as unknown;
  } catch {
    return null;
  }
}

export async function createBrowserSession(edit: CreateStreamRequest): Promise<ViduBrowserSession> {
  const response = await fetch('/api/vidu/stream', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...apiAuthHeaders(),
    },
    body: JSON.stringify(edit),
  });
  const body = (await response.json()) as { error?: string } & Partial<ViduBrowserSession>;
  if (!response.ok || !validSession(body)) {
    throw new Error(body.error || 'No se pudo crear la sesión');
  }
  return body;
}

export async function openControl(
  session: ViduBrowserSession,
  onEnded: (reason: string) => void,
): Promise<LiveControl> {
  const connId = crypto.randomUUID();
  const ws = new WebSocket(viduSignalUrl(session.liveId, connId, session.clientSecret));
  let seqId = 1;
  let ready = false;
  let closed = false;
  let retryTimer: ReturnType<typeof setTimeout> | undefined;
  const pending = new Map<number, { resolve: () => void; reject: (error: Error) => void }>();

  const send = (payload: object) => {
    if (ws.readyState !== WebSocket.OPEN) {
      throw new Error('El canal de control no está abierto');
    }
    ws.send(JSON.stringify(payload));
  };

  const close = (local: boolean, reason: string) => {
    if (closed) return;
    closed = true;
    clearTimeout(retryTimer);
    for (const waiter of pending.values()) {
      waiter.reject(new Error(reason));
    }
    pending.clear();
    try {
      if (local && ready && ws.readyState === WebSocket.OPEN) {
        seqId += 1;
        send(hangupMessage(session.liveId, connId, seqId));
      }
    } catch {
      // The socket may already be closing.
    } finally {
      ws.close();
      if (!local) onEnded(reason);
    }
  };

  await new Promise<void>((resolve, reject) => {
    const timeout = setTimeout(() => {
      close(true, 'Tiempo de espera agotado al iniciar el control');
      reject(new Error('Tiempo de espera agotado al iniciar el control'));
    }, INIT_TIMEOUT_MS);

    const sendInit = () => {
      send(connInitMessage(session.liveId, connId, 1));
    };

    ws.onopen = () => {
      try {
        sendInit();
      } catch (err) {
        clearTimeout(timeout);
        reject(err instanceof Error ? err : new Error('No se pudo iniciar el control'));
      }
    };
    ws.onerror = () => {
      clearTimeout(timeout);
      close(false, 'Error en el canal de control');
      reject(new Error('Error en el canal de control'));
    };
    ws.onclose = () => {
      clearTimeout(timeout);
      if (!ready) {
        reject(new Error('El canal de control se cerró antes de iniciar'));
        return;
      }
      close(false, 'El canal de control se cerró');
    };
    ws.onmessage = (event) => {
      const message = parseMessage(event.data);
      if (!isRecord(message) || String(message.live_id) !== session.liveId) return;

      if (message.type === 6) {
        const hangup = isRecord(message.payload) ? message.payload.hangup : null;
        const hangupReason =
          isRecord(hangup) && typeof hangup.hangup_reason === 'string'
            ? hangup.hangup_reason
            : '';
        const reason =
          hangupReason === 'audit_violation'
            ? 'La revisión de contenido terminó la sesión'
            : hangupReason
              ? `La sesión terminó (${hangupReason})`
              : 'La sesión terminó';
        close(false, reason);
        return;
      }

      if (!ready && message.type === 2 && message.conn_id === connId) {
        const ack = isRecord(message.payload) ? message.payload.conn_init_ack : null;
        if (!isRecord(ack)) return;
        if (ack.success === true) {
          ready = true;
          clearTimeout(timeout);
          resolve();
          return;
        }
        if (ack.error_code === 'NOT_READY') {
          retryTimer = setTimeout(() => {
            try {
              sendInit();
            } catch {
              close(false, 'No se pudo reintentar conn_init');
            }
          }, INIT_RETRY_MS);
          return;
        }
        const errorCode = typeof ack.error_code === 'string' ? ack.error_code : 'LIVE_CONN_INIT_FAILED';
        close(true, errorCode);
        reject(new Error(typeof ack.error_msg === 'string' && ack.error_msg ? ack.error_msg : errorCode));
        return;
      }

      if (message.type === 104 && isRecord(message.payload) && isRecord(message.payload.msg)) {
        if (typeof message.conn_id === 'string' && message.conn_id !== connId) return;
        const result = message.payload.msg;
        if (result.source !== 'editing' || typeof message.seq_id !== 'number') return;
        const waiter = pending.get(message.seq_id);
        if (!waiter) return;
        pending.delete(message.seq_id);
        if (result.success === true) {
          waiter.resolve();
          return;
        }
        const code = typeof result.code === 'string' ? result.code : 'EDITING_INTERNAL_ERROR';
        const detail = typeof result.message === 'string' && result.message ? result.message : code;
        waiter.reject(new Error(detail));
      }
    };
  });

  return {
    session,
    update: (edit) =>
      new Promise<void>((resolve, reject) => {
        if (!ready || closed) {
          reject(new Error('La sesión no está lista para actualizar'));
          return;
        }
        seqId += 1;
        const current = seqId;
        const timer = setTimeout(() => {
          pending.delete(current);
          reject(new Error('Resultado de edición no confirmado'));
        }, EDIT_TIMEOUT_MS);
        pending.set(current, {
          resolve: () => {
            clearTimeout(timer);
            resolve();
          },
          reject: (error) => {
            clearTimeout(timer);
            reject(error);
          },
        });
        try {
          send(editingMessage(session.liveId, connId, current, edit));
        } catch (err) {
          pending.delete(current);
          clearTimeout(timer);
          reject(err instanceof Error ? err : new Error('No se pudo enviar la edición'));
        }
      }),
    hangup: async () => {
      close(true, 'user_hangup');
    },
  };
}
