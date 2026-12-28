import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type React from 'react';
import {
  computeAdaptiveLineClamps,
  computeSingleBlockMaxLines,
  type AdaptiveLineClampResult
} from '../utils/adaptiveLineClamp';
import { useExportOpenSubProcess, useIsExportRender } from '../components/export/ExportRenderContext';

function parseLineHeightPx(el: HTMLElement | null, fallbackRatio: number): number {
  if (!el || typeof window === 'undefined') return 16;
  const cs = window.getComputedStyle(el);
  const lh = parseFloat(cs.lineHeight);
  if (Number.isFinite(lh) && lh > 0) return lh;
  const fs = parseFloat(cs.fontSize);
  return Number.isFinite(fs) && fs > 0 ? fs * fallbackRatio : 16;
}

/**
 * Mide la altura natural de un elemento exclusivamente en píxeles CSS locales (offsetHeight / scrollHeight),
 * completamente inmune al `transform: scale(zoom)` del viewport de React Flow (PST-206).
 */
function measureLocalNaturalHeightPx(el: HTMLElement): number {
  return Math.max(el.offsetHeight, el.scrollHeight);
}

/**
 * Busca la mayor porción de `fullText` + "..." cuyo alto local no supere `maxHeightPx`.
 * Solo se usa en exportación estática (ExportStage -> PNG/PDF), donde SVG `<foreignObject>` de
 * html-to-image puede omitir el carácter sintético de `-webkit-line-clamp` (PST-206).
 */
function fitTextWithLiteralEllipsis(
  el: HTMLElement,
  fullText: string,
  maxLines: number,
  lineHeightPx: number
): string {
  const clean = fullText.trim();
  if (!clean || maxLines <= 0) return '';
  const maxHeightPx = maxLines * lineHeightPx + 1.5;

  const original = el.textContent;
  el.textContent = clean;
  if (el.offsetHeight <= maxHeightPx) {
    el.textContent = original;
    return clean;
  }

  let lo = 1;
  let hi = clean.length;
  let best = '...';
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    let slice = clean.slice(0, mid).trimEnd();
    // Evitar partir palabras al medio cuando haya un espacio cercano
    const lastSpace = slice.lastIndexOf(' ');
    if (lastSpace > Math.floor(slice.length * 0.6)) {
      slice = slice.slice(0, lastSpace).trimEnd();
    }
    const candidate = `${slice}...`;
    el.textContent = candidate;
    if (el.offsetHeight <= maxHeightPx) {
      best = candidate;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  el.textContent = original;
  return best;
}

export function getLineClampStyle(
  maxLines: number | null | undefined,
  extra?: React.CSSProperties
): React.CSSProperties | undefined {
  if (maxLines === null || maxLines === undefined) return extra;
  if (maxLines <= 0) {
    return { ...extra, display: 'none' };
  }
  return {
    ...extra,
    display: '-webkit-box',
    WebkitBoxOrient: 'vertical',
    WebkitLineClamp: maxLines,
    overflow: 'hidden',
    textOverflow: 'ellipsis'
  };
}

/**
 * Mide título + descripción en px CSS locales (inmune al zoom de React Flow) y los recorta por líneas
 * completas con `...` únicamente cuando la tarjeta tiene alto explícito (`hasExplicitHeight`).
 * Las tarjetas de alto automático muestran todo el texto sin realimentación de alto (PST-206).
 */
export function useAdaptiveNodeTextClamp(
  deps: ReadonlyArray<unknown>,
  hasExplicitHeight: boolean,
  texts?: { title?: string; description?: string }
) {
  const containerRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const descRef = useRef<HTMLParagraphElement>(null);
  const isExportRender = useIsExportRender();
  const exportOpenSubProcess = useExportOpenSubProcess();
  const isStaticImageExport = isExportRender && !exportOpenSubProcess;

  const [clamps, setClamps] = useState<AdaptiveLineClampResult>({
    titleMaxLines: null,
    descMaxLines: null
  });
  const [exportTexts, setExportTexts] = useState<{ title: string | null; description: string | null }>({
    title: null,
    description: null
  });

  const titleText = texts?.title ?? '';
  const descText = texts?.description ?? '';

  const measure = useCallback(
    (overrideContainerHeightPx?: number) => {
      if (!hasExplicitHeight) {
        setClamps((prev) =>
          prev.titleMaxLines === null && prev.descMaxLines === null
            ? prev
            : { titleMaxLines: null, descMaxLines: null }
        );
        setExportTexts((prev) =>
          prev.title === null && prev.description === null ? prev : { title: null, description: null }
        );
        return;
      }

      const container = containerRef.current;
      const titleEl = titleRef.current;
      if (!container || !titleEl) return;

      const availableHeightPx =
        typeof overrideContainerHeightPx === 'number' && overrideContainerHeightPx > 0
          ? overrideContainerHeightPx
          : container.clientHeight;
      if (availableHeightPx <= 0) return;

      const descEl = descRef.current;
      const prevTitleStyle = {
        display: titleEl.style.display,
        clamp: titleEl.style.webkitLineClamp,
        orient: titleEl.style.webkitBoxOrient,
        overflow: titleEl.style.overflow
      };
      const prevDescStyle = descEl
        ? {
            display: descEl.style.display,
            clamp: descEl.style.webkitLineClamp,
            orient: descEl.style.webkitBoxOrient,
            overflow: descEl.style.overflow
          }
        : null;
      const prevTitleTextContent = titleEl.textContent;
      const prevDescTextContent = descEl?.textContent ?? null;

      // Medir altura natural real sin truncamiento previo y en px CSS locales (inmune al zoom)
      titleEl.style.display = 'block';
      titleEl.style.webkitLineClamp = 'unset';
      titleEl.style.webkitBoxOrient = 'initial';
      titleEl.style.overflow = 'visible';
      if (isStaticImageExport && titleText) titleEl.textContent = titleText;

      if (descEl) {
        descEl.style.display = 'block';
        descEl.style.webkitLineClamp = 'unset';
        descEl.style.webkitBoxOrient = 'initial';
        descEl.style.overflow = 'visible';
        if (isStaticImageExport && descText) descEl.textContent = descText;
      }

      const titleNaturalHeightPx = measureLocalNaturalHeightPx(titleEl);
      const titleLineHeightPx = parseLineHeightPx(titleEl, 1.375);
      const titleMb = parseFloat(window.getComputedStyle(titleEl).marginBottom) || 0;
      const descNaturalHeightPx = descEl ? measureLocalNaturalHeightPx(descEl) : 0;
      const descLineHeightPx = parseLineHeightPx(descEl, 1.625);

      const next = computeAdaptiveLineClamps({
        availableHeightPx,
        titleNaturalHeightPx,
        titleLineHeightPx,
        descNaturalHeightPx,
        descLineHeightPx,
        hasDescription: Boolean(descEl),
        titleBottomGapPx: titleMb,
        hasExplicitHeight
      });

      let nextExportTitle: string | null = null;
      let nextExportDesc: string | null = null;
      if (isStaticImageExport) {
        if (next.titleMaxLines !== null && next.titleMaxLines > 0 && titleText) {
          const fitted = fitTextWithLiteralEllipsis(titleEl, titleText, next.titleMaxLines, titleLineHeightPx);
          nextExportTitle = fitted !== titleText ? fitted : null;
        }
        if (descEl && next.descMaxLines !== null && next.descMaxLines > 0 && descText) {
          const fitted = fitTextWithLiteralEllipsis(descEl, descText, next.descMaxLines, descLineHeightPx);
          nextExportDesc = fitted !== descText ? fitted : null;
        }
      }

      if (isStaticImageExport && titleText) titleEl.textContent = prevTitleTextContent;
      if (isStaticImageExport && descEl && prevDescTextContent !== null) descEl.textContent = prevDescTextContent;

      // Restaurar estilos inline previos antes de pintar
      titleEl.style.display = prevTitleStyle.display;
      titleEl.style.webkitLineClamp = prevTitleStyle.clamp;
      titleEl.style.webkitBoxOrient = prevTitleStyle.orient;
      titleEl.style.overflow = prevTitleStyle.overflow;
      if (descEl && prevDescStyle) {
        descEl.style.display = prevDescStyle.display;
        descEl.style.webkitLineClamp = prevDescStyle.clamp;
        descEl.style.webkitBoxOrient = prevDescStyle.orient;
        descEl.style.overflow = prevDescStyle.overflow;
      }

      setClamps((prev) =>
        prev.titleMaxLines === next.titleMaxLines && prev.descMaxLines === next.descMaxLines
          ? prev
          : next
      );
      setExportTexts((prev) =>
        prev.title === nextExportTitle && prev.description === nextExportDesc
          ? prev
          : { title: nextExportTitle, description: nextExportDesc }
      );
    },
    [hasExplicitHeight, isStaticImageExport, titleText, descText]
  );

  useLayoutEffect(() => {
    measure();
    const raf = window.requestAnimationFrame(() => measure());
    const container = containerRef.current;
    if (!hasExplicitHeight || !container || typeof ResizeObserver === 'undefined') {
      return () => window.cancelAnimationFrame(raf);
    }
    const ro = new ResizeObserver(() => {
      // Medir siempre con container.clientHeight para coincidir 1:1 en carga inicial y al volver de subprocesos
      measure();
    });
    ro.observe(container);
    return () => {
      window.cancelAnimationFrame(raf);
      ro.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [measure, hasExplicitHeight, ...deps]);

  useEffect(() => {
    if (!hasExplicitHeight || typeof document === 'undefined' || !document.fonts?.ready) return;
    let cancelled = false;
    let rafId = 0;
    const scheduleMeasure = () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(() => {
        if (!cancelled) measure();
      });
    };
    void document.fonts.ready.then(() => {
      if (!cancelled) scheduleMeasure();
    });
    const fonts = document.fonts as FontFaceSet & {
      addEventListener?: (type: string, listener: EventListener) => void;
      removeEventListener?: (type: string, listener: EventListener) => void;
    };
    fonts.addEventListener?.('loadingdone', scheduleMeasure);
    return () => {
      cancelled = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      fonts.removeEventListener?.('loadingdone', scheduleMeasure);
    };
  }, [measure, hasExplicitHeight]);

  return { containerRef, titleRef, descRef, clamps, exportTexts };
}

/**
 * Variante para bloque único de texto (cuerpo de nota adhesiva en solo lectura).
 */
export function useAdaptiveSingleTextClamp(
  deps: ReadonlyArray<unknown>,
  hasExplicitHeight: boolean = true,
  rawText?: string
) {
  const containerRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLDivElement>(null);
  const isExportRender = useIsExportRender();
  const exportOpenSubProcess = useExportOpenSubProcess();
  const isStaticImageExport = isExportRender && !exportOpenSubProcess;

  const [maxLines, setMaxLines] = useState<number | null>(null);
  const [exportText, setExportText] = useState<string | null>(null);

  const measure = useCallback(
    (overrideHeightPx?: number) => {
      if (!hasExplicitHeight) {
        setMaxLines((curr) => (curr === null ? curr : null));
        setExportText((curr) => (curr === null ? curr : null));
        return;
      }

      const container = containerRef.current;
      const textEl = textRef.current;
      if (!container || !textEl) return;

      const availableHeightPx =
        typeof overrideHeightPx === 'number' && overrideHeightPx > 0
          ? overrideHeightPx
          : container.clientHeight;
      if (availableHeightPx <= 0) return;

      const prev = {
        display: textEl.style.display,
        clamp: textEl.style.webkitLineClamp,
        orient: textEl.style.webkitBoxOrient,
        overflow: textEl.style.overflow
      };
      const prevContent = textEl.textContent;

      textEl.style.display = 'block';
      textEl.style.webkitLineClamp = 'unset';
      textEl.style.webkitBoxOrient = 'initial';
      textEl.style.overflow = 'visible';
      if (isStaticImageExport && rawText) textEl.textContent = rawText;

      const naturalHeightPx = measureLocalNaturalHeightPx(textEl);
      const lineHeightPx = parseLineHeightPx(textEl, 1.625);

      const next = computeSingleBlockMaxLines({
        availableHeightPx,
        naturalHeightPx,
        lineHeightPx,
        hasExplicitHeight
      });

      let nextExportText: string | null = null;
      if (isStaticImageExport && next !== null && next > 0 && rawText) {
        const fitted = fitTextWithLiteralEllipsis(textEl, rawText, next, lineHeightPx);
        nextExportText = fitted !== rawText ? fitted : null;
      }

      if (isStaticImageExport && rawText) textEl.textContent = prevContent;
      textEl.style.display = prev.display;
      textEl.style.webkitLineClamp = prev.clamp;
      textEl.style.webkitBoxOrient = prev.orient;
      textEl.style.overflow = prev.overflow;

      setMaxLines((curr) => (curr === next ? curr : next));
      setExportText((curr) => (curr === nextExportText ? curr : nextExportText));
    },
    [hasExplicitHeight, isStaticImageExport, rawText]
  );

  useLayoutEffect(() => {
    measure();
    const raf = window.requestAnimationFrame(() => measure());
    const container = containerRef.current;
    if (!hasExplicitHeight || !container || typeof ResizeObserver === 'undefined') {
      return () => window.cancelAnimationFrame(raf);
    }
    const ro = new ResizeObserver(() => {
      // Medir siempre con container.clientHeight para coincidir 1:1 en carga inicial y al volver de subprocesos
      measure();
    });
    ro.observe(container);
    return () => {
      window.cancelAnimationFrame(raf);
      ro.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [measure, hasExplicitHeight, ...deps]);

  useEffect(() => {
    if (!hasExplicitHeight || typeof document === 'undefined' || !document.fonts?.ready) return;
    let cancelled = false;
    let rafId = 0;
    const scheduleMeasure = () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(() => {
        if (!cancelled) measure();
      });
    };
    void document.fonts.ready.then(() => {
      if (!cancelled) scheduleMeasure();
    });
    const fonts = document.fonts as FontFaceSet & {
      addEventListener?: (type: string, listener: EventListener) => void;
      removeEventListener?: (type: string, listener: EventListener) => void;
    };
    fonts.addEventListener?.('loadingdone', scheduleMeasure);
    return () => {
      cancelled = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      fonts.removeEventListener?.('loadingdone', scheduleMeasure);
    };
  }, [measure, hasExplicitHeight]);

  return { containerRef, textRef, maxLines, exportText };
}
