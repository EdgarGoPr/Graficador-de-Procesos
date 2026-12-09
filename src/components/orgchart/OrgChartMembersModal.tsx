import React, { useEffect, useState } from 'react';
import { Crown, Shield, Trash2, UserPlus, Users, X } from 'lucide-react';
import { AuthService } from '../../services/authService';
import { OrgChartService } from '../../services/orgChartService';
import { useAuthStore } from '../../store/useAuthStore';
import { useUiStore } from '../../store/useUiStore';
import type { AppUser } from '../../types/auth';
import type { OrgChartMember, OrgChartPermission } from '../../types/orgChart';

interface OrgChartMembersModalProps {
  isOpen: boolean;
  onClose: () => void;
  orgChartId: string;
  orgChartTitle: string;
  isOwner: boolean;
}

export const OrgChartMembersModal: React.FC<OrgChartMembersModalProps> = ({
  isOpen,
  onClose,
  orgChartId,
  orgChartTitle,
  isOwner
}) => {
  const { currentUser } = useAuthStore();
  const { showNotification } = useUiStore();

  const [members, setMembers] = useState<OrgChartMember[]>([]);
  const [users, setUsers] = useState<AppUser[]>([]);
  const [selectedUserId, setSelectedUserId] = useState('');
  const [selectedLevel, setSelectedLevel] = useState<OrgChartPermission>('EDITOR');
  const [isLoading, setIsLoading] = useState(false);

  const canManage = currentUser?.role === 'ADMIN' || isOwner;

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const [mRes, uList] = await Promise.all([OrgChartService.listMembers(orgChartId), AuthService.listUsers()]);
      setMembers(mRes.members);
      setUsers(uList);
    } catch {
      showNotification('No se pudieron cargar los participantes.', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && orgChartId) {
      loadData();
    }
  }, [isOpen, orgChartId]);

  if (!isOpen) return null;

  const assignedIds = new Set(members.map((m) => m.userId));
  const availableUsers = users.filter((u) => u.status === 'ACTIVE' && !assignedIds.has(u.id));

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUserId) return;
    try {
      await OrgChartService.setMemberPermission(orgChartId, selectedUserId, selectedLevel);
      setSelectedUserId('');
      await loadData();
      showNotification('Participante agregado.', 'success');
    } catch (err: any) {
      showNotification(err?.message || 'No se pudo asignar el permiso.', 'error');
    }
  };

  const handleChangeLevel = async (userId: string, level: OrgChartPermission) => {
    try {
      await OrgChartService.setMemberPermission(orgChartId, userId, level);
      await loadData();
    } catch (err: any) {
      showNotification(err?.message || 'No se pudo cambiar el permiso.', 'error');
    }
  };

  const handleRemove = async (userId: string) => {
    try {
      await OrgChartService.removeMember(orgChartId, userId);
      await loadData();
    } catch (err: any) {
      showNotification(err?.message || 'No se pudo quitar el participante.', 'error');
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md ps-modal-overlay"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Participantes del Organigrama"
        onClick={(e) => e.stopPropagation()}
        className="bg-theme-surface border border-theme-border rounded-2xl w-full max-w-xl shadow-2xl overflow-hidden flex flex-col max-h-[calc(100dvh-2rem)] ps-modal-panel ps-touch"
      >
        <div className="px-6 py-4 border-b border-theme-border bg-theme-surface-subtle flex items-center justify-between ps-modal-header">
          <div className="flex items-center space-x-3">
            <div className="p-2 rounded-xl bg-theme-accent/15 border border-theme-accent/30 text-theme-accent">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-theme-text">Editores y Participantes</h2>
              <p className="text-xs text-theme-text-muted truncate max-w-sm">{orgChartTitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="p-1.5 rounded-lg text-theme-text-muted hover:text-theme-text cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4 overflow-y-auto ps-modal-body ps-modal-scroll">
          <div className="p-3 rounded-xl bg-sky-500/10 border border-sky-500/30 text-xs text-sky-300 flex items-center gap-2">
            <Shield className="w-4 h-4 shrink-0 text-sky-400" />
            <span>
              Todos los organigramas son visibles en lectura para la organización; acá asignás quiénes pueden editarlos o revisarlos y aprobarlos.
            </span>
          </div>

          {canManage && (
            <form onSubmit={handleAdd} className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_auto_auto] gap-2 items-stretch">
              <select
                value={selectedUserId}
                onChange={(e) => setSelectedUserId(e.target.value)}
                aria-label="Seleccionar usuario para asignar permiso"
                className="w-full min-w-0 px-3 py-2 rounded-xl bg-theme-surface-subtle border border-theme-border text-xs text-theme-text"
              >
                <option value="">Seleccionar usuario...</option>
                {availableUsers.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.fullName} ({u.email})
                  </option>
                ))}
              </select>
              <select
                value={selectedLevel}
                onChange={(e) => setSelectedLevel(e.target.value as OrgChartPermission)}
                aria-label="Rol en el organigrama"
                className="min-w-0 px-3 py-2 rounded-xl bg-theme-surface-subtle border border-theme-border text-xs text-theme-text"
              >
                <option value="EDITOR">Editor</option>
                <option value="APPROVER">Revisor / Aprobador</option>
              </select>
              <button
                type="submit"
                disabled={!selectedUserId}
                className="flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-theme-accent text-white text-xs font-bold disabled:opacity-40 cursor-pointer shrink-0 whitespace-nowrap"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Agregar</span>
              </button>
            </form>
          )}

          {isLoading ? (
            <div className="py-6 text-center text-xs text-theme-text-muted">Cargando participantes...</div>
          ) : (
            <div className="space-y-2">
              {members.map((m) => (
                <div
                  key={m.id}
                  className="p-3 rounded-xl bg-theme-surface-subtle border border-theme-border flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-theme-text flex items-center gap-1.5">
                      <span className="truncate">{m.fullName}</span>
                      {m.isOwner && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-amber-400 text-[10px] font-mono">
                          <Crown className="w-3 h-3" /> Propietario
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-theme-text-muted truncate">{m.email}</div>
                  </div>

                  {m.isOwner || !canManage ? (
                    <span className="text-[11px] font-mono font-bold text-emerald-400 shrink-0">
                      {m.isOwner
                        ? 'Propietario · Aprobador'
                        : m.permissionLevel === 'APPROVER'
                        ? 'Revisor / Aprobador'
                        : m.permissionLevel === 'EDITOR'
                        ? 'Editor'
                        : 'Solo Lectura'}
                    </span>
                  ) : (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <select
                        value={m.permissionLevel}
                        onChange={(e) => handleChangeLevel(m.userId, e.target.value as OrgChartPermission)}
                        aria-label={`Rol de ${m.fullName}`}
                        className="px-2 py-1 rounded-lg bg-theme-surface border border-theme-border text-xs text-theme-text"
                      >
                        <option value="EDITOR">Editor</option>
                        <option value="APPROVER">Revisor / Aprobador</option>
                        {m.permissionLevel === 'READ_ONLY' && <option value="READ_ONLY">Solo Lectura (legado)</option>}
                      </select>
                      <button
                        type="button"
                        onClick={() => handleRemove(m.userId)}
                        aria-label="Quitar participante"
                        className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-500/15 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="px-6 py-3.5 border-t border-theme-border bg-theme-surface-subtle flex justify-end ps-modal-footer">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-theme-surface border border-theme-border text-xs font-semibold text-theme-text cursor-pointer"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
};
