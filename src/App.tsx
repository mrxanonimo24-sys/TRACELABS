import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  Download,
  FileText,
  HardDrive,
  Play,
  ShieldCheck,
  Trash2,
  WifiOff,
} from 'lucide-react';
import {
  DiagnosticConsole,
  type DiagEntry,
} from './components/DiagnosticConsole';
import {
  DriveSourcePanel,
  type DriveStatusState,
} from './components/DriveSourcePanel';
import {LocalUploadPanel} from './components/LocalUploadPanel';
import {PWAInstallControl} from './components/PWAInstallModal';
import {PreviewTablePanel} from './components/PreviewTablePanel';
import {SummaryPanel} from './components/SummaryPanel';
import {useOnlineStatus, usePWAInstall} from './hooks/usePWAInstall';
import {
  GOOGLE_DRIVE_DEFAULT_API_KEY,
  downloadDriveFile,
  hasValidOauthToken,
  listDriveFiles,
  requestGoogleOauthToken,
  type DiagLevel,
  type DriveFileItem,
} from './services/googleDrive';
import {
  SAMPLE_DATA,
  analyzeTriageText,
  buildRedactedReport,
  filterRecords,
  formatBytes,
  parseGoogleDriveTarget,
  type SearchScope,
  type TriageRecord,
  type TriageStats,
} from './utils/triageParser';

const PAGE_SIZE = 50;

const INITIAL_STATS: TriageStats = {
  totalLines: 0,
  valid: 0,
  ignored: 0,
  distinctServices: 0,
};

export default function App() {
  const [sourceTab, setSourceTab] = useState<'drive' | 'local'>('drive');

  // Analysis state
  const [records, setRecords] = useState<TriageRecord[]>([]);
  const [serviceCounts, setServiceCounts] = useState<[string, number][]>([]);
  const [stats, setStats] = useState<TriageStats>(INITIAL_STATS);
  const [fileName, setFileName] = useState('');
  const [fileSize, setFileSize] = useState(0);
  const [sourceLabel, setSourceLabel] = useState('Arquivo Local');
  const [isDriveSource, setIsDriveSource] = useState(false);

  // Filter / Preview state
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState<SearchScope>('all');
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);
  const [revealAll, setRevealAll] = useState(false);
  const [revealedIds, setRevealedIds] = useState<Set<number>>(new Set());

  // Progress bar state
  const [progressActive, setProgressActive] = useState(false);
  const [progressWidth, setProgressWidth] = useState(0);

  // Google Drive state
  const [apiKey, setApiKey] = useState(GOOGLE_DRIVE_DEFAULT_API_KEY);
  const [driveLink, setDriveLink] = useState('');
  const [driveFiles, setDriveFiles] = useState<DriveFileItem[]>([]);
  const [selectedDriveFileId, setSelectedDriveFileId] = useState('');
  const [isListingFiles, setIsListingFiles] = useState(false);
  const [isFetchingFile, setIsFetchingFile] = useState(false);
  const [isOauthConnected, setIsOauthConnected] = useState(false);
  const [showOauthCallout, setShowOauthCallout] = useState(false);
  const [driveStatus, setDriveStatus] = useState<DriveStatusState>({
    type: null,
    message: '',
  });

  // Diagnostics & Toast
  const diagCounterRef = useRef(1);
  const [diagEntries, setDiagEntries] = useState<DiagEntry[]>(() => [
    {
      id: 1,
      time: new Date().toLocaleTimeString('pt-BR', {hour12: false}),
      level: 'info',
      message:
        'Aguardando seleção de arquivo local ou link/ID do Google Drive.',
    },
  ]);
  const [toastMsg, setToastMsg] = useState('');
  const [toastVisible, setToastVisible] = useState(false);
  const toastTimerRef = useRef<number | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const pwa = usePWAInstall();
  const isOnline = useOnlineStatus();

  const appendDiag = useCallback((level: DiagLevel, message: string) => {
    const time = new Date().toLocaleTimeString('pt-BR', {hour12: false});
    diagCounterRef.current += 1;
    const id = diagCounterRef.current;
    setDiagEntries((prev) => [...prev.slice(-120), {id, time, level, message}]);
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setToastVisible(true);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastVisible(false);
    }, 3300);
  }, []);

  const triggerProgressPulse = useCallback(() => {
    setProgressActive(true);
    setProgressWidth(35);
    window.requestAnimationFrame(() => {
      setProgressWidth(100);
    });
    window.setTimeout(() => {
      setProgressActive(false);
      window.setTimeout(() => setProgressWidth(0), 220);
    }, 600);
  }, []);

  const runAnalysis = useCallback(
    (
      text: string,
      name: string,
      size: number,
      meta: {label: string; isDrive: boolean}
    ) => {
      const result = analyzeTriageText(text, name);
      if (result.binaryWarning) {
        appendDiag(
          'warn',
          `Arquivo "${name}" parece ser binário (${result.binaryWarning}). A triagem de texto simples pode ignorar ou corromper linhas.`
        );
        showToast(
          `Aviso: "${name}" parece ser binário (${result.binaryWarning}).`
        );
      }

      triggerProgressPulse();
      setRecords(result.records);
      setServiceCounts(result.serviceCounts);
      setStats(result.stats);
      setFileName(name);
      setFileSize(size);
      setSourceLabel(meta.label);
      setIsDriveSource(meta.isDrive);
      setQuery('');
      setVisibleLimit(PAGE_SIZE);
      setRevealAll(false);
      setRevealedIds(new Set());

      appendDiag(
        'ok',
        `Analisado "${name}" (${meta.label}): ${result.stats.totalLines.toLocaleString('pt-BR')} linhas, ${result.stats.valid.toLocaleString('pt-BR')} válidos, ${result.stats.ignored.toLocaleString('pt-BR')} ignorados.`
      );
      showToast(
        `Análise concluída: ${result.stats.valid.toLocaleString('pt-BR')} registros indexados.`
      );
    },
    [appendDiag, showToast, triggerProgressPulse]
  );

  const handleListDriveFiles = useCallback(
    async (opts: {folderId?: string | null; silentIfEmpty?: boolean} = {}) => {
      setIsListingFiles(true);
      if (!opts.silentIfEmpty) {
        setDriveStatus({
          type: 'loading',
          message: opts.folderId
            ? `Consultando arquivos .txt na pasta ${opts.folderId.slice(0, 10)}...`
            : 'Consultando arquivos .txt e .log disponíveis no Google Drive API v3...',
        });
      }

      try {
        const res = await listDriveFiles({
          apiKey,
          folderId: opts.folderId,
          onDiag: appendDiag,
        });

        setIsListingFiles(false);

        if (res.error) {
          if (!res.hasOauth) {
            setShowOauthCallout(true);
            if (!opts.silentIfEmpty) {
              setDriveStatus({
                type: 'error',
                message: `Não foi possível listar sem autenticação (${res.error}). Conecte sua Conta Google para listar seus arquivos .txt privados.`,
              });
            }
          } else {
            setDriveStatus({
              type: 'error',
              message: `Erro ao listar arquivos do Google Drive: ${res.error}`,
            });
          }
          return;
        }

        setDriveFiles(res.files);

        if (res.files.length > 0) {
          setShowOauthCallout(false);
          appendDiag(
            'ok',
            `${res.files.length} arquivo(s) .txt/.log encontrado(s) no Google Drive.`
          );
          setDriveStatus({
            type: 'success',
            message: `${res.files.length} arquivo(s) .txt/.log disponível(is). Clique em qualquer arquivo da lista abaixo para analisar.`,
          });
        } else {
          appendDiag(
            'info',
            'Nenhum arquivo .txt/.log público retornado pela consulta atual.'
          );
          if (!res.hasOauth) {
            setShowOauthCallout(true);
            if (!opts.silentIfEmpty) {
              setDriveStatus({
                type: 'loading',
                message:
                  'Nenhum .txt público encontrado. Conecte sua Conta Google via OAuth 2.0 para listar os arquivos .txt privados do seu Drive.',
              });
            } else {
              setDriveStatus({type: null, message: ''});
            }
          } else {
            setDriveStatus({
              type: 'error',
              message: opts.folderId
                ? 'Nenhum arquivo .txt ou .log encontrado dentro desta pasta.'
                : 'Nenhum arquivo .txt ou .log encontrado na conta Google conectada.',
            });
          }
        }
      } catch (err) {
        setIsListingFiles(false);
        const msg =
          err instanceof Error
            ? err.message
            : 'Falha de rede ao consultar Google Drive API v3.';
        appendDiag('err', `Erro ao listar arquivos do Drive: ${msg}`);
        if (!opts.silentIfEmpty) {
          setDriveStatus({
            type: 'error',
            message: `Erro de conexão com a API do Google Drive: ${msg}`,
          });
        }
      }
    },
    [apiKey, appendDiag]
  );

  // Only auto-list Drive files on mount if an OAuth token is already active
  useEffect(() => {
    if (hasValidOauthToken()) {
      void handleListDriveFiles({silentIfEmpty: true});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleConnectOauth = useCallback(async () => {
    setDriveStatus({
      type: 'loading',
      message: 'Abrindo autenticação OAuth 2.0 do Google...',
    });
    try {
      await requestGoogleOauthToken(
        hasValidOauthToken() ? '' : 'consent',
        appendDiag
      );
      setIsOauthConnected(true);
      setShowOauthCallout(false);
      showToast('Conta Google conectada via OAuth 2.0.');
      await handleListDriveFiles({silentIfEmpty: false});
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setDriveStatus({
        type: 'error',
        message: `Falha ao conectar OAuth: ${msg}. Verifique as origens JavaScript autorizadas no Google Cloud Console.`,
      });
    }
  }, [appendDiag, handleListDriveFiles, showToast]);

  const openDriveTargetById = useCallback(
    async (
      id: string,
      knownName = '',
      knownSize: number | string = 0,
      knownMime = '',
      isDoc = false,
      isSheet = false
    ) => {
      const shortId = `${id.slice(0, 8)}...${id.slice(-4)}`;
      setSelectedDriveFileId(id);
      setIsFetchingFile(true);
      setDriveStatus({
        type: 'loading',
        message: `Baixando "${knownName || shortId}" via Google Drive API v3...`,
      });
      appendDiag(
        'info',
        `Abrindo arquivo Drive ID="${id}" (${knownName || 'sem nome prévio'})...`
      );

      const downloaded = await downloadDriveFile({
        id,
        apiKey,
        knownName,
        knownSize,
        knownMime,
        isDoc,
        isSheet,
        onDiag: appendDiag,
        onStatusUpdate: (msg) => setDriveStatus({type: 'loading', message: msg}),
        onOauthConnected: () => {
          setIsOauthConnected(true);
          setShowOauthCallout(false);
        },
      });

      setIsFetchingFile(false);

      if (downloaded) {
        setDriveStatus({
          type: 'success',
          message: `Arquivo "${downloaded.fileName}" carregado via ${downloaded.usedRoute} (${formatBytes(downloaded.byteSize)}).`,
        });
        runAnalysis(downloaded.text, downloaded.fileName, downloaded.byteSize, {
          label: `Google Drive · ID: ${shortId}`,
          isDrive: true,
        });
      } else {
        setShowOauthCallout(true);
        setDriveStatus({
          type: 'error',
          message: `Não foi possível ler o arquivo "${knownName || shortId}". Verifique se o arquivo é público ou conecte sua Conta Google via OAuth 2.0.`,
        });
      }
    },
    [apiKey, appendDiag, runAnalysis]
  );

  const handleOpenDriveLink = useCallback(async () => {
    const rawLink = driveLink.trim();
    if (!rawLink) {
      await handleListDriveFiles({silentIfEmpty: false});
      return;
    }

    const parsed = parseGoogleDriveTarget(rawLink);
    if (!parsed) {
      setDriveStatus({
        type: 'error',
        message:
          'Link ou ID inválido. Cole uma URL de pasta (/drive/folders/ID), arquivo (/file/d/ID) ou ID do Google Drive.',
      });
      appendDiag(
        'err',
        `Entrada inválida para Google Drive: "${rawLink.slice(0, 80)}"`
      );
      return;
    }

    if (parsed.isFolder) {
      await handleListDriveFiles({folderId: parsed.id, silentIfEmpty: false});
      return;
    }

    await openDriveTargetById(
      parsed.id,
      '',
      0,
      '',
      parsed.isDoc,
      parsed.isSheet
    );
  }, [appendDiag, driveLink, handleListDriveFiles, openDriveTargetById]);

  const handleLocalFile = useCallback(
    (file: File) => {
      if (file.size === 0) {
        appendDiag('err', `Arquivo "${file.name}" está vazio (0 bytes).`);
        showToast('O arquivo selecionado está vazio (0 bytes).');
        return;
      }

      const maxWarnBytes = 120 * 1024 * 1024;
      if (file.size > maxWarnBytes) {
        appendDiag(
          'warn',
          `Arquivo grande (${formatBytes(file.size)}). A leitura em memória no navegador pode demorar.`
        );
      }

      appendDiag(
        'info',
        `Iniciando leitura local de "${file.name}" (${formatBytes(file.size)}, tipo: ${file.type || 'não informado'})...`
      );

      const reader = new FileReader();
      reader.onload = () => {
        const content = String(reader.result || '');
        if (!content.trim()) {
          appendDiag(
            'warn',
            `Arquivo "${file.name}" lido, mas não contém texto não-vazio.`
          );
        }
        runAnalysis(content, file.name, file.size, {
          label: 'Arquivo Local',
          isDrive: false,
        });
      };
      reader.onerror = () => {
        const code = reader.error ? reader.error.name : 'ReadError';
        appendDiag(
          'err',
          `Falha ao ler arquivo local "${file.name}" (${code}).`
        );
        showToast(`Erro ao ler "${file.name}" (${code}). Veja o diagnóstico.`);
      };
      reader.readAsText(file, 'utf-8');
    },
    [appendDiag, runAnalysis, showToast]
  );

  const handleCopyText = useCallback(
    async (value: string, successMsg: string) => {
      try {
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(value);
        } else {
          const temp = document.createElement('textarea');
          temp.value = value;
          document.body.appendChild(temp);
          temp.select();
          document.execCommand('copy');
          temp.remove();
        }
        showToast(successMsg);
        appendDiag('info', `Copiado para área de transferência: ${value}`);
      } catch {
        showToast('Não foi possível copiar automaticamente.');
      }
    },
    [appendDiag, showToast]
  );

  const handleLoadSample = useCallback(() => {
    runAnalysis(
      SAMPLE_DATA,
      'amostra_triagem_osint.log',
      new Blob([SAMPLE_DATA]).size,
      {label: 'Amostra Local', isDrive: false}
    );
  }, [runAnalysis]);

  const handleClearAnalysis = useCallback(() => {
    setRecords([]);
    setServiceCounts([]);
    setStats(INITIAL_STATS);
    setFileName('');
    setFileSize(0);
    setSourceLabel('Arquivo Local');
    setIsDriveSource(false);
    setQuery('');
    setVisibleLimit(PAGE_SIZE);
    setRevealAll(false);
    setRevealedIds(new Set());
    setDriveLink('');
    setSelectedDriveFileId('');
    setDriveStatus({type: null, message: ''});
    showToast('Análise limpa da memória.');
  }, [showToast]);

  const handleExportReport = useCallback(() => {
    if (records.length === 0) return;
    const report = buildRedactedReport({
      sourceLabel,
      fileName,
      stats,
      serviceCounts,
    });
    const blob = new Blob([report], {type: 'text/plain;charset=utf-8'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `relatorio_triagem_${fileName.replace(/\.[^/.]+$/, '') || 'trace'}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('Relatório redigido exportado com sucesso.');
  }, [fileName, records.length, serviceCounts, showToast, sourceLabel, stats]);

  // Global keyboard shortcuts: Ctrl+K / '/' to focus search; Esc to clear
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const activeTag = document.activeElement?.tagName || '';
      const isInputFocused = ['INPUT', 'TEXTAREA'].includes(activeTag);

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      } else if (e.key === '/' && !isInputFocused) {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (
        e.key === 'Escape' &&
        document.activeElement === searchInputRef.current &&
        query
      ) {
        setQuery('');
        setVisibleLimit(PAGE_SIZE);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [query]);

  const filteredRecords = useMemo(
    () => filterRecords(records, query, scope),
    [records, query, scope]
  );

  const hasLoadedFile = Boolean(fileName);

  return (
    <div className="relative min-h-screen overflow-x-hidden">
      {/* Ambient Background */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
      >
        <div className="cyber-grid-bg absolute -inset-10" />
        <div className="ambient-orb-1 absolute -top-40 -right-20 h-[520px] w-[520px] rounded-full" />
        <div className="ambient-orb-2 absolute top-[22%] -left-36 h-[460px] w-[460px] rounded-full" />
        <div className="ambient-orb-3 absolute -bottom-32 right-1/4 h-[420px] w-[420px] rounded-full" />
      </div>

      <main className="mx-auto max-w-[1160px] px-4 pt-6 pb-16 sm:px-6 sm:pt-9">
        {/* Top Header */}
        <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 font-extrabold tracking-[0.18em] text-base whitespace-nowrap shrink-0">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-[#4ea1ff] to-[#7c5cff] shadow-[0_0_24px_rgba(78,161,255,0.4)]">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="white"
                strokeWidth="2.1"
                className="h-5 w-5"
                aria-hidden="true"
              >
                <path d="M4 7.5 12 3l8 4.5v9L12 21l-8-4.5z" />
                <path d="m8 12 2.5 2.5L16 9" />
              </svg>
            </div>
            <span>
              TRACE<span className="text-[#5ce8ed]">/</span>LAB
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden text-xs font-medium text-[#5be3a8] sm:inline-block whitespace-nowrap">
              Local · Privado
            </span>
            <PWAInstallControl
              isInstallable={pwa.isInstallable}
              isInstalled={pwa.isInstalled}
              isIOS={pwa.isIOS}
              isAndroid={pwa.isAndroid}
              detectedPlatform={pwa.detectedPlatform}
              onInstallNative={pwa.install}
              onNotify={showToast}
            />
          </div>
        </header>

        {/* Hero */}
        <section className="mb-7">
          <p className="mb-2 font-mono text-[11.5px] font-bold uppercase tracking-[0.18em] text-[#5ce8ed]">
            Arquivos · Triagem defensiva
          </p>
          <h1 className="max-w-3xl text-[clamp(28px,4.2vw,42px)] leading-[1.12] font-extrabold tracking-tight text-balance text-white">
            Leitor e triagem de{' '}
            <span className="bg-gradient-to-r from-white via-[#4ea1ff] to-[#5ce8ed] bg-clip-text text-transparent">
              registros locais
            </span>
          </h1>
          <p className="mt-3 max-w-[700px] text-[15px] leading-relaxed text-[#8496b2]">
            Analisador local de arquivos de texto no formato{' '}
            <code className="rounded-md border border-[#5ce8ed]/25 bg-[#132034]/85 px-1.5 py-0.5 font-mono text-[13px] text-[#5ce8ed]">
              serviço:usuário:senha
            </code>
            . A ferramenta indexa os registros instantaneamente no navegador, permite pesquisa em tempo real com lupa e mantém dados sensíveis redigidos por padrão.
          </p>
        </section>

        {/* Main 2-column grid */}
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-[1.15fr_0.85fr] lg:items-start">
          {/* Import Panel */}
          <div className="rounded-2xl border border-[#385680]/30 bg-[#0e1523]/92 p-5 sm:p-6 shadow-[0_20px_60px_rgba(0,0,0,0.45)]">
            <h2 className="text-[16.5px] font-bold tracking-tight text-[#eef4ff]">
              Importar arquivo
            </h2>
            <p className="mt-1 mb-4 text-[13px] text-[#8496b2]">
              Carregue um arquivo local ou conecte sua conta do Google Drive.
            </p>

            {/* Source tabs */}
            <div
              role="tablist"
              aria-label="Origem do arquivo"
              className="mb-4 grid grid-cols-2 gap-1 rounded-xl border border-[#385680]/45 bg-[#070c15]/90 p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={sourceTab === 'drive'}
                onClick={() => setSourceTab('drive')}
                className={`flex min-h-[40px] items-center justify-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-xs font-semibold transition cursor-pointer ${
                  sourceTab === 'drive'
                    ? 'border border-[#5ce8ed]/45 bg-gradient-to-br from-[#2d7be5]/35 to-[#5ce8ed]/20 text-white shadow-sm'
                    : 'text-[#8496b2] hover:text-[#eef4ff]'
                }`}
              >
                <HardDrive className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Google Drive API</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={sourceTab === 'local'}
                onClick={() => setSourceTab('local')}
                className={`flex min-h-[40px] items-center justify-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-xs font-semibold transition cursor-pointer ${
                  sourceTab === 'local'
                    ? 'border border-[#5ce8ed]/45 bg-gradient-to-br from-[#2d7be5]/35 to-[#5ce8ed]/20 text-white shadow-sm'
                    : 'text-[#8496b2] hover:text-[#eef4ff]'
                }`}
              >
                <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Arquivo Local</span>
              </button>
            </div>

            {sourceTab === 'drive' ? (
              <DriveSourcePanel
                apiKey={apiKey}
                onApiKeyChange={setApiKey}
                driveLink={driveLink}
                onDriveLinkChange={setDriveLink}
                driveFiles={driveFiles}
                selectedDriveFileId={selectedDriveFileId}
                isListingFiles={isListingFiles}
                isFetchingFile={isFetchingFile}
                isOauthConnected={isOauthConnected}
                showOauthCallout={showOauthCallout}
                driveStatus={driveStatus}
                onListDriveFiles={() => {
                  const parsed = parseGoogleDriveTarget(driveLink.trim());
                  void handleListDriveFiles({
                    folderId: parsed?.isFolder ? parsed.id : null,
                    silentIfEmpty: false,
                  });
                }}
                onConnectOauth={() => void handleConnectOauth()}
                onOpenDriveLink={() => void handleOpenDriveLink()}
                onSelectDriveFile={(file) =>
                  void openDriveTargetById(
                    file.id,
                    file.name,
                    file.size,
                    file.mimeType
                  )
                }
                onCopyText={(val, msg) => void handleCopyText(val, msg)}
              />
            ) : (
              <LocalUploadPanel
                onFileSelected={handleLocalFile}
                progressActive={progressActive}
                progressWidth={progressWidth}
              />
            )}

            <DiagnosticConsole
              entries={diagEntries}
              onClear={() =>
                setDiagEntries([
                  {
                    id: ++diagCounterRef.current,
                    time: new Date().toLocaleTimeString('pt-BR', {
                      hour12: false,
                    }),
                    level: 'info',
                    message: 'Log de diagnóstico limpo.',
                  },
                ])
              }
            />

            {/* Primary Actions */}
            <div className="mt-4 flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={handleLoadSample}
                title="Carrega um conjunto fictício de registros para testar a lupa e os filtros"
                className="inline-flex min-h-[40px] items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-[#5ce8ed]/35 bg-[#0e2230]/85 px-4 py-2 text-xs font-semibold text-[#5ce8ed] transition hover:border-[#5ce8ed] hover:bg-[#143042] cursor-pointer"
              >
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Carregar exemplo</span>
              </button>

              <button
                type="button"
                onClick={handleClearAnalysis}
                className="inline-flex min-h-[40px] items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-[#3a547a]/50 bg-[#142033]/85 px-4 py-2 text-xs font-semibold text-[#d6e4f7] transition hover:border-[#5ce8ed]/45 hover:bg-[#1c2d47] hover:text-white cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Limpar análise</span>
              </button>

              <button
                type="button"
                onClick={handleExportReport}
                disabled={records.length === 0}
                title="Exporta apenas estatísticas e serviços sem expor credenciais"
                className="inline-flex min-h-[40px] items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-[#3a547a]/50 bg-[#142033]/85 px-4 py-2 text-xs font-semibold text-[#d6e4f7] transition hover:border-[#5ce8ed]/45 hover:bg-[#1c2d47] hover:text-white disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Exportar resumo</span>
              </button>
            </div>

            <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#ffc66d]/25 bg-[#211a10]/65 px-3.5 py-3 text-xs leading-relaxed text-[#ebd09e]">
              <ShieldCheck
                className="mt-0.5 h-4 w-4 shrink-0 text-[#ffc66d]"
                aria-hidden="true"
              />
              <span>
                <strong>Proteção ativa:</strong> Usuários e senhas são mascarados automaticamente na exibição e nunca saem do dispositivo. Não utilize dados importados para tentativas de autenticação.
              </span>
            </div>

            <p className="mt-3 text-xs font-medium text-[#5be3a8]">
              Processamento local — nenhum dado é enviado para servidores externos
            </p>
          </div>

          {/* Summary Panel */}
          <SummaryPanel
            stats={stats}
            fileName={fileName}
            fileSize={fileSize}
            sourceLabel={sourceLabel}
            isDriveSource={isDriveSource}
            hasLoadedFile={hasLoadedFile}
          />
        </section>

        {/* Preview Table & Magnifier Search */}
        <PreviewTablePanel
          records={records}
          filteredRecords={filteredRecords}
          serviceCounts={serviceCounts}
          query={query}
          scope={scope}
          visibleLimit={visibleLimit}
          revealAll={revealAll}
          revealedIds={revealedIds}
          searchInputRef={searchInputRef}
          onQueryChange={(q) => {
            setQuery(q);
            setVisibleLimit(PAGE_SIZE);
          }}
          onScopeChange={(newScope) => {
            setScope(newScope);
            setVisibleLimit(PAGE_SIZE);
          }}
          onToggleRevealAll={() => {
            const next = !revealAll;
            setRevealAll(next);
            if (!next) setRevealedIds(new Set());
            showToast(
              next
                ? 'Atenção: campos sensíveis exibidos temporariamente.'
                : 'Proteção restaurada: campos mascarados.'
            );
          }}
          onToggleRowReveal={(id) => {
            setRevealedIds((prev) => {
              const next = new Set(prev);
              if (next.has(id)) {
                next.delete(id);
              } else {
                next.add(id);
              }
              return next;
            });
          }}
          onSelectServiceChip={(srv) => {
            const isActive =
              query.trim().toLowerCase() === srv && scope === 'service';
            if (isActive) {
              setQuery('');
            } else {
              setQuery(srv);
              setScope('service');
            }
            setVisibleLimit(PAGE_SIZE);
          }}
          onLoadMore={() => setVisibleLimit((prev) => prev + PAGE_SIZE)}
          onShowAll={() => setVisibleLimit(filteredRecords.length)}
        />

        <footer className="mt-9 text-center font-mono text-[11px] tracking-wider text-[#5b6e8a]">
          TRACE/LAB · FERRAMENTA DE TRIAGEM DEFENSIVA · PROCESSAMENTO 100% LOCAL · PWA ANDROID &amp; iOS
        </footer>
      </main>

      {/* Offline banner */}
      {!isOnline && (
        <div
          role="status"
          className="fixed bottom-4 left-4 z-40 flex items-center gap-2 rounded-xl border border-[#ffc66d]/40 bg-[#211a10]/95 px-3.5 py-2 text-xs font-semibold text-[#f5d396] shadow-lg backdrop-blur-md"
        >
          <WifiOff className="h-3.5 w-3.5 shrink-0 text-[#ffc66d]" aria-hidden="true" />
          <span>Modo Offline — Análise local disponível</span>
        </div>
      )}

      {/* Toast Notification */}
      <div
        role="status"
        aria-live="polite"
        className={`pointer-events-none fixed right-6 bottom-6 z-50 flex items-center gap-2.5 rounded-xl border border-[#5ce8ed]/45 bg-[#0d1727]/95 px-4 py-3 text-[13px] text-[#eef4ff] shadow-[0_14px_40px_rgba(0,0,0,0.6)] backdrop-blur-md transition-all duration-200 ${
          toastVisible
            ? 'translate-y-0 opacity-100'
            : 'translate-y-6 opacity-0'
        }`}
      >
        <span className="h-2 w-2 shrink-0 rounded-full bg-[#5ce8ed]" />
        <span>{toastMsg}</span>
      </div>
    </div>
  );
}
