import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import type React from 'react';
import {
  computeAdaptiveLineClamps,
  computeSingleBlockMaxLines,
  type AdaptiveLineClampResult
} from '../utils/adaptiveLineClamp';

function parseLineHeightPx(el: HTMLElement | null, fallbackRatio: number): number {
  if (!el || typeof window === 'undefined') return 16;
  const cs = window.getComputedStyle(el);
  const lh = parseFloat(cs.lineHeight);
  if (Number.isFinite(lh) && lh > 0) return lh;
  const fs = parseFloat(cs.fontSize);
  return Number.isFinite(fs) && fs > 0 ? fs * fallbackRatio : 16;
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
 * Mide el contenedor superior de una tarjeta (título + descripción) respecto de la altura
 * útil disponible sin invadir el pie de metadatos, calculando cuántas líneas completas caben
 * con `...` cuando el texto supera el espacio disponible (PST-205).
 */
export function useAdaptiveNodeTextClamp(deps: ReadonlyArray<unknown>) {
  const containerRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const descRef = useRef<HTMLParagraphElement>(null);

  const [clamps, setClamps] = useState<AdaptiveLineClampResult>({
    titleMaxLines: null,
    descMaxLines: null
  });

  const measure = useCallback(() => {
    const container = containerRef.current;
    const titleEl = titleRef.current;
    if (!container || !titleEl) return;

    const availableHeightPx = container.clientHeight;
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

    // Medir altura natural real sin truncamiento previo dentro de useLayoutEffect (antes de pintar)
    titleEl.style.display = 'block';
    titleEl.style.webkitLineClamp = 'unset';
    titleEl.style.webkitBoxOrient = 'initial';
    titleEl.style.overflow = 'visible';

    if (descEl) {
      descEl.style.display = 'block';
      descEl.style.webkitLineClamp = 'unset';
      descEl.style.webkitBoxOrient = 'initial';
      descEl.style.overflow = 'visible';
    }

    const titleNaturalHeightPx = titleEl.getBoundingClientRect().height;
    const titleLineHeightPx = parseLineHeightPx(titleEl, 1.375);
    const titleMb = parseFloat(window.getComputedStyle(titleEl).marginBottom) || 0;
    const descNaturalHeightPx = descEl ? descEl.getBoundingClientRect().height : 0;
    const descLineHeightPx = parseLineHeightPx(descEl, 1.625);

    // Restaurar estilos inline previos inmediatamente para evitar cualquier flash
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

    const next = computeAdaptiveLineClamps({
      availableHeightPx,
      titleNaturalHeightPx,
      titleLineHeightPx,
      descNaturalHeightPx,
      descLineHeightPx,
      hasDescription: Boolean(descEl),
      titleBottomGapPx: titleMb
    });

    setClamps((prev) =>
      prev.titleMaxLines === next.titleMaxLines && prev.descMaxLines === next.descMaxLines
        ? prev
        : next
    );
  }, []);

  useLayoutEffect(() => {
    measure();
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => measure());
    ro.observe(container);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [measure, ...deps]);

  return { containerRef, titleRef, descRef, clamps };
}

/**
 * Variante para un único bloque de texto (por ejemplo cuerpo de nota adhesiva en solo lectura).
 */
export function useAdaptiveSingleTextClamp(deps: ReadonlyArray<unknown>) {
  const containerRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLDivElement>(null);
  const [maxLines, setMaxLines] = useState<number | null>(null);

  const measure = useCallback(() => {
    const container = containerRef.current;
    const textEl = textRef.current;
    if (!container || !textEl) return;

    const availableHeightPx = container.clientHeight;
    if (availableHeightPx <= 0) return;

    const prev = {
      display: textEl.style.display,
      clamp: textEl.style.webkitLineClamp,
      orient: textEl.style.webkitBoxOrient,
      overflow: textEl.style.overflow
    };

    textEl.style.display = 'block';
    textEl.style.webkitLineClamp = 'unset';
    textEl.style.webkitBoxOrient = 'initial';
    textEl.style.overflow = 'visible';

    const naturalHeightPx = textEl.getBoundingClientRect().height;
    const lineHeightPx = parseLineHeightPx(textEl, 1.625);

    textEl.style.display = prev.display;
    textEl.style.webkitLineClamp = prev.clamp;
    textEl.style.webkitBoxOrient = prev.orient;
    textEl.style.overflow = prev.overflow;

    const next = computeSingleBlockMaxLines({
      availableHeightPx,
      naturalHeightPx,
      lineHeightPx
    });

    setMaxLines((curr) => (curr === next ? curr : next));
  }, []);

  useLayoutEffect(() => {
    measure();
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => measure());
    ro.observe(container);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [measure, ...deps]);

  return { containerRef, textRef, maxLines };
}
