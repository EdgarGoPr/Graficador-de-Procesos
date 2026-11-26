import { createContext, useContext } from 'react';

/**
 * Indica que los componentes del lienzo se están dibujando para una exportación
 * (PST-117): sin selección, sin puntos de control ni affordances de arrastre.
 */
export const ExportRenderContext = createContext<boolean>(false);

export const useIsExportRender = (): boolean => useContext(ExportRenderContext);
