import { createContext, useContext } from 'react';
import type { ProjectEdgeStyle } from '../../types/project';

export interface ExportRenderConfig {
  isExport: boolean;
  edgeStyle?: ProjectEdgeStyle;
  isDark?: boolean;
  onOpenSubProcess?: (nodeId: string) => void;
}

/**
 * Indica que los componentes del lienzo se están dibujando para una exportación
 * (PST-117 / PST-141 / PST-164): sin selección, sin puntos de control ni affordances de arrastre,
 * y propagando el estilo de conector o tema de papel del proyecto exportado.
 */
export const ExportRenderContext = createContext<ExportRenderConfig | boolean>(false);

export const useIsExportRender = (): boolean => {
  const val = useContext(ExportRenderContext);
  return typeof val === 'boolean' ? val : Boolean(val.isExport);
};

export const useExportEdgeStyle = (): ProjectEdgeStyle | undefined => {
  const val = useContext(ExportRenderContext);
  return typeof val === 'boolean' ? undefined : val.edgeStyle;
};

export const useExportIsDark = (): boolean | undefined => {
  const val = useContext(ExportRenderContext);
  return typeof val === 'boolean' ? undefined : val.isDark;
};

export const useExportOpenSubProcess = (): ((nodeId: string) => void) | undefined => {
  const val = useContext(ExportRenderContext);
  return typeof val === 'boolean' ? undefined : val.onOpenSubProcess;
};
