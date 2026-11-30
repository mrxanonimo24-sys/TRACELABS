import React, {useEffect, useState} from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  MonitorSmartphone,
  PlusSquare,
  Share,
  Smartphone,
  X,
} from 'lucide-react';
import type {DevicePlatform} from '../hooks/usePWAInstall';

interface PWAInstallControlProps {
  isInstallable: boolean;
  isInstalled: boolean;
  isIOS: boolean;
  isAndroid: boolean;
  detectedPlatform: DevicePlatform;
  onInstallNative: () => Promise<boolean>;
  onNotify: (msg: string) => void;
}

export const PWAInstallControl: React.FC<PWAInstallControlProps> = ({
  isInstallable,
  isInstalled,
  isIOS,
  isAndroid,
  onInstallNative,
  onNotify,
}) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'android' | 'ios'>(
    isIOS ? 'ios' : 'android'
  );

  useEffect(() => {
    setActiveTab(isIOS ? 'ios' : 'android');
  }, [isIOS]);

  useEffect(() => {
    if (!modalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalOpen]);

  // Suppress button when already running in standalone installed mode
  if (isInstalled) {
    return null;
  }

  const handlePrimaryClick = async () => {
    if (isAndroid && isInstallable) {
      const accepted = await onInstallNative();
      if (accepted) {
        onNotify('TRACE/LAB instalado no dispositivo.');
        return;
      }
    }
    setActiveTab(isIOS ? 'ios' : 'android');
    setModalOpen(true);
  };

  const handleNativePromptInsideModal = async () => {
    const accepted = await onInstallNative();
    if (accepted) {
      setModalOpen(false);
      onNotify('TRACE/LAB instalado na tela inicial.');
    } else {
      onNotify('Instalação cancelada. Você pode instalar pelo menu do navegador a qualquer momento.');
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handlePrimaryClick}
        className="inline-flex min-h-[40px] items-center gap-2 whitespace-nowrap shrink-0 rounded-xl border border-[#5ce8ed]/40 bg-[#0e2230]/90 px-4 py-2 text-xs font-semibold text-[#5ce8ed] shadow-[0_0_20px_rgba(92,232,237,0.12)] transition hover:border-[#5ce8ed] hover:bg-[#143042] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5ce8ed] cursor-pointer"
        aria-label="Instalar aplicativo no Android ou iOS"
      >
        <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>Instalar App</span>
      </button>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setModalOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="pwa-install-title"
            className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl border border-[#385680]/50 bg-[#0d1422] p-5 sm:p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-[#4ea1ff] to-[#7c5cff] text-white shadow-md">
                  <MonitorSmartphone className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h2
                    id="pwa-install-title"
                    className="text-base font-bold text-[#eef4ff]"
                  >
                    Instalar TRACE/LAB no celular
                  </h2>
                  <p className="text-xs text-[#8496b2]">
                    Use como aplicativo nativo com suporte offline em Android e iOS.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#385680]/40 bg-[#080f1c] text-[#8496b2] transition hover:border-[#5ce8ed]/50 hover:text-white cursor-pointer"
                aria-label="Fechar janela de instalação"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Platform switcher */}
            <div
              role="tablist"
              aria-label="Escolher sistema operacional"
              className="mt-5 grid grid-cols-2 gap-1.5 rounded-xl border border-[#385680]/40 bg-[#070c15] p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'android'}
                onClick={() => setActiveTab('android')}
                className={`flex min-h-[40px] items-center justify-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-xs font-semibold transition cursor-pointer ${
                  activeTab === 'android'
                    ? 'border border-[#5ce8ed]/45 bg-gradient-to-br from-[#2d7be5]/35 to-[#5ce8ed]/20 text-white shadow-sm'
                    : 'text-[#8496b2] hover:text-[#eef4ff]'
                }`}
              >
                <Smartphone className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Android (Chrome / Edge)</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'ios'}
                onClick={() => setActiveTab('ios')}
                className={`flex min-h-[40px] items-center justify-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-xs font-semibold transition cursor-pointer ${
                  activeTab === 'ios'
                    ? 'border border-[#5ce8ed]/45 bg-gradient-to-br from-[#2d7be5]/35 to-[#5ce8ed]/20 text-white shadow-sm'
                    : 'text-[#8496b2] hover:text-[#eef4ff]'
                }`}
              >
                <Smartphone className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>iOS (iPhone / iPad)</span>
              </button>
            </div>

            {activeTab === 'android' ? (
              <div className="mt-4 space-y-3">
                {isInstallable ? (
                  <div className="rounded-xl border border-[#5be3a8]/35 bg-[#0d241d]/75 p-4">
                    <div className="flex items-start gap-3">
                      <CheckCircle2
                        className="mt-0.5 h-5 w-5 shrink-0 text-[#5be3a8]"
                        aria-hidden="true"
                      />
                      <div className="flex-1">
                        <p className="text-sm font-semibold text-[#eef4ff]">
                          Instalação direta disponível neste dispositivo
                        </p>
                        <p className="mt-1 text-xs text-[#a9f5d2]">
                          Toque no botão abaixo para adicionar o TRACE/LAB à sua tela inicial sem passar pela loja de aplicativos.
                        </p>
                        <button
                          type="button"
                          onClick={handleNativePromptInsideModal}
                          className="mt-3 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#2d7be5] to-[#5e5cf6] px-4 py-2.5 text-xs font-semibold text-white shadow-md transition hover:brightness-110 cursor-pointer"
                        >
                          <Download className="h-4 w-4" aria-hidden="true" />
                          <span>Instalar agora no Android / Chrome</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-xl border border-[#385680]/40 bg-[#080f1c] p-4 space-y-3">
                    <p className="text-xs font-semibold text-[#eef4ff]">
                      Como instalar no Android (Chrome, Edge ou Samsung Internet):
                    </p>
                    <ol className="space-y-2.5 text-xs text-[#b9cbe4]">
                      <li className="flex items-start gap-2.5">
                        <span className="grid h-5 w-5 shrink-0 place-items-center rounded-md bg-[#132540] font-mono text-[11px] font-bold text-[#5ce8ed]">
                          1
                        </span>
                        <span>
                          Abra este endereço no navegador <strong>Chrome</strong> ou <strong>Edge</strong> no seu Android.
                        </span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <span className="grid h-5 w-5 shrink-0 place-items-center rounded-md bg-[#132540] font-mono text-[11px] font-bold text-[#5ce8ed]">
                          2
                        </span>
                        <span>
                          Toque no menu <strong>⋮</strong> (três pontos no canto superior direito).
                        </span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <span className="grid h-5 w-5 shrink-0 place-items-center rounded-md bg-[#132540] font-mono text-[11px] font-bold text-[#5ce8ed]">
                          3
                        </span>
                        <span>
                          Selecione <strong>Instalar aplicativo</strong> ou <strong>Adicionar à tela inicial</strong> e confirme.
                        </span>
                      </li>
                    </ol>
                  </div>
                )}
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                <div className="rounded-xl border border-[#385680]/40 bg-[#080f1c] p-4 space-y-3">
                  <p className="text-xs font-semibold text-[#eef4ff]">
                    Como instalar no iPhone ou iPad (iOS Safari):
                  </p>
                  <ol className="space-y-2.5 text-xs text-[#b9cbe4]">
                    <li className="flex items-start gap-2.5">
                      <span className="grid h-5 w-5 shrink-0 place-items-center rounded-md bg-[#132540] font-mono text-[11px] font-bold text-[#5ce8ed]">
                        1
                      </span>
                      <span>
                        Abra o TRACE/LAB diretamente no navegador <strong>Safari</strong> (navegadores embutidos como Instagram/WhatsApp não exibem a opção de instalação).
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <span className="grid h-5 w-5 shrink-0 place-items-center rounded-md bg-[#132540] font-mono text-[11px] font-bold text-[#5ce8ed]">
                        2
                      </span>
                      <span className="flex flex-wrap items-center gap-1">
                        Toque no botão <strong>Compartilhar</strong>{' '}
                        <Share
                          className="inline h-3.5 w-3.5 text-[#5ce8ed]"
                          aria-hidden="true"
                        />{' '}
                        na barra inferior ou superior do Safari.
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <span className="grid h-5 w-5 shrink-0 place-items-center rounded-md bg-[#132540] font-mono text-[11px] font-bold text-[#5ce8ed]">
                        3
                      </span>
                      <span className="flex flex-wrap items-center gap-1">
                        Role para baixo e toque em{' '}
                        <strong>Adicionar à Tela de Início</strong>{' '}
                        <PlusSquare
                          className="inline h-3.5 w-3.5 text-[#5ce8ed]"
                          aria-hidden="true"
                        />
                        , depois toque em <strong>Adicionar</strong>.
                      </span>
                    </li>
                  </ol>
                </div>
                <p className="flex items-center gap-1.5 text-[11px] text-[#8496b2]">
                  <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[#4ea1ff]" aria-hidden="true" />
                  <span>
                    Após instalado, o app abre em tela cheia (modo standalone) e funciona offline para arquivos locais.
                  </span>
                </p>
              </div>
            )}

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="min-h-[42px] rounded-xl border border-[#3a547a]/50 bg-[#142033] px-4 py-2 text-xs font-semibold text-[#d6e4f7] transition hover:border-[#5ce8ed]/45 hover:text-white cursor-pointer"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
