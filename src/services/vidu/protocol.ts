export const VIDU_API_ORIGIN = 'https://api.vidu.com';
export const VIDU_MODEL = 'vidu-s3' as const;
export const PROMPT_MAX_BYTES = 8192;
export const IMAGE_MAX_BYTES = 10 * 1024 * 1024;
export const IMAGE_MAX_COUNT = 2;

export type LiveResolution = '720p' | '1080p';

export interface ViduArtcCredentials {
  provider: 'artc';
  appId: string;
  channelId: string;
  userId: string;
  token: string;
  tokenExpireAt: string;
}

export interface ViduBrowserSession {
  liveId: string;
  model: typeof VIDU_MODEL;
  resolution: LiveResolution;
  clientSecret: string;
  renderUid: string;
  rtc: ViduArtcCredentials;
}

export interface CreateStreamRequest {
  prompt: string;
  images: string[];
  enhance: boolean;
  resolution: LiveResolution;
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function promptByteLength(prompt: string): number {
  return new TextEncoder().encode(prompt).length;
}

export function validPrompt(prompt: unknown): prompt is string {
  return typeof prompt === 'string' && prompt.trim().length > 0 && promptByteLength(prompt) <= PROMPT_MAX_BYTES;
}

export function validResolution(value: unknown): value is LiveResolution {
  return value === '720p' || value === '1080p';
}

export function validImageValue(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const image = value.trim();
  if (!image) return false;
  if (image.startsWith('https://') || image.startsWith('http://')) {
    return image.length <= 8192;
  }
  if (
    image.startsWith('data:image/png;base64,') ||
    image.startsWith('data:image/jpeg;base64,') ||
    image.startsWith('data:image/webp;base64,')
  ) {
    return true;
  }
  return false;
}

export function validImages(value: unknown): value is string[] {
  return Array.isArray(value) && value.length <= IMAGE_MAX_COUNT && value.every(validImageValue);
}

export function viduSignalUrl(liveId: string, connId: string, clientSecret: string): string {
  const url = new URL(
    `/live/s_editing/realtime/${encodeURIComponent(liveId)}/stream`,
    VIDU_API_ORIGIN,
  );
  url.protocol = 'wss:';
  url.searchParams.set('conn_id', connId);
  url.searchParams.set('client_secret', clientSecret);
  return url.toString();
}

export function connInitMessage(liveId: string, connId: string, seqId: number) {
  return {
    type: 1 as const,
    live_id: liveId,
    conn_id: connId,
    seq_id: seqId,
    payload: { conn_init: { version: 1 } },
  };
}

export function editingMessage(
  liveId: string,
  connId: string,
  seqId: number,
  edit: CreateStreamRequest,
) {
  return {
    type: 19 as const,
    live_id: liveId,
    conn_id: connId,
    seq_id: seqId,
    payload: {
      editing: {
        prompt: edit.prompt,
        images: edit.images,
        enhance: edit.enhance,
      },
    },
  };
}

export function hangupMessage(liveId: string, connId: string, seqId: number) {
  return {
    type: 5 as const,
    live_id: liveId,
    conn_id: connId,
    seq_id: seqId,
    payload: { hangup: { hangup_reason: 'user_hangup' } },
  };
}

export function validSession(value: unknown): value is ViduBrowserSession {
  if (!isRecord(value) || !isRecord(value.rtc)) return false;
  const { rtc } = value;
  return (
    value.model === VIDU_MODEL &&
    validResolution(value.resolution) &&
    typeof value.liveId === 'string' &&
    value.liveId.trim() === value.liveId &&
    value.liveId.length > 0 &&
    typeof value.clientSecret === 'string' &&
    value.clientSecret.trim().length > 0 &&
    typeof value.renderUid === 'string' &&
    value.renderUid.trim().length > 0 &&
    rtc.provider === 'artc' &&
    typeof rtc.appId === 'string' &&
    rtc.appId.trim().length > 0 &&
    typeof rtc.channelId === 'string' &&
    rtc.channelId.trim().length > 0 &&
    typeof rtc.userId === 'string' &&
    rtc.userId.trim().length > 0 &&
    rtc.userId !== value.renderUid &&
    typeof rtc.token === 'string' &&
    rtc.token.trim().length > 0 &&
    typeof rtc.tokenExpireAt === 'string' &&
    /^\d{10}$/.test(rtc.tokenExpireAt) &&
    Number(rtc.tokenExpireAt) * 1000 > Date.now()
  );
}
