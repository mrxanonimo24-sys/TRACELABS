import React, {useEffect, useRef} from 'react';
import type {DiagLevel} from '../services/googleDrive';

export interface DiagEntry {
  id: number;
  time: string;
  level: DiagLevel;
  message: string;
}

interface DiagnosticConsoleProps {
  entries: DiagEntry[];
  onClear: () => void;
}

const LEVEL_COLORS: Record<DiagLevel, string> = {
  info: 'text-[#9cb2d1]',
  ok: 'text-[#5be3a8]',
  warn: 'text-[#ffc66d]',
  err: 'text-[#ff7b7b]',
};

export const DiagnosticConsole: React.FC<DiagnosticConsoleProps> = ({
  entries,
  onClear,
}) => {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [entries]);

  return (
    <div
      ref={scrollRef}
      aria-live="polite"
      className="mt-3 max-h-[155px] overflow-y-auto rounded-xl border border-[#385680]/45 bg-[#050911]/95 px-3 py-2.5 font-mono text-[11px]"
    >
      <div className="mb-1.5 flex items-center justify-between gap-2 border-b border-[#385680]/30 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-[#5ce8ed]">
        <span>Diagnóstico de leitura</span>
        <button
          type="button"
          onClick={onClear}
          className="rounded-md border border-[#4ea1ff]/35 bg-[#14233a] px-2 py-0.5 font-mono text-[10.5px] font-medium normal-case tracking-normal text-[#9ecaff] transition hover:border-[#5ce8ed] hover:text-white cursor-pointer"
        >
          Limpar log
        </button>
      </div>
      <div className="space-y-0.5">
        {entries.map((entry) => (
          <div
            key={entry.id}
            className={`break-words leading-relaxed ${LEVEL_COLORS[entry.level]}`}
          >
            [{entry.time}] {entry.message}
          </div>
        ))}
      </div>
    </div>
  );
};
