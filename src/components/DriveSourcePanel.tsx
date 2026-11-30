import React, {useMemo, useState} from 'react';
import {
  Download,
  FileText,
  FolderOpen,
  KeyRound,
  Link2,
  ListFilter,
  Loader2,
  Lock,
  LogIn,
} from 'lucide-react';
import {
  GOOGLE_OAUTH_CLIENT_ID,
  getDetectedOriginInfo,
  type DriveFileItem,
} from '../services/googleDrive';
import {formatBytes, formatIsoDate} from '../utils/triageParser';

export interface DriveStatusState {
  type: 'loading' | 'error' | 'success' | null;
  message: string;
}

interface DriveSourcePanelProps {
  apiKey: string;
  onApiKeyChange: (val: string) => void;
  driveLink: string;
  onDriveLinkChange: (val: string) => void;
  driveFiles: DriveFileItem[];
  selectedDriveFileId: string;
  isListingFiles: boolean;
  isFetchingFile: boolean;
  isOauthConnected: boolean;
  showOauthCallout: boolean;
  driveStatus: DriveStatusState;
  onListDriveFiles: () => void;
  onConnectOauth: () => void;
  onOpenDriveLink: () => void;
  onSelectDriveFile: (file: DriveFileItem) => void;
  onCopyText: (value: string, label: string) => void;
}

export const DriveSourcePanel: React.FC<DriveSourcePanelProps> = ({
  apiKey,
  onApiKeyChange,
  driveLink,
  onDriveLinkChange,
  driveFiles,
  selectedDriveFileId,
  isListingFiles,
  isFetchingFile,
  isOauthConnected,
  showOauthCallout,
  driveStatus,
  onListDriveFiles,
  onConnectOauth,
  onOpenDriveLink,
  onSelectDriveFile,
  onCopyText,
}) => {
  const [nameFilter, setNameFilter] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);

  const originInfo = useMemo(() => getDetectedOriginInfo(), []);

  const filteredFiles = useMemo(() => {
    const term = nameFilter.trim().toLowerCase();
    if (!term) return driveFiles;
    return driveFiles.filter((f) =>
      (f.name || '').toLowerCase().includes(term)
    );
  }, [driveFiles, nameFilter]);

  return (
    <div className="rounded-2xl border border-[#4ea1ff]/35 bg-[#080f1c]/75 p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-[13px] font-bold text-[#e6f1ff]">
          <FolderOpen className="h-4 w-4 shrink-0 text-[#5ce8ed]" aria-hidden="true" />
          <span>Seletor de arquivos .txt / .log do Drive</span>
        </div>
        <span className="rounded-md border border-[#5be3a8]/35 bg-[#0d261e]/85 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#5be3a8]">
          API Key ativa
        </span>
      </div>

      <div className="mb-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onListDriveFiles}
          disabled={isListingFiles}
          className="inline-flex min-h-[40px] items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-gradient-to-r from-[#2d7be5] to-[#5e5cf6] px-4 py-2 text-xs font-semibold text-white shadow-[0_4px_16px_rgba(52,127,224,0.28)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
        >
          {isListingFiles ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <ListFilter className="h-4 w-4" aria-hidden="true" />
          )}
          <span>
            {isListingFiles ? 'Listando .txt...' : 'Listar arquivos .txt do Drive'}
          </span>
        </button>

        <button
          type="button"
          onClick={onConnectOauth}
          className="inline-flex min-h-[40px] items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-[#5ce8ed]/35 bg-[#0e2230]/85 px-4 py-2 text-xs font-semibold text-[#5ce8ed] transition hover:border-[#5ce8ed] hover:bg-[#143042] cursor-pointer"
        >
          <LogIn className="h-4 w-4" aria-hidden="true" />
          <span>
            {isOauthConnected
              ? 'Conta Google Conectada'
              : 'Conectar Conta Google (OAuth)'}
          </span>
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        <div className="relative flex min-w-[220px] flex-1 items-center">
          <Link2
            className="pointer-events-none absolute left-3 h-4 w-4 text-[#5ce8ed]"
            aria-hidden="true"
          />
          <input
            type="text"
            value={driveLink}
            onChange={(e) => onDriveLinkChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                onOpenDriveLink();
              }
            }}
            placeholder="Opcional: cole link de pasta (/folders/ID), arquivo (/file/d/ID) ou ID..."
            aria-label="Link de pasta, arquivo do Google Drive ou ID"
            autoComplete="off"
            spellCheck={false}
            className="min-h-[42px] w-full rounded-xl border border-[#385680]/50 bg-[#060b14]/95 py-2.5 pr-3 pl-9 font-mono text-xs text-[#eef4ff] placeholder:font-sans placeholder:text-[#5c708e] focus:border-[#5ce8ed] focus:outline-none focus:ring-2 focus:ring-[#5ce8ed]/20"
          />
        </div>

        <button
          type="button"
          onClick={onOpenDriveLink}
          disabled={isFetchingFile}
          className="inline-flex min-h-[42px] items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-[#3a547a]/50 bg-[#142033]/85 px-4 py-2 text-xs font-semibold text-[#d6e4f7] transition hover:border-[#5ce8ed]/45 hover:bg-[#1c2d47] hover:text-white disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
        >
          {isFetchingFile ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Download className="h-4 w-4" aria-hidden="true" />
          )}
          <span>{isFetchingFile ? 'Buscando...' : 'Abrir link / pasta'}</span>
        </button>
      </div>

      {showOauthCallout && !isOauthConnected && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#5ce8ed]/40 bg-gradient-to-br from-[#122642]/95 to-[#0e1a2e]/95 p-3">
          <div className="min-w-[200px] flex-1 text-xs leading-relaxed text-[#cfe3ff]">
            <strong>Arquivos privados no seu Drive?</strong>
            <br />
            A API Key lista pastas e arquivos públicos. Conecte sua conta Google via OAuth 2.0 para listar e abrir todos os seus arquivos{' '}
            <code className="font-mono text-[#5ce8ed]">.txt</code> e{' '}
            <code className="font-mono text-[#5ce8ed]">.log</code> privados.
          </div>
          <button
            type="button"
            onClick={onConnectOauth}
            className="min-h-[38px] whitespace-nowrap rounded-lg bg-gradient-to-r from-[#2d7be5] to-[#5e5cf6] px-3 py-1.5 text-xs font-semibold text-white transition hover:brightness-110 cursor-pointer"
          >
            Conectar Conta Google
          </button>
        </div>
      )}

      {/* Interactive Drive file selector */}
      <div className="mt-3 overflow-hidden rounded-xl border border-[#385680]/45 bg-[#050a12]/90">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#385680]/30 bg-[#0b1322]/95 px-3 py-2">
          <input
            type="text"
            value={nameFilter}
            onChange={(e) => setNameFilter(e.target.value)}
            placeholder="Filtrar arquivos .txt pelo nome..."
            aria-label="Filtrar arquivos .txt encontrados no Google Drive"
            className="min-w-[180px] flex-1 rounded-lg border border-[#385680]/45 bg-[#060b14]/95 px-2.5 py-1.5 font-mono text-[11.5px] text-[#eef4ff] placeholder:text-[#5c708e] focus:border-[#5ce8ed] focus:outline-none"
          />
          <span className="font-mono text-[11px] font-semibold text-[#5ce8ed]">
            {filteredFiles.length} arquivo{filteredFiles.length === 1 ? '' : 's'}
          </span>
        </div>

        <div className="flex max-h-[230px] flex-col overflow-y-auto">
          {filteredFiles.length === 0 ? (
            <div className="px-4 py-5 text-center text-xs text-[#8496b2]">
              {isListingFiles
                ? 'Carregando arquivos .txt disponíveis via Google Drive API v3...'
                : driveFiles.length > 0
                  ? `Nenhum arquivo .txt corresponde a "${nameFilter}".`
                  : 'Nenhum arquivo .txt/.log listado no momento. Conecte sua Conta Google (OAuth) para arquivos privados ou cole o link de uma pasta pública.'}
            </div>
          ) : (
            filteredFiles.map((file) => {
              const isSelected = selectedDriveFileId === file.id;
              const dateLabel = formatIsoDate(file.modifiedTime);
              return (
                <div
                  key={file.id}
                  className={`flex items-center justify-between gap-3 border-b border-[#243652]/35 px-3 py-2.5 last:border-b-0 transition ${
                    isSelected
                      ? 'bg-[#122e46]/85 ring-1 ring-inset ring-[#5ce8ed]/40'
                      : 'hover:bg-[#14243c]/65'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectDriveFile(file)}
                    className="flex min-w-0 flex-1 items-center gap-2.5 text-left cursor-pointer"
                  >
                    <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-[#4ea1ff]/30 bg-[#101e34] text-[#5ce8ed]">
                      <FileText className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div
                        className="truncate font-mono text-xs font-semibold text-[#eef5ff]"
                        title={file.name}
                      >
                        {file.name}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 font-mono text-[10.5px] text-[#8496b2]">
                        <span
                          className={`rounded px-1.5 py-0.5 text-[9.5px] font-bold uppercase ${
                            file.viaOauth
                              ? 'border border-[#5be3a8]/35 bg-[#0d261e] text-[#5be3a8]'
                              : 'border border-[#4ea1ff]/35 bg-[#0f2a40] text-[#8cc5ff]'
                          }`}
                        >
                          {file.viaOauth ? 'OAuth Privado' : 'API Key'}
                        </span>
                        <span>{formatBytes(file.size)}</span>
                        {dateLabel && <span>· {dateLabel}</span>}
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectDriveFile(file)}
                    className="min-h-[34px] shrink-0 rounded-lg border border-[#5ce8ed]/35 bg-[#0e2230] px-3 py-1.5 text-xs font-semibold text-[#5ce8ed] transition hover:border-[#5ce8ed] hover:bg-[#143042] cursor-pointer"
                  >
                    Analisar
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>

      <p className="mt-2.5 text-[11.5px] leading-relaxed text-[#8496b2]">
        Consulta direta via{' '}
        <code className="font-mono text-[11px] text-[#9ed4ff]">
          googleapis.com/drive/v3/files
        </code>
        . Cole o link de uma pasta pública (
        <code className="font-mono text-[11px] text-[#9ed4ff]">
          /drive/folders/ID
        </code>
        ) ou conecte via OAuth para navegar pelos seus{' '}
        <code className="font-mono text-[11px] text-[#9ed4ff]">.txt</code>{' '}
        privados.
      </p>

      <button
        type="button"
        aria-expanded={drawerOpen}
        onClick={() => setDrawerOpen((prev) => !prev)}
        className="mt-2.5 inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold text-[#5ce8ed] opacity-90 transition hover:underline hover:opacity-100 cursor-pointer"
      >
        <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Configurações da API Key &amp; OAuth 2.0 Client ID</span>
      </button>

      {drawerOpen && (
        <div className="mt-2.5 border-t border-dashed border-[#385680]/45 pt-2.5">
          <div className="rounded-xl border border-[#4ea1ff]/30 bg-[#09111f]/90 p-3">
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-[#5ce8ed]">
                Google Drive API Key (drive/v3)
              </span>
              <span className="rounded-md border border-[#5be3a8]/35 bg-[#0d261e] px-2 py-0.5 font-mono text-[10px] text-[#5be3a8]">
                Ativa
              </span>
            </div>

            <div className="mb-2.5 flex items-center gap-2">
              <div className="relative flex flex-1 items-center">
                <Lock
                  className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[#5ce8ed]"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={apiKey}
                  onChange={(e) => onApiKeyChange(e.target.value)}
                  placeholder="API Key do Google Drive (AIzaSy...)"
                  aria-label="Chave de API do Google Drive"
                  autoComplete="off"
                  spellCheck={false}
                  className="w-full rounded-lg border border-[#385680]/45 bg-[#060b14] py-1.5 pr-2.5 pl-8 font-mono text-[11px] text-[#eef4ff] focus:border-[#5ce8ed] focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={() => onCopyText(apiKey, 'Google Drive API Key copiada.')}
                className="rounded-md border border-[#4ea1ff]/35 bg-[#14233a] px-2.5 py-1.5 font-mono text-[10.5px] text-[#9ecaff] transition hover:border-[#5ce8ed] hover:text-white cursor-pointer"
              >
                Copiar
              </button>
            </div>

            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-[#5ce8ed]">
                OAuth 2.0 Client ID · drive.readonly
              </span>
              <span
                className={`rounded-md border px-2 py-0.5 font-mono text-[10px] ${
                  isOauthConnected
                    ? 'border-[#5ce8ed]/55 bg-[#0f2c3e] text-[#5ce8ed]'
                    : 'border-[#5be3a8]/35 bg-[#0d261e] text-[#5be3a8]'
                }`}
              >
                {isOauthConnected ? 'Token OAuth ativo' : 'Pré-configurado'}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 rounded-lg border border-[#385680]/45 bg-[#050911] px-2.5 py-1.5 font-mono text-[11px] text-[#c9defc] break-all">
              <span>{GOOGLE_OAUTH_CLIENT_ID}</span>
              <button
                type="button"
                onClick={() =>
                  onCopyText(
                    GOOGLE_OAUTH_CLIENT_ID,
                    'OAuth 2.0 Client ID copiado.'
                  )
                }
                className="shrink-0 rounded-md border border-[#4ea1ff]/35 bg-[#14233a] px-2 py-1 font-mono text-[10.5px] text-[#9ecaff] transition hover:border-[#5ce8ed] hover:text-white cursor-pointer"
              >
                Copiar
              </button>
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onConnectOauth}
                className="rounded-lg border border-[#5ce8ed]/35 bg-[#0e2230] px-3 py-1.5 text-xs font-semibold text-[#5ce8ed] transition hover:border-[#5ce8ed] hover:bg-[#143042] cursor-pointer"
              >
                Conectar Google Drive (OAuth)
              </button>
              <button
                type="button"
                onClick={() =>
                  onCopyText(
                    originInfo.origin !== 'null (origem opaca / sandbox ou file://)'
                      ? originInfo.origin
                      : originInfo.href,
                    'Origem copiada para a área de transferência.'
                  )
                }
                className="rounded-md border border-[#4ea1ff]/35 bg-[#14233a] px-2.5 py-1.5 font-mono text-[10.5px] text-[#9ecaff] transition hover:border-[#5ce8ed] hover:text-white cursor-pointer"
              >
                Copiar Origem
              </button>
            </div>

            <div className="mt-2 text-[11px] leading-relaxed text-[#8496b2]">
              Origem (<code className="font-mono text-[#ffc66d]">origin</code>):{' '}
              <code className="font-mono text-[#ffc66d] break-all">
                {originInfo.origin}
              </code>
              <br />
              URL completa (<code className="font-mono text-[#ffc66d]">href</code>):{' '}
              <code className="font-mono text-[#ffc66d] break-all">
                {originInfo.href}
              </code>
            </div>
          </div>
        </div>
      )}

      {driveStatus.type && driveStatus.message && (
        <div
          role="status"
          aria-live="polite"
          className={`mt-3 rounded-xl border px-3 py-2.5 text-xs leading-relaxed ${
            driveStatus.type === 'loading'
              ? 'border-[#4ea1ff]/40 bg-[#0f2238]/85 text-[#b8dcff]'
              : driveStatus.type === 'error'
                ? 'border-[#ff7b7b]/40 bg-[#2e1216]/85 text-[#ffb8b8]'
                : 'border-[#5be3a8]/40 bg-[#0d261e]/85 text-[#a9f5d2]'
          }`}
        >
          {driveStatus.message}
        </div>
      )}
    </div>
  );
};
