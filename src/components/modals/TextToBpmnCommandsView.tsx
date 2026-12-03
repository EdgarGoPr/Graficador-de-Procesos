import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Check,
  CircleStop,
  Copy,
  Cpu,
  FileText,
  GitBranch,
  GitFork,
  Hand,
  Layers,
  Play,
  Plus,
  Repeat,
  Search,
  ShieldCheck,
  Sliders,
  Sparkles,
  Timer,
  User
} from 'lucide-react';
import {
  COMMAND_CATEGORIES,
  TEXT_TO_BPMN_COMMANDS,
  TEXT_TO_BPMN_FULL_EXAMPLE_CLEAN,
  TEXT_TO_BPMN_FULL_EXAMPLE_MARKED,
  TEXT_TO_BPMN_GOLDEN_RULES,
  type CommandCategoryId,
  type TextToBpmnCommandItem
} from '../../services/textToBpmn';

interface TextToBpmnCommandsViewProps {
  onBack: () => void;
  onInsertTemplate: (template: string, commandTitle: string) => void;
  onLoadFullExample: (cleanExample: string) => void;
}

const PREFIX_META: Record<string, { icon: React.ElementType; color: string; badgeBg: string }> = {
  INI: { icon: Play, color: 'text-emerald-400', badgeBg: 'bg-emerald-500/15 border-emerald-500/35 text-emerald-400' },
  FIN: { icon: CircleStop, color: 'text-red-400', badgeBg: 'bg-red-500/15 border-red-500/35 text-red-400' },
  TSK: { icon: User, color: 'text-sky-400', badgeBg: 'bg-sky-500/15 border-sky-500/35 text-sky-400' },
  SRV: { icon: Cpu, color: 'text-cyan-400', badgeBg: 'bg-cyan-500/15 border-cyan-500/35 text-cyan-400' },
  MNL: { icon: Hand, color: 'text-amber-400', badgeBg: 'bg-amber-500/15 border-amber-500/35 text-amber-400' },
  GTW: { icon: GitBranch, color: 'text-yellow-400', badgeBg: 'bg-yellow-500/15 border-yellow-500/35 text-yellow-400' },
  PAR: { icon: GitFork, color: 'text-violet-400', badgeBg: 'bg-violet-500/15 border-violet-500/35 text-violet-400' },
  QCP: { icon: ShieldCheck, color: 'text-emerald-400', badgeBg: 'bg-emerald-500/15 border-emerald-500/35 text-emerald-400' },
  TMR: { icon: Timer, color: 'text-orange-400', badgeBg: 'bg-orange-500/15 border-orange-500/35 text-orange-400' },
  SUB: { icon: Layers, color: 'text-indigo-400', badgeBg: 'bg-indigo-500/15 border-indigo-500/35 text-indigo-400' },
  LOOP: { icon: Repeat, color: 'text-amber-400', badgeBg: 'bg-amber-500/15 border-amber-500/35 text-amber-400' },
  'SLA / IT': { icon: Sliders, color: 'text-sky-400', badgeBg: 'bg-sky-500/15 border-sky-500/35 text-sky-400' }
};

/** Resalta visualmente los marcadores `[campo]` en plantillas y `{valor}` en ejemplos. */
function renderHighlightedTokens(text: string, kind: 'template' | 'example'): React.ReactNode {
  const regex = kind === 'template' ? /(\[[^[\]]+\])/g : /(\{[^{}]+\})/g;
  const tokenClass =
    kind === 'template'
      ? 'inline-block px-1 py-0.2 rounded bg-amber-500/15 text-amber-400 border border-amber-500/35 font-semibold'
      : 'inline-block px-1 py-0.2 rounded bg-emerald-500/15 text-emerald-400 border border-emerald-500/35 font-semibold';

  return text.split('\n').map((line, lineIdx, arr) => (
    <React.Fragment key={lineIdx}>
      {line.split(regex).map((part, idx) =>
        part && regex.test(part) ? (
          <span key={idx} className={tokenClass}>
            {part}
          </span>
        ) : (
          <React.Fragment key={idx}>{part}</React.Fragment>
        )
      )}
      {lineIdx < arr.length - 1 && <br />}
    </React.Fragment>
  ));
}

function matchesQuery(item: TextToBpmnCommandItem, query: string): boolean {
  if (!query) return true;
  const q = query.toLowerCase();
  const haystack = [item.title, item.prefix, item.summary, item.template, item.altTemplate || '', item.example, item.tip, ...item.keywords]
    .join(' ')
    .toLowerCase();
  return haystack.includes(q);
}

export const TextToBpmnCommandsView: React.FC<TextToBpmnCommandsViewProps> = ({
  onBack,
  onInsertTemplate,
  onLoadFullExample
}) => {
  const [selectedCategory, setSelectedCategory] = useState<'all' | CommandCategoryId>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filteredCommands = useMemo(() => {
    const q = searchQuery.trim();
    return TEXT_TO_BPMN_COMMANDS.filter((item) => {
      if (selectedCategory !== 'all' && item.category !== selectedCategory) return false;
      return matchesQuery(item, q);
    });
  }, [selectedCategory, searchQuery]);

  const copyText = async (id: string, text: string) => {
    try {
      await navigator.clipboard?.writeText(text);
    } catch {
      // Fallback silencioso si el portapapeles no está disponible en el contexto actual.
    }
    setCopiedId(id);
    window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
  };

  return (
    <>
      <div className="ps-modal-body flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 max-md:!pb-4 select-text">
        {/* Leyenda de formatos + Reglas de oro */}
        <section
          aria-label="Convención de formatos y reglas de redacción"
          className="p-4 rounded-2xl bg-gradient-to-r from-sky-500/10 via-indigo-500/10 to-emerald-500/10 border border-sky-500/30 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-extrabold text-theme-text">
              <BookOpen className="w-4 h-4 text-sky-400 shrink-0" />
              <span>Cómo leer esta guía (compatible con Analizador local e IA Gemini)</span>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
              <span className="px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-400 border border-amber-500/35 font-semibold">
                [lo que debés completar]
              </span>
              <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-400 border border-emerald-500/35 font-semibold">
                {'{valor completado en el ejemplo}'}
              </span>
            </div>
          </div>

          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px] text-theme-text-muted leading-relaxed">
            {TEXT_TO_BPMN_GOLDEN_RULES.map((rule, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="text-[10px] font-mono font-bold text-sky-400 mt-0.5 shrink-0">{idx + 1}.</span>
                <span>{rule}</span>
              </li>
            ))}
          </ul>
        </section>

        {/* Buscador y filtros por categoría */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
          <div className="relative flex-1 min-w-0">
            <Search className="w-3.5 h-3.5 text-theme-text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar comando, verbo, sistema (ej. paralelo, bucle, SAP, SLA)..."
              aria-label="Buscar comandos de carga"
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-theme-surface-subtle border border-theme-border text-xs text-theme-text focus:border-theme-accent focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Categorías de comandos">
            <button
              type="button"
              role="tab"
              aria-selected={selectedCategory === 'all'}
              onClick={() => setSelectedCategory('all')}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                selectedCategory === 'all'
                  ? 'bg-theme-accent/20 border-theme-accent text-theme-accent'
                  : 'bg-theme-surface-subtle border-theme-border text-theme-text-muted hover:text-theme-text'
              }`}
            >
              Todos ({TEXT_TO_BPMN_COMMANDS.length})
            </button>
            {COMMAND_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={selectedCategory === cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                  selectedCategory === cat.id
                    ? 'bg-theme-accent/20 border-theme-accent text-theme-accent'
                    : 'bg-theme-surface-subtle border-theme-border text-theme-text-muted hover:text-theme-text'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        {/* Lista de comandos */}
        <section aria-label="Lista de comandos de carga" className="space-y-3">
          {filteredCommands.length === 0 ? (
            <div className="p-6 rounded-2xl bg-theme-surface-subtle border border-theme-border text-center text-xs text-theme-text-muted">
              No encontré comandos que coincidan con "{searchQuery}". Probá otra palabra clave o seleccioná "Todos".
            </div>
          ) : (
            filteredCommands.map((cmd) => {
              const meta = PREFIX_META[cmd.prefix] || {
                icon: FileText,
                color: 'text-theme-text-muted',
                badgeBg: 'bg-theme-surface border-theme-border text-theme-text'
              };
              const Icon = meta.icon;
              const isCopied = copiedId === cmd.id;

              return (
                <article
                  key={cmd.id}
                  className="p-3.5 sm:p-4 rounded-2xl bg-theme-surface-subtle border border-theme-border space-y-2.5"
                >
                  {/* Encabezado de tarjeta */}
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span className="text-[11px] font-mono font-bold text-theme-text-muted mt-0.5 shrink-0 w-5 text-right">
                        {cmd.order}.
                      </span>
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-mono font-bold ${meta.badgeBg}`}>
                            <Icon className="w-3 h-3 shrink-0" />
                            {cmd.prefix}
                          </span>
                          <h3 className="text-xs font-extrabold text-theme-text">{cmd.title}</h3>
                        </div>
                        <p className="text-[11px] text-theme-text-muted leading-relaxed">{cmd.summary}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => copyText(cmd.id, cmd.template)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-theme-surface hover:bg-theme-surface-hover border border-theme-border text-[11px] font-semibold text-theme-text cursor-pointer"
                        title="Copiar plantilla al portapapeles"
                      >
                        {isCopied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3 text-theme-text-muted" />}
                        <span>{isCopied ? 'Copiado' : 'Copiar'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onInsertTemplate(cmd.template, cmd.title)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/35 text-[11px] font-bold text-sky-400 cursor-pointer"
                        title="Insertar esta plantilla al final del editor"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Insertar plantilla</span>
                      </button>
                    </div>
                  </div>

                  {/* Formato [ ] y Ejemplo { } */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
                    <div className="p-2.5 rounded-xl bg-theme-surface border border-theme-border space-y-1">
                      <div className="text-[10px] font-mono font-bold uppercase text-amber-400">Formato — completá los [ ]</div>
                      <p className="text-[11px] font-mono text-theme-text leading-relaxed break-words">
                        {renderHighlightedTokens(cmd.template, 'template')}
                      </p>
                      {cmd.altTemplate && (
                        <p className="text-[11px] font-mono text-theme-text-muted leading-relaxed break-words pt-1 border-t border-theme-border/60">
                          <span className="text-[10px] uppercase font-bold mr-1.5">Alternativa:</span>
                          {renderHighlightedTokens(cmd.altTemplate, 'template')}
                        </p>
                      )}
                    </div>

                    <div className="p-2.5 rounded-xl bg-theme-surface border border-theme-border space-y-1">
                      <div className="text-[10px] font-mono font-bold uppercase text-emerald-400">Ejemplo — valores entre {'{ }'}</div>
                      <p className="text-[11px] font-mono text-theme-text leading-relaxed break-words">
                        {renderHighlightedTokens(cmd.example, 'example')}
                      </p>
                    </div>
                  </div>

                  {/* Palabras clave y nota */}
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    <span className="text-[10px] font-mono font-bold uppercase text-theme-text-muted mr-0.5">Reconoce:</span>
                    {cmd.keywords.map((kw) => (
                      <span
                        key={kw}
                        className="px-1.5 py-0.5 rounded bg-theme-surface border border-theme-border text-[10px] font-mono text-theme-text-muted"
                      >
                        {kw}
                      </span>
                    ))}
                  </div>
                  <p className="text-[11px] text-theme-text-muted/90 italic">{cmd.tip}</p>
                </article>
              );
            })
          )}
        </section>

        {/* Ejemplo práctico integrador */}
        <section
          aria-label="Ejemplo práctico integrador"
          className="p-4 rounded-2xl bg-theme-surface-subtle border border-emerald-500/35 space-y-3"
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2 text-xs font-extrabold text-theme-text">
                <Sparkles className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Ejemplo práctico integrador (todos los comandos aplicados)</span>
              </div>
              <p className="text-[11px] text-theme-text-muted">
                Las partes completadas figuran entre {'{ }'}. Al copiarlo o cargarlo en el editor, las llaves se quitan automáticamente para analizarlo sin advertencias.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => copyText('full-example', TEXT_TO_BPMN_FULL_EXAMPLE_CLEAN)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-theme-surface hover:bg-theme-surface-hover border border-theme-border text-xs font-semibold text-theme-text cursor-pointer"
              >
                {copiedId === 'full-example' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedId === 'full-example' ? 'Copiado sin llaves' : 'Copiar ejemplo'}</span>
              </button>
              <button
                type="button"
                onClick={() => onLoadFullExample(TEXT_TO_BPMN_FULL_EXAMPLE_CLEAN)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500 hover:brightness-110 text-white text-xs font-bold shadow-lg shadow-emerald-500/20 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Cargar ejemplo en el editor</span>
              </button>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-theme-surface border border-theme-border font-mono text-[11px] text-theme-text leading-relaxed overflow-x-auto break-words">
            {renderHighlightedTokens(TEXT_TO_BPMN_FULL_EXAMPLE_MARKED, 'example')}
          </div>
        </section>
      </div>

      {/* Footer fijo */}
      <div className="ps-modal-footer px-4 sm:px-6 py-3 border-t border-theme-border bg-theme-surface-subtle flex flex-wrap items-center justify-between gap-2 shrink-0">
        <button
          type="button"
          onClick={onBack}
          className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-theme-surface hover:bg-theme-surface-hover border border-theme-border text-xs font-bold text-theme-text cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Volver al editor</span>
        </button>
        <span className="text-[11px] text-theme-text-muted">
          {filteredCommands.length} de {TEXT_TO_BPMN_COMMANDS.length} comandos visibles · Tu texto en el editor se conserva intacto.
        </span>
      </div>
    </>
  );
};
