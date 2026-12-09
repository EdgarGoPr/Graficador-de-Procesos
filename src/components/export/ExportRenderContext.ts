import { createContext, useContext } from 'react';
import type { ProjectEdgeStyle } from '../../types/project';

export interface ExportRenderConfig {
  isExport: boolean;
  edgeStyle?: ProjectEdgeStyle;
}

/**
 * Indica que los componentes del lienzo se están dibujando para una exportación
 * (PST-117 / PST-141): sin selección, sin puntos de control ni affordances de arrastre,
 * y propagando el estilo de conector del proyecto exportado.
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
