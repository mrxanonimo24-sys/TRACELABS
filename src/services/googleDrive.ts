import {isHtmlLoginOrWarningPage} from '../utils/triageParser';

export const GOOGLE_DRIVE_DEFAULT_API_KEY =
  'AIzaSyASMCoZmJJfTZ72apKUtiObTU0BX0Stqgw';
export const GOOGLE_OAUTH_CLIENT_ID =
  '371792275990-8v38bj38a4dakafksod6uami0ohj9u3p.apps.googleusercontent.com';
export const GOOGLE_DRIVE_SCOPE =
  'https://www.googleapis.com/auth/drive.readonly';

export interface DriveFileItem {
  id: string;
  name: string;
  size?: string | number;
  modifiedTime?: string;
  mimeType?: string;
  viaOauth?: boolean;
}

export type DiagLevel = 'info' | 'ok' | 'warn' | 'err';

export type DiagLogger = (level: DiagLevel, message: string) => void;

interface GoogleOAuthWindow extends Window {
  google?: {
    accounts?: {
      oauth2?: {
        initTokenClient: (config: {
          client_id: string;
          scope: string;
          callback: (response: {
            access_token?: string;
            expires_in?: number;
            error?: string;
            error_description?: string;
          }) => void;
          error_callback: (err: {type?: string; message?: string}) => void;
        }) => {
          requestAccessToken: (opts?: {prompt?: string}) => void;
        };
      };
    };
  };
}

let oauthAccessToken: string | null = null;
let oauthTokenExpiresAt = 0;

export function hasValidOauthToken(): boolean {
  return Boolean(oauthAccessToken && Date.now() < oauthTokenExpiresAt - 15000);
}

export function getActiveOauthToken(): string | null {
  return hasValidOauthToken() ? oauthAccessToken : null;
}

export function getDetectedOriginInfo() {
  const origin =
    window.location.origin && window.location.origin !== 'null'
      ? window.location.origin
      : 'null (origem opaca / sandbox ou file://)';
  const href = window.location.href || 'desconhecida';
  return {origin, href};
}

export function requestGoogleOauthToken(
  interactivePrompt = 'consent',
  onDiag?: DiagLogger
): Promise<string> {
  return new Promise((resolve, reject) => {
    if (hasValidOauthToken() && oauthAccessToken) {
      onDiag?.('ok', 'Reutilizando token OAuth 2.0 válido em memória.');
      resolve(oauthAccessToken);
      return;
    }

    const win = window as GoogleOAuthWindow;
    if (!win.google?.accounts?.oauth2) {
      const msg =
        'Biblioteca Google Identity Services (gsi/client) não carregada ou bloqueada pelo navegador.';
      onDiag?.('err', msg);
      reject(new Error(msg));
      return;
    }

    const {origin} = getDetectedOriginInfo();
    if (window.location.protocol === 'file:' || window.location.origin === 'null') {
      const msg = `OAuth 2.0 bloqueado na origem atual (${origin}). Abra em um servidor HTTP/HTTPS autorizado.`;
      onDiag?.('err', msg);
      reject(new Error(msg));
      return;
    }

    try {
      onDiag?.(
        'info',
        `Iniciando fluxo OAuth 2.0 (Client ID ${GOOGLE_OAUTH_CLIENT_ID.slice(0, 18)}...)`
      );
      const tokenClient = win.google.accounts.oauth2.initTokenClient({
        client_id: GOOGLE_OAUTH_CLIENT_ID,
        scope: GOOGLE_DRIVE_SCOPE,
        callback: (response) => {
          if (response?.error) {
            const errMsg = response.error_description || response.error;
            onDiag?.('err', `Erro retornado pelo Google OAuth: ${errMsg}`);
            reject(new Error(errMsg));
            return;
          }
          if (response?.access_token) {
            oauthAccessToken = response.access_token;
            const expiresInSec = Number(response.expires_in || 3600);
            oauthTokenExpiresAt = Date.now() + expiresInSec * 1000;
            onDiag?.(
              'ok',
              `Token OAuth 2.0 obtido com sucesso (expira em ~${Math.round(expiresInSec / 60)} min).`
            );
            resolve(oauthAccessToken);
          } else {
            const errMsg = 'Resposta OAuth sem access_token.';
            onDiag?.('err', errMsg);
            reject(new Error(errMsg));
          }
        },
        error_callback: (err) => {
          const detail =
            err?.message || err?.type
              ? `${err.type || 'oauth_error'}: ${err.message || 'falha no pop-up ou origem não autorizada'}`
              : 'Janela OAuth fechada, bloqueada por pop-up ou origem não autorizada no Google Cloud Console.';
          onDiag?.('err', `Falha OAuth GIS (${detail}). Origem: ${origin}`);
          reject(new Error(detail));
        },
      });
      tokenClient.requestAccessToken({prompt: interactivePrompt});
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      onDiag?.('err', `Exceção ao inicializar OAuth GIS: ${msg}`);
      reject(new Error(msg));
    }
  });
}

async function fetchWithTimeout(
  url: string,
  options: RequestInit = {},
  timeoutMs = 12000
): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {...options, signal: controller.signal});
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function listDriveFiles(params: {
  apiKey: string;
  folderId?: string | null;
  onDiag?: DiagLogger;
}): Promise<{
  files: DriveFileItem[];
  hasOauth: boolean;
  error?: string;
}> {
  const hasOauth = hasValidOauthToken();
  const baseFilter =
    "trashed = false and (mimeType = 'text/plain' or name contains '.txt' or name contains '.log')";
  const query = params.folderId
    ? `'${params.folderId}' in parents and ${baseFilter}`
    : baseFilter;

  const qs = new URLSearchParams({
    q: query,
    fields: 'files(id,name,size,modifiedTime,mimeType,owners)',
    orderBy: 'modifiedTime desc',
    pageSize: '50',
  });
  if (params.apiKey.trim()) {
    qs.set('key', params.apiKey.trim());
  }

  const url = `https://www.googleapis.com/drive/v3/files?${qs.toString()}`;
  const headers: Record<string, string> = {};
  if (hasOauth && oauthAccessToken) {
    headers.Authorization = `Bearer ${oauthAccessToken}`;
  }

  params.onDiag?.(
    'info',
    `Listando arquivos Drive (${hasOauth ? 'OAuth + API Key' : 'API Key pública'}${params.folderId ? `, pasta: ${params.folderId}` : ''})...`
  );

  const res = await fetchWithTimeout(url, {headers});
  const data = (await res.json().catch(() => ({}))) as {
    files?: DriveFileItem[];
    error?: {message?: string};
  };

  if (!res.ok) {
    const errReason = data?.error?.message || `HTTP ${res.status}`;
    params.onDiag?.('warn', `Resposta da listagem Drive API v3: ${errReason}`);
    return {files: [], hasOauth, error: errReason};
  }

  const files = (Array.isArray(data.files) ? data.files : []).map((f) => ({
    ...f,
    viaOauth: hasOauth,
  }));

  return {files, hasOauth};
}

export async function downloadDriveFile(params: {
  id: string;
  apiKey: string;
  knownName?: string;
  knownSize?: number | string;
  knownMime?: string;
  isDoc?: boolean;
  isSheet?: boolean;
  onDiag?: DiagLogger;
  onStatusUpdate?: (msg: string) => void;
  onOauthConnected?: () => void;
}): Promise<{
  text: string;
  fileName: string;
  byteSize: number;
  usedRoute: string;
} | null> {
  const apiKey = params.apiKey.trim();
  const hasOauth = hasValidOauthToken();
  const shortId = `${params.id.slice(0, 8)}...${params.id.slice(-4)}`;

  let resolvedName = params.knownName || '';
  let resolvedSize = Number(params.knownSize) || 0;
  let knownMime = params.knownMime || '';
  let downloadedText: string | null = null;
  let usedRoute = '';

  const headers: Record<string, string> = {};
  if (hasOauth && oauthAccessToken) {
    headers.Authorization = `Bearer ${oauthAccessToken}`;
  }

  if (!resolvedName || !knownMime) {
    try {
      const metaParams = new URLSearchParams({fields: 'id,name,mimeType,size'});
      if (apiKey) metaParams.set('key', apiKey);
      const metaRes = await fetchWithTimeout(
        `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(params.id)}?${metaParams.toString()}`,
        {headers}
      );
      if (metaRes.ok) {
        const meta = (await metaRes.json()) as {
          name?: string;
          size?: string;
          mimeType?: string;
        };
        if (meta.name) resolvedName = meta.name;
        if (meta.size) resolvedSize = Number(meta.size);
        if (meta.mimeType) knownMime = meta.mimeType;
      }
    } catch {
      // Proceed to direct content fetch
    }
  }

  const effectiveIsDoc =
    Boolean(params.isDoc) || knownMime.includes('google-apps.document');
  const effectiveIsSheet =
    Boolean(params.isSheet) || knownMime.includes('google-apps.spreadsheet');

  // 1. Direct Drive API v3 fetch
  try {
    const contentParams = new URLSearchParams();
    if (apiKey) contentParams.set('key', apiKey);

    let apiUrl = '';
    if (effectiveIsDoc) {
      contentParams.set('mimeType', 'text/plain');
      apiUrl = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(params.id)}/export?${contentParams.toString()}`;
    } else if (effectiveIsSheet) {
      contentParams.set('mimeType', 'text/csv');
      apiUrl = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(params.id)}/export?${contentParams.toString()}`;
    } else {
      contentParams.set('alt', 'media');
      apiUrl = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(params.id)}?${contentParams.toString()}`;
    }

    const res = await fetchWithTimeout(apiUrl, {headers});
    if (res.ok) {
      const text = await res.text();
      if (text && !isHtmlLoginOrWarningPage(text)) {
        downloadedText = text;
        usedRoute = hasOauth
          ? 'Google Drive API v3 (OAuth + API Key)'
          : 'Google Drive API v3 (API Key)';
      }
    } else {
      params.onDiag?.(
        'warn',
        `Download direto Drive API v3 retornou HTTP ${res.status}.`
      );
    }
  } catch (err) {
    params.onDiag?.(
      'warn',
      `Falha na chamada Drive API v3: ${err instanceof Error ? err.message : String(err)}`
    );
  }

  // 2. Fallback via public download / CORS proxy
  if (downloadedText === null && !hasOauth) {
    const directDownloadUrl = effectiveIsDoc
      ? `https://docs.google.com/document/d/${encodeURIComponent(params.id)}/export?format=txt`
      : effectiveIsSheet
        ? `https://docs.google.com/spreadsheets/d/${encodeURIComponent(params.id)}/export?format=csv`
        : `https://drive.google.com/uc?export=download&id=${encodeURIComponent(params.id)}&confirm=t`;

    const fallbacks = [
      {
        label: 'Proxy CORS 1 (AllOrigins)',
        url: `https://api.allorigins.win/raw?url=${encodeURIComponent(directDownloadUrl)}`,
      },
      {
        label: 'Proxy CORS 2 (CorsProxy)',
        url: `https://corsproxy.io/?${encodeURIComponent(directDownloadUrl)}`,
      },
    ];

    for (const fb of fallbacks) {
      try {
        const fbRes = await fetchWithTimeout(fb.url);
        if (!fbRes.ok) continue;
        const text = await fbRes.text();
        if (text && text.trim() && !isHtmlLoginOrWarningPage(text)) {
          downloadedText = text;
          usedRoute = fb.label;
          break;
        }
      } catch {
        // Try next fallback
      }
    }
  }

  // 3. Prompt OAuth if still unavailable
  if (downloadedText === null && !hasOauth) {
    params.onStatusUpdate?.(
      `Arquivo restrito. Solicitando acesso via OAuth 2.0 (${shortId})...`
    );
    try {
      const token = await requestGoogleOauthToken('consent', params.onDiag);
      params.onOauthConnected?.();

      const contentParams = new URLSearchParams();
      if (apiKey) contentParams.set('key', apiKey);
      if (effectiveIsDoc) {
        contentParams.set('mimeType', 'text/plain');
      } else if (effectiveIsSheet) {
        contentParams.set('mimeType', 'text/csv');
      } else {
        contentParams.set('alt', 'media');
      }

      const endpoint =
        effectiveIsDoc || effectiveIsSheet
          ? `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(params.id)}/export?${contentParams.toString()}`
          : `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(params.id)}?${contentParams.toString()}`;

      const authRes = await fetchWithTimeout(endpoint, {
        headers: {Authorization: `Bearer ${token}`},
      });
      if (authRes.ok) {
        const text = await authRes.text();
        if (text) {
          downloadedText = text;
          usedRoute = 'Google Drive API v3 (OAuth 2.0 + API Key)';
        }
      }
    } catch (err) {
      params.onDiag?.(
        'err',
        `OAuth falhou ao abrir arquivo: ${err instanceof Error ? err.message : String(err)}`
      );
    }
  }

  if (downloadedText === null) return null;

  const byteSize = resolvedSize || new Blob([downloadedText]).size;
  const defaultExt = effectiveIsSheet ? '.csv' : '.txt';
  const fileName = resolvedName || `google_drive_${shortId}${defaultExt}`;

  return {text: downloadedText, fileName, byteSize, usedRoute};
}
