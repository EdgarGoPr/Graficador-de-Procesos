import React, { useCallback } from 'react';
import { useUiStore } from '../../store/useUiStore';
import { useProjectStore } from '../../store/useProjectStore';
import { BottomSheet } from '../common/BottomSheet';
import { RightPanelTabs, RightPanelBody } from './RightSidebar';

/** Propiedades y Navegador en móvil, como hoja inferior deslizable (PST-118). */
export const RightPanelSheet: React.FC = () => {
  const { isPropertiesPanelOpen, setPropertiesPanelOpen, rightSheetSnap, setRightSheetSnap } = useUiStore();
  const { currentProject } = useProjectStore();
  const handleClose = useCallback(() => setPropertiesPanelOpen(false), [setPropertiesPanelOpen]);

  if (!currentProject) return null;

  return (
    <BottomSheet
      isOpen={isPropertiesPanelOpen}
      snap={rightSheetSnap}
      onSnapChange={setRightSheetSnap}
      onClose={handleClose}
      ariaLabel="Panel de propiedades y navegador de procesos"
      closeLabel="Cerrar panel"
      header={<RightPanelTabs size="touch" />}
    >
      <RightPanelBody />
    </BottomSheet>
  );
};
