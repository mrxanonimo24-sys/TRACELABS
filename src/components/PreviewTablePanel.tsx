import React from 'react';
import {Eye, EyeOff, Search, X} from 'lucide-react';
import {
  maskPassword,
  maskUser,
  splitHighlightSegments,
  type SearchScope,
  type TriageRecord,
} from '../utils/triageParser';

interface PreviewTablePanelProps {
  records: TriageRecord[];
  filteredRecords: TriageRecord[];
  serviceCounts: [string, number][];
  query: string;
  scope: SearchScope;
  visibleLimit: number;
  revealAll: boolean;
  revealedIds: Set<number>;
  searchInputRef: React.RefObject<HTMLInputElement | null>;
  onQueryChange: (q: string) => void;
  onScopeChange: (scope: SearchScope) => void;
  onToggleRevealAll: () => void;
  onToggleRowReveal: (id: number) => void;
  onSelectServiceChip: (service: string) => void;
  onLoadMore: () => void;
  onShowAll: () => void;
}

function HighlightedText({text, query}: {text: string; query: string}) {
  const segments = splitHighlightSegments(text, query);
  return (
    <>
      {segments.map((seg, i) =>
        seg.match ? (
          <mark
            key={i}
            className="rounded bg-[#5ce8ed]/22 px-0.5 font-semibold text-[#9efaff] border-b-[1.5px] border-[#5ce8ed]"
          >
            {seg.text}
          </mark>
        ) : (
          <React.Fragment key={i}>{seg.text}</React.Fragment>
        )
      )}
    </>
  );
}

export const PreviewTablePanel: React.FC<PreviewTablePanelProps> = ({
  records,
  filteredRecords,
  serviceCounts,
  query,
  scope,
  visibleLimit,
  revealAll,
  revealedIds,
  searchInputRef,
  onQueryChange,
  onScopeChange,
  onToggleRevealAll,
  onToggleRowReveal,
  onSelectServiceChip,
  onLoadMore,
  onShowAll,
}) => {
  const trimmedQuery = query.trim();
  const slice = filteredRecords.slice(0, visibleLimit);
  const maxChipCount = serviceCounts[0]?.[1] || 1;

  const countLabel =
    records.length === 0
      ? '0 registros'
      : trimmedQuery
        ? `${slice.length.toLocaleString('pt-BR')} de ${filteredRecords.length.toLocaleString('pt-BR')} correspondências`
        : `${slice.length.toLocaleString('pt-BR')} de ${records.length.toLocaleString('pt-BR')} registros`;

  return (
    <section className="mt-5 rounded-2xl border border-[#385680]/30 bg-[#0e1523]/92 p-5 sm:p-6 shadow-[0_20px_60px_rgba(0,0,0,0.45)]">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-[16.5px] font-bold tracking-tight text-[#eef4ff]">
            Prévia protegida
          </h2>
          <span
            data-testid="preview-count"
            className="font-mono text-xs font-semibold text-[#5ce8ed]"
          >
            {countLabel}
          </span>
        </div>

        <button
          type="button"
          onClick={onToggleRevealAll}
          disabled={records.length === 0}
          className="inline-flex min-h-[38px] items-center gap-2 whitespace-nowrap rounded-lg border border-[#ffc66d]/35 bg-[#241c11]/85 px-3 py-1.5 text-xs font-semibold text-[#f5d396] transition hover:border-[#ffc66d] hover:bg-[#322717] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
        >
          {revealAll ? (
            <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          <span>{revealAll ? 'Ocultar campos' : 'Revelar campos'}</span>
        </button>
      </div>

      {/* Search toolbar */}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative flex min-w-[260px] flex-1 items-center">
          <Search
            className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#8496b2]"
            aria-hidden="true"
          />
          <input
            ref={searchInputRef}
            type="text"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="Pesquisar por serviço, domínio ou usuário..."
            aria-label="Pesquisar registros"
            autoComplete="off"
            spellCheck={false}
            className="min-h-[44px] w-full rounded-xl border border-[#385680]/45 bg-[#070c15]/95 py-2.5 pr-24 pl-10 text-[13.5px] text-[#eef4ff] placeholder:text-[#627591] focus:border-[#5ce8ed] focus:bg-[#0b1322] focus:outline-none focus:ring-2 focus:ring-[#5ce8ed]/20"
          />
          <div className="absolute right-2.5 flex items-center gap-1.5">
            {query.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  onQueryChange('');
                  searchInputRef.current?.focus();
                }}
                aria-label="Limpar pesquisa"
                title="Limpar pesquisa (Esc)"
                className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-[#5ce8ed]/30 bg-[#19283e] text-[#cbe0fa] transition hover:bg-[#5ce8ed] hover:text-[#05080f] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
            <span className="hidden rounded border border-[#385680]/45 bg-[#101a2b] px-1.5 py-0.5 font-mono text-[10.5px] text-[#7c91b0] sm:inline-block">
              Ctrl+K
            </span>
          </div>
        </div>

        <div
          role="group"
          aria-label="Escopo da pesquisa"
          className="inline-flex rounded-xl border border-[#385680]/40 bg-[#070c15]/90 p-1"
        >
          {(
            [
              {id: 'all', label: 'Todos'},
              {id: 'service', label: 'Serviço'},
              {id: 'user', label: 'Usuário'},
            ] as const
          ).map((item) => {
            const active = scope === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onScopeChange(item.id)}
                className={`min-h-[34px] whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  active
                    ? 'border border-[#5ce8ed]/40 bg-gradient-to-br from-[#2d7be5]/35 to-[#5ce8ed]/20 text-white shadow-sm'
                    : 'text-[#8496b2] hover:text-[#eef4ff]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Top services filter buttons */}
      {serviceCounts.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-[#385680]/30 bg-[#080e18]/80 px-3.5 py-2.5">
          <span className="mr-1 font-mono text-[10.5px] font-bold uppercase tracking-wider text-[#8496b2]">
            Principais serviços:
          </span>
          <div className="flex flex-wrap gap-2">
            {serviceCounts.map(([srv, count]) => {
              const isActive =
                trimmedQuery.toLowerCase() === srv && scope === 'service';
              const pct = Math.max(12, Math.round((count / maxChipCount) * 100));
              return (
                <button
                  key={srv}
                  type="button"
                  onClick={() => onSelectServiceChip(srv)}
                  className={`relative inline-flex items-center gap-2 overflow-hidden rounded-full border px-3 py-1 font-mono text-[11.5px] transition cursor-pointer ${
                    isActive
                      ? 'border-[#5ce8ed] bg-[#14304c] text-white shadow-[0_0_15px_rgba(92,232,237,0.22)]'
                      : 'border-[#385680]/45 bg-[#101b2d] text-[#d6e6fa] hover:border-[#4ea1ff]'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 left-0 bg-gradient-to-r from-[#4ea1ff]/20 to-[#5ce8ed]/10"
                    style={{width: `${pct}%`}}
                  />
                  <span className="relative z-10">{srv}</span>
                  <b className="relative z-10 rounded-full bg-[#070d18]/85 px-1.5 py-0.5 text-[10.5px] text-[#5ce8ed]">
                    {count.toLocaleString('pt-BR')}
                  </b>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Results table */}
      <div className="overflow-x-auto rounded-xl border border-[#385680]/30 bg-[#070c15]/90">
        <table className="w-full min-w-[640px] border-collapse text-left">
          <thead>
            <tr className="border-b border-[#243652]/60 bg-[#0b121f]/95 text-[10.5px] font-bold uppercase tracking-wider text-[#8496b2]">
              <th className="w-16 px-4 py-3">#</th>
              <th className="px-4 py-3">Serviço / Origem</th>
              <th className="px-4 py-3">Usuário</th>
              <th className="px-4 py-3">Senha</th>
              <th className="w-28 px-4 py-3">Ação</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#243652]/45 font-mono text-[12.5px] text-[#e1ecfc]">
            {records.length === 0 ? (
              <tr>
                <td
                  colSpan={5}
                  className="px-5 py-10 text-center font-sans text-[13px] text-[#8496b2]"
                >
                  Selecione um arquivo{' '}
                  <code className="rounded bg-[#122034] px-1.5 py-0.5 font-mono text-[#5ce8ed]">
                    .txt
                  </code>{' '}
                  do Google Drive acima, importe um arquivo local ou clique em{' '}
                  <strong className="text-[#eef4ff]">Carregar exemplo</strong>{' '}
                  para iniciar.
                </td>
              </tr>
            ) : filteredRecords.length === 0 ? (
              <tr>
                <td
                  colSpan={5}
                  className="px-5 py-10 text-center font-sans text-[13px] text-[#8496b2]"
                >
                  Nenhum registro encontrado para{' '}
                  <code className="rounded bg-[#122034] px-1.5 py-0.5 font-mono text-[#5ce8ed]">
                    {trimmedQuery}
                  </code>{' '}
                  no escopo selecionado.
                </td>
              </tr>
            ) : (
              slice.map((r) => {
                const isRevealed = revealAll || revealedIds.has(r.id);
                const userDisplay = isRevealed ? r.user : maskUser(r.user);
                const passDisplay = isRevealed ? r.pass : maskPassword(r.pass);
                return (
                  <tr
                    key={r.id}
                    className="transition-colors hover:bg-[#16253d]/55"
                  >
                    <td className="px-4 py-3 text-[#637794] tabular-nums">
                      {r.id}
                    </td>
                    <td className="px-4 py-3">
                      {scope === 'all' || scope === 'service' ? (
                        <HighlightedText text={r.service} query={trimmedQuery} />
                      ) : (
                        r.service
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={
                          isRevealed
                            ? 'rounded border border-[#ffc66d]/35 bg-[#2a2010]/85 px-1.5 py-0.5 text-[#ffc66d]'
                            : 'tracking-wider text-[#7c90ad] select-none'
                        }
                      >
                        {scope === 'all' || scope === 'user' ? (
                          <HighlightedText
                            text={userDisplay}
                            query={trimmedQuery}
                          />
                        ) : (
                          userDisplay
                        )}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={
                          isRevealed
                            ? 'rounded border border-[#ffc66d]/35 bg-[#2a2010]/85 px-1.5 py-0.5 text-[#ffc66d]'
                            : 'tracking-wider text-[#7c90ad] select-none'
                        }
                      >
                        {passDisplay}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => onToggleRowReveal(r.id)}
                        aria-label={`${isRevealed ? 'Ocultar' : 'Revelar'} registro ${r.id}`}
                        className="rounded-md border border-[#385680]/45 bg-[#121e31] px-2.5 py-1 font-sans text-[11px] font-semibold text-[#a4b9d6] transition hover:border-[#5ce8ed] hover:bg-[#192d48] hover:text-white cursor-pointer"
                      >
                        {isRevealed ? 'Ocultar' : 'Revelar'}
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {filteredRecords.length > slice.length && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#385680]/30 pt-3">
          <span className="font-mono text-xs text-[#8496b2]">
            Exibindo {slice.length.toLocaleString('pt-BR')} de{' '}
            {filteredRecords.length.toLocaleString('pt-BR')} registros
          </span>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onLoadMore}
              className="rounded-lg border border-[#3a547a]/50 bg-[#142033] px-3 py-1.5 text-xs font-semibold text-[#d6e4f7] transition hover:border-[#5ce8ed]/45 hover:text-white cursor-pointer"
            >
              Carregar mais (+50)
            </button>
            <button
              type="button"
              onClick={onShowAll}
              className="rounded-lg border border-[#3a547a]/50 bg-[#142033] px-3 py-1.5 text-xs font-semibold text-[#d6e4f7] transition hover:border-[#5ce8ed]/45 hover:text-white cursor-pointer"
            >
              Mostrar todos
            </button>
          </div>
        </div>
      )}
    </section>
  );
};
