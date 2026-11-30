import React, {useRef, useState} from 'react';
import {Upload} from 'lucide-react';

interface LocalUploadPanelProps {
  onFileSelected: (file: File) => void;
  progressActive: boolean;
  progressWidth: number;
}

export const LocalUploadPanel: React.FC<LocalUploadPanelProps> = ({
  onFileSelected,
  progressActive,
  progressWidth,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onFileSelected(file);
    }
    e.target.value = '';
  };

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label="Área para soltar ou selecionar arquivo local"
      onClick={(e) => {
        const target = e.target as HTMLElement;
        if (target.tagName !== 'LABEL' && target.tagName !== 'INPUT') {
          inputRef.current?.click();
        }
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          inputRef.current?.click();
        }
      }}
      onDragEnter={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={(e) => {
        e.preventDefault();
        setIsDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        const file = e.dataTransfer.files?.[0];
        if (file) {
          onFileSelected(file);
        }
      }}
      className={`group relative cursor-pointer overflow-hidden rounded-2xl border-[1.5px] px-4 py-7 text-center transition-all duration-200 ${
        isDragging
          ? 'scale-[1.01] border-solid border-[#5ce8ed] bg-[#10273a]/90 shadow-[0_0_35px_rgba(92,232,237,0.22)]'
          : 'border-dashed border-[#4ea1ff]/40 bg-[#080f1c]/70 hover:border-[#4ea1ff] hover:bg-[#0d192d]/85'
      }`}
    >
      <div className="mx-auto grid h-11 w-11 place-items-center rounded-xl border border-[#4ea1ff]/35 bg-gradient-to-br from-[#132540] to-[#0d192c] text-[#5ce8ed] shadow-lg transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:border-[#5ce8ed]">
        <Upload className="h-5 w-5" aria-hidden="true" />
      </div>

      <strong className="mt-3 block text-[14.5px] font-semibold text-[#f4f8ff]">
        Arraste seu arquivo até aqui
      </strong>
      <small className="mt-1 block text-xs text-[#8496b2]">
        ou clique para escolher qualquer arquivo de texto (
        <code className="font-mono text-[#b7d4ff]">.txt</code>,{' '}
        <code className="font-mono text-[#b7d4ff]">.log</code>,{' '}
        <code className="font-mono text-[#b7d4ff]">.csv</code>,{' '}
        <code className="font-mono text-[#b7d4ff]">.tsv</code> ou sem extensão)
      </small>

      <label
        htmlFor="local-triage-file"
        className="mt-3.5 inline-flex min-h-[40px] cursor-pointer items-center justify-center rounded-xl bg-gradient-to-r from-[#2d7be5] to-[#5e5cf6] px-4 py-2 text-xs font-semibold text-white shadow-[0_4px_16px_rgba(52,127,224,0.28)] transition hover:brightness-110"
      >
        Selecionar arquivo
      </label>
      <input
        ref={inputRef}
        id="local-triage-file"
        type="file"
        className="hidden"
        onChange={handleFileChange}
      />

      <div
        className={`mt-3.5 h-[3px] w-full overflow-hidden rounded-full bg-white/5 transition-opacity duration-200 ${
          progressActive ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <div
          className="h-full rounded-full bg-gradient-to-r from-[#4ea1ff] via-[#5ce8ed] to-[#5be3a8] shadow-[0_0_12px_#5ce8ed] transition-all duration-300"
          style={{width: `${progressWidth}%`}}
        />
      </div>
    </div>
  );
};
