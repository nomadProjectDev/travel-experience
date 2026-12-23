import { Router, type Request, type Response } from 'express';
import {
  IMAGE_MAX_BYTES,
  VIDU_API_ORIGIN,
  VIDU_MODEL,
  isRecord,
  validImages,
  validPrompt,
  validResolution,
  validSession,
  type CreateStreamRequest,
  type LiveResolution,
} from '../../src/services/vidu/protocol';

function viduAuthorizationValue(apiKey: string): string {
  const trimmed = apiKey.trim().replace(/^token\s+/i, '');
  if (trimmed.startsWith('vda_')) return trimmed;
  return `vda_${trimmed}`;
}

function parseViduJson(text: string): unknown {
  const preserved = text.replace(
    /"(id|live_id|task_id|stream_id)"\s*:\s*(\d{16,})/g,
    '"$1":"$2"',
  );
  return JSON.parse(preserved) as unknown;
}

function asId(value: unknown): string | null {
  if (typeof value === 'string' && value.trim()) return value.trim();
  if (typeof value === 'number' && Number.isSafeInteger(value)) return String(value);
  return null;
}

function decodedDataUrlBytes(image: string): number | null {
  const comma = image.indexOf(',');
  if (!image.startsWith('data:') || comma < 0) return null;
  const payload = image.slice(comma + 1);
  const padding = payload.endsWith('==') ? 2 : payload.endsWith('=') ? 1 : 0;
  return Math.floor((payload.length * 3) / 4) - padding;
}

function readCreateRequest(body: unknown): CreateStreamRequest | string {
  if (!isRecord(body)) return 'Petición inválida';
  if (!validPrompt(body.prompt)) return 'El prompt no puede estar vacío y admite hasta 8192 bytes';
  const images = body.images === undefined ? [] : body.images;
  if (!validImages(images)) return 'Se admiten como máximo dos imágenes PNG, JPEG o WebP';
  for (const image of images) {
    const bytes = decodedDataUrlBytes(image);
    if (bytes !== null && (bytes <= 0 || bytes > IMAGE_MAX_BYTES)) {
      return 'Cada imagen debe pesar como máximo 10 MiB';
    }
  }
  const enhance = body.enhance === undefined ? true : body.enhance;
  if (typeof enhance !== 'boolean') return 'enhance debe ser true o false';
  const resolution = body.resolution === undefined ? '720p' : body.resolution;
  if (!validResolution(resolution)) return 'La resolución S3 solo admite 720p o 1080p';
  return {
    prompt: body.prompt.trim(),
    images,
    enhance,
    resolution,
  };
}

function sessionFromPayload(payload: unknown, requested: LiveResolution) {
  if (!isRecord(payload) || !isRecord(payload.live) || !isRecord(payload.rtc)) return null;
  const session = {
    liveId: asId(payload.live.id),
    model: payload.live.model,
    resolution: payload.live.resolution,
    clientSecret: payload.client_secret,
    renderUid: payload.render_uid,
    rtc: {
      provider: payload.rtc.provider ?? 'artc',
      appId: payload.rtc.app_id,
      channelId: payload.rtc.channel_id,
      userId: payload.rtc.user_id,
      token: payload.rtc.token,
      tokenExpireAt: asId(payload.rtc.token_expire_at),
    },
  };
  if (!validSession(session) || session.resolution !== requested) return null;
  return session;
}

function viduErrorMessage(status: number, payload: unknown): string {
  if (isRecord(payload) && typeof payload.message === 'string' && payload.message.trim()) {
    return payload.message;
  }
  if (status === 401 || status === 403) return 'La clave de Vidu no es válida';
  if (status === 429) return 'Hay demasiadas sesiones o peticiones en curso';
  return 'Vidu rechazó la creación de la sesión';
}

export function createViduRouter(): Router {
  const router = Router();

  if (process.env.VIDU_API_KEY?.trim()) {
    console.info('[Vidu] VIDU_API_KEY loaded for live travel looks');
  }

  router.post('/vidu/stream', async (req: Request, res: Response) => {
    const apiKey = process.env.VIDU_API_KEY?.trim();
    if (!apiKey) {
      res.status(500).json({ error: 'Falta la clave en el servidor' });
      return;
    }

    const parsed = readCreateRequest(req.body);
    if (typeof parsed === 'string') {
      res.status(400).json({ error: parsed });
      return;
    }

    try {
      const response = await fetch(`${VIDU_API_ORIGIN}/live/v1/streams`, {
        method: 'POST',
        headers: {
          Authorization: viduAuthorizationValue(apiKey),
          'Content-Type': 'application/json',
          'X-Request-ID': crypto.randomUUID(),
        },
        body: JSON.stringify({
          model: VIDU_MODEL,
          prompt: parsed.prompt,
          images: parsed.images,
          enhance: parsed.enhance,
          resolution: parsed.resolution,
          moderation: 'lenient',
        }),
      });
      const text = await response.text();
      let payload: unknown = null;
      try {
        payload = text ? parseViduJson(text) : null;
      } catch {
        payload = null;
      }
      if (!response.ok) {
        res.status(response.status === 400 || response.status === 429 ? response.status : 502).json({
          error: viduErrorMessage(response.status, payload),
        });
        return;
      }
      const session = sessionFromPayload(payload, parsed.resolution);
      if (!session) {
        res.status(502).json({ error: 'La sesión creada no es vidu-s3 con RTC artc' });
        return;
      }
      res.json(session);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'No se pudo crear la sesión';
      console.error('[travel-experience] vidu create error:', message);
      res.status(502).json({ error: message });
    }
  });

  return router;
}
