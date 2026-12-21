import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  vi.stubGlobal('localStorage', {
    getItem: () => null,
    setItem: () => {},
    removeItem: () => {}
  });
});

vi.mock('../src/store/useUiStore', () => ({
  useUiStore: Object.assign(() => ({ showNotification: vi.fn() }), {
    getState: () => ({ showNotification: vi.fn() })
  }),
  useIsDarkTheme: () => true
}));

import { bumpVersion, generateRevisionFilename, validateRevisionReason } from '../src/services/processVersionManager';
import { StorageService } from '../src/services/storageService';
import { useProjectStore } from '../src/store/useProjectStore';
import { NewRevisionDialog } from '../src/components/modals/NewRevisionModal';

describe('A4 — Motivo obligatorio al guardar versión, sin referencias a equipos ni Git', () => {
  it('validateRevisionReason rechaza vacío/espacios y recorta motivo válido', () => {
    expect(validateRevisionReason('')).toEqual({
      valid: false,
      error: 'Ingresá el motivo del cambio para guardar esta versión.'
    });
    expect(validateRevisionReason('   \t\n  ')).toEqual({
      valid: false,
      error: 'Ingresá el motivo del cambio para guardar esta versión.'
    });
    expect(validateRevisionReason('  Se incorporó control previo de presupuesto  ')).toEqual({
      valid: true,
      trimmed: 'Se incorporó control previo de presupuesto'
    });
  });

  it('saveProjectAsNewRevision no guarda sin motivo y sí registra motivo recortado sin texto de equipo', async () => {
    const saveSpy = vi.spyOn(StorageService, 'saveProject').mockResolvedValue('proc-test-v1.1.json');
    vi.spyOn(StorageService, 'listProjectSummaries').mockResolvedValue([]);

    useProjectStore.setState({
      currentProject: {
        schemaVersion: '1.0.0',
        projectId: 'proj-a4-test',
        fileName: 'proc-test-v1.0.json',
        documentControl: {
          documentTitle: 'Proceso de Compras',
          documentCode: 'PRC-0001',
          version: '1.0',
          authorName: 'Ana',
          organizationUnit: 'Compras',
          processObjective: 'Test',
          createdAt: '2026-12-21T10:00:00.000Z',
          updatedAt: '2026-12-21T10:00:00.000Z',
          status: 'DRAFT',
          revisionHistory: []
        },
        pools: [],
        nodes: [],
        edges: []
      }
    });

    const rejectedEmpty = await useProjectStore.getState().saveProjectAsNewRevision({
      bumpType: 'minor',
      changeDescription: '   '
    });
    expect(rejectedEmpty).toBeNull();
    expect(saveSpy).not.toHaveBeenCalled();

    const saved = await useProjectStore.getState().saveProjectAsNewRevision({
      bumpType: 'minor',
      changeDescription: '  Se actualizó la validación de firma  '
    });
    expect(saved).toContain('-v1.1.json');
    expect(saveSpy).toHaveBeenCalledTimes(2); // 1: versión congelada; 2: sincronización del borrador activo

    const updated = useProjectStore.getState().currentProject!;
    expect(updated.documentControl.version).toBe('1.1');
    expect(updated.documentControl.revisionHistory).toHaveLength(1);
    expect(updated.documentControl.revisionHistory[0].changeDescription).toBe(
      'Se actualizó la validación de firma'
    );
    expect(updated.documentControl.revisionHistory[0].changeDescription).not.toMatch(/equipo|casa|trabajo|git/i);

    vi.restoreAllMocks();
  });

  it('NewRevisionDialog no menciona PC Casa, PC Trabajo, equipo ni Git y mantiene esquema de incrementos', () => {
    const html = renderToStaticMarkup(
      React.createElement(NewRevisionDialog, {
        isOpen: true,
        onClose: () => {},
        documentTitle: 'Proceso de Compras',
        currentVersion: '1.0',
        isSaving: false,
        onSaveRevision: async () => 'proc-test-v1.1.json'
      })
    );

    expect(html).toContain('Guardar Nueva Versión');
    expect(html).toContain('Motivo del cambio (Control de Cambios) *');
    expect(html).toContain('required=""');
    const visibleText = html.replace(/<[^>]+>/g, ' ');
    expect(visibleText).not.toMatch(/PC Casa|PC Trabajo|Multi-Equipo|Origen \/ Equipo|desde equipo|\bGit\b/i);
    expect(bumpVersion('1.0', 'patch')).toBe('1.0.1');
    expect(bumpVersion('1.0', 'minor')).toBe('1.1');
    expect(bumpVersion('1.0', 'major')).toBe('2.0');
    expect(generateRevisionFilename('Proceso de Compras', '1.1')).toMatch(/_proc-proceso-de-compras-v1\.1\.json$/);
  });
});
