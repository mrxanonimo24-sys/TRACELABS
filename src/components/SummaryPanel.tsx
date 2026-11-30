import React, {useEffect, useRef, useState} from 'react';
import {formatBytes, type TriageStats} from '../utils/triageParser';

interface SummaryPanelProps {
  stats: TriageStats;
  fileName: string;
  fileSize: number;
  sourceLabel: string;
  isDriveSource: boolean;
  hasLoadedFile: boolean;
}

function AnimatedCounter({value}: {value: number}) {
  const [display, setDisplay] = useState(value);
  const prevRef = useRef(value);

  useEffect(() => {
    const start = prevRef.current;
    prevRef.current = value;
    if (start === value) {
      setDisplay(value);
      return;
    }

    const duration = 450;
    const startTime = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      const elapsed = Math.min((now - startTime) / duration, 1);
      const ease = 1 - Math.pow(1 - elapsed, 3);
      setDisplay(Math.round(start + (value - start) * ease));
      if (elapsed < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        setDisplay(value);
      }
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);

  return <>{display.toLocaleString('pt-BR')}</>;
}

export const SummaryPanel: React.FC<SummaryPanelProps> = ({
  stats,
  fileName,
  fileSize,
  sourceLabel,
  isDriveSource,
  hasLoadedFile,
}) => {
  return (
    <div className="flex flex-col rounded-2xl border border-[#385680]/30 bg-[#0e1523]/92 p-5 sm:p-6 shadow-[0_20px_60px_rgba(0,0,0,0.45)]">
      <div>
        <h2 className="text-[16.5px] font-bold tracking-tight text-[#eef4ff]">
          Resumo da análise
        </h2>
        <p className="mt-1 mb-4 text-[13px] text-[#8496b2]">
          Métricas estruturais do arquivo carregado
        </p>

        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl border border-[#385680]/30 bg-[#090f1a]/85 p-4 transition hover:border-[#5ce8ed]/40">
            <b
              data-testid="stat-total"
              className="block font-mono text-[27px] font-bold tracking-tight text-white tabular-nums"
            >
              <AnimatedCounter value={stats.totalLines} />
            </b>
            <span className="mt-0.5 block text-[11px] font-semibold uppercase tracking-wider text-[#8496b2]">
              Linhas lidas
            </span>
          </div>

          <div className="rounded-xl border border-[#385680]/30 bg-[#090f1a]/85 p-4 transition hover:border-[#5ce8ed]/40">
            <b
              data-testid="stat-valid"
              className="block font-mono text-[27px] font-bold tracking-tight text-[#5ce8ed] tabular-nums"
            >
              <AnimatedCounter value={stats.valid} />
            </b>
            <span className="mt-0.5 block text-[11px] font-semibold uppercase tracking-wider text-[#8496b2]">
              Registros reconhecidos
            </span>
          </div>

          <div className="rounded-xl border border-[#385680]/30 bg-[#090f1a]/85 p-4 transition hover:border-[#5ce8ed]/40">
            <b
              data-testid="stat-ignored"
              className="block font-mono text-[27px] font-bold tracking-tight text-white tabular-nums"
            >
              <AnimatedCounter value={stats.ignored} />
            </b>
            <span className="mt-0.5 block text-[11px] font-semibold uppercase tracking-wider text-[#8496b2]">
              Linhas ignoradas
            </span>
          </div>

          <div className="rounded-xl border border-[#385680]/30 bg-[#090f1a]/85 p-4 transition hover:border-[#5ce8ed]/40">
            <b
              data-testid="stat-services"
              className="block font-mono text-[27px] font-bold tracking-tight text-white tabular-nums"
            >
              <AnimatedCounter value={stats.distinctServices} />
            </b>
            <span className="mt-0.5 block text-[11px] font-semibold uppercase tracking-wider text-[#8496b2]">
              Serviços distintos
            </span>
          </div>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between gap-2 rounded-xl border border-[#385680]/30 bg-[#080e18]/90 px-3.5 py-2.5 font-mono text-xs text-[#8496b2]">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          {hasLoadedFile && (
            <span
              className={`inline-flex shrink-0 items-center rounded-md border px-2 py-0.5 text-[10.5px] font-bold ${
                isDriveSource
                  ? 'border-[#4ea1ff]/45 bg-[#142a44] text-[#8cc5ff]'
                  : 'border-[#5ce8ed]/35 bg-[#10243a] text-[#5ce8ed]'
              }`}
            >
              {sourceLabel}
            </span>
          )}
          <span className="truncate text-[#dbe8fc]" title={fileName || 'Nenhum arquivo carregado.'}>
            {hasLoadedFile ? fileName : 'Nenhum arquivo carregado.'}
          </span>
        </div>
        {hasLoadedFile && (
          <span className="shrink-0 font-semibold text-[#5ce8ed]">
            {formatBytes(fileSize)}
          </span>
        )}
      </div>
    </div>
  );
};
