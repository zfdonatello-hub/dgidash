import { useEffect, useMemo, useState } from 'react';
import {
  Database,
  Download,
  Eye,
  EyeOff,
  FileSpreadsheet,
  FileText,
  KeyRound,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Shield,
  Trash2,
  UserCheck,
  UserCog,
  UserPlus,
  UserX,
  X,
} from 'lucide-react';
import { AdminDataSourceBar } from './AdminDataSourceBar';
import { AdminDataSourcePanel } from './AdminDataSourcePanel';
import { AdminSummaryCard } from './AdminSummaryCard';
import { PrintPreviewModal } from './PrintPreviewModal';
import { useDgi } from '../context/DgiContext';
import { SEED_SVIS } from '../data/seedData';
import { apiClient } from '../lib/apiClient';
import {
  exportAuditLogsToExcel,
  exportStructuresToExcel,
  exportUsersToExcel,
} from '../lib/excelExport';
import {
  exportAuditLogsTableToPdf,
  exportStructuresTableToPdf,
  exportUsersTableToPdf,
} from '../lib/pdfExport';
import { formatRoleLabel, formatUnitTypeLabel } from '../lib/kpi';
import type { SviSubType, UnitType, UserProfile, UserRole } from '../types/dgi';

type AdminTab = 'structures' | 'users' | 'audit' | 'datasource';
type UnitFilterType = 'ALL' | 'CDI' | 'CPI' | 'SVI_RECETTE' | 'SVI_INSPECTION';

export function AdminView() {
  const { profile, setActiveWorkspace, dris, diws, units, users, auditLogs, searchFocus, seeding, triggerSeed, refreshData, locDri, locDiw, locUnit, language, t } =
    useDgi();

  const [tab, setTab] = useState<AdminTab>('structures');
  const [printTarget, setPrintTarget] = useState<AdminTab | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (!searchFocus || searchFocus.workspace !== 'admin') return;
    if (searchFocus.adminTab) setTab(searchFocus.adminTab);
  }, [searchFocus]);

  // DRI form state
  const [driCode, setDriCode] = useState('');
  const [driName, setDriName] = useState('');
  const [driRegion, setDriRegion] = useState('');

  // DIW form state
  const [diwCode, setDiwCode] = useState('');
  const [diwName, setDiwName] = useState('');
  const [diwWilaya, setDiwWilaya] = useState('');
  const [diwDriId, setDiwDriId] = useState('');

  // Unit form state
  const [unitCode, setUnitCode] = useState('');
  const [unitName, setUnitName] = useState('');
  const [unitType, setUnitType] = useState<UnitType>('CPI');
  const [sviSubType, setSviSubType] = useState<SviSubType>('RECETTE');
  const [unitDiwId, setUnitDiwId] = useState('');

  // User edit state
  const [editingUserId, setEditingUserId] = useState<string>('');
  const [togglingUserId, setTogglingUserId] = useState<string>('');
  const [editRole, setEditRole] = useState<UserRole>('agent');
  const [editActive, setEditActive] = useState<boolean>(true);
  const [editDriId, setEditDriId] = useState<string>('');
  const [editDiwId, setEditDiwId] = useState<string>('');
  const [editUnitId, setEditUnitId] = useState<string>('');

  // Admin password reset modal state
  const [resetTarget, setResetTarget] = useState<UserProfile | null>(null);
  const [resetPasswordVal, setResetPasswordVal] = useState('');
  const [resetPasswordConfirm, setResetPasswordConfirm] = useState('');
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);
  const [resetModalError, setResetModalError] = useState<string | null>(null);

  // New account creation state
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newDisplayName, setNewDisplayName] = useState('');
  const [newRole, setNewRole] = useState<Exclude<UserRole, 'pending'>>('agent');
  const [newDriId, setNewDriId] = useState('');
  const [newDiwId, setNewDiwId] = useState('');
  const [newUnitId, setNewUnitId] = useState('');
  const [creatingUser, setCreatingUser] = useState(false);

  // Structures directory filter & pagination state
  const [structSearch, setStructSearch] = useState('');
  const [structDriId, setStructDriId] = useState('ALL');
  const [structDiwId, setStructDiwId] = useState('ALL');
  const [structType, setStructType] = useState<UnitFilterType>('ALL');
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 50;

  const structureCounts = useMemo(() => {
    const cdi = units.filter((u) => u.type === 'CDI').length;
    const cpi = units.filter((u) => u.type === 'CPI').length;
    const recettes = units.filter((u) => u.type === 'SVI' && u.sviSubType === 'RECETTE').length;
    const inspections = units.filter((u) => u.type === 'SVI' && u.sviSubType === 'INSPECTION').length;
    const sviIds = new Set(units.filter((u) => u.type === 'SVI' && u.sviId).map((u) => u.sviId));
    return {
      dris: dris.length,
      diws: diws.length,
      cdi,
      cpi,
      svis: sviIds.size || SEED_SVIS.length,
      recettes,
      inspections,
    };
  }, [dris.length, diws.length, units]);

  const filteredUnits = useMemo(() => {
    const q = structSearch.trim().toLowerCase();
    return units.filter((u) => {
      if (structDriId !== 'ALL' && u.driId !== structDriId) return false;
      if (structDiwId !== 'ALL' && u.diwId !== structDiwId) return false;
      if (structType === 'CDI' && u.type !== 'CDI') return false;
      if (structType === 'CPI' && u.type !== 'CPI') return false;
      if (structType === 'SVI_RECETTE' && !(u.type === 'SVI' && u.sviSubType === 'RECETTE')) return false;
      if (structType === 'SVI_INSPECTION' && !(u.type === 'SVI' && u.sviSubType === 'INSPECTION')) return false;
      if (q) {
        const uLocName = locUnit(u).toLowerCase();
        const hay = `${u.name} ${uLocName} ${u.code} ${u.sapId || ''} ${u.sviName || ''} ${u.diwName} ${u.driName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [units, structSearch, structDriId, structDiwId, structType, locUnit]);

  const totalPages = Math.max(1, Math.ceil(filteredUnits.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedUnits = filteredUnits.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  if (!profile || profile.role !== 'admin') return null;

  const handleExportReferentielCsv = () => {
    const headers = [
      'DRI',
      'Code DRI',
      'DIW',
      'Code Wilaya',
      'Code DIW',
      'Type Structure',
      'Sous-Type SVI',
      'SVI Rattachement',
      'Structure',
      'Code Structure',
      'ID SAP',
    ];
    const escape = (val: string) => `"${String(val || '').replace(/"/g, '""')}"`;
    const rows = filteredUnits.map((u) => {
      const dri = dris.find((d) => d.id === u.driId);
      const diw = diws.find((w) => w.id === u.diwId);
      return [
        u.driName,
        dri?.code || '',
        u.diwName,
        diw?.wilayaCode || '',
        diw?.code || '',
        u.type,
        u.sviSubType === 'NONE' ? '' : u.sviSubType,
        u.sviName || '',
        u.name,
        u.code,
        u.sapId || '',
      ]
        .map(escape)
        .join(';');
    });
    const csv = '\uFEFF' + [headers.map(escape).join(';'), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `referentiel-dgi-algerie-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportReferentielJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      counts: structureCounts,
      dris,
      diws,
      svis: SEED_SVIS,
      units: filteredUnits,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `organigramme-dgi-algerie-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const notify = (type: 'success' | 'error', text: string) => {
    setFeedback({ type, text });
  };

  const handleCreateDri = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!driCode.trim() || !driName.trim() || !driRegion.trim()) return;
    try {
      await apiClient.createDri({
        code: driCode,
        name: driName,
        region: driRegion,
      });
      await refreshData();
      setDriCode('');
      setDriName('');
      setDriRegion('');
      notify('success', 'DRI ajoutée');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Erreur');
    }
  };

  const handleCreateDiw = async (e: React.FormEvent) => {
    e.preventDefault();
    const dri = dris.find((d) => d.id === diwDriId) ?? dris[0];
    if (!dri || !diwCode.trim() || !diwName.trim() || !diwWilaya.trim()) return;
    try {
      await apiClient.createDiw({
        code: diwCode,
        name: diwName,
        wilayaCode: diwWilaya,
        driId: dri.id,
      });
      await refreshData();
      setDiwCode('');
      setDiwName('');
      setDiwWilaya('');
      notify('success', 'DIW ajoutée');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Erreur');
    }
  };

  const handleCreateUnit = async (e: React.FormEvent) => {
    e.preventDefault();
    const diw = diws.find((w) => w.id === unitDiwId) ?? diws[0];
    if (!diw || !unitCode.trim() || !unitName.trim()) return;
    try {
      await apiClient.createUnit({
        code: unitCode,
        name: unitName,
        type: unitType,
        sviSubType: unitType === 'SVI' ? sviSubType : 'NONE',
        diwId: diw.id,
      });
      await refreshData();
      setUnitCode('');
      setUnitName('');
      notify('success', 'Structure ajoutée');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Erreur');
    }
  };

  const startEditUser = (u: UserProfile) => {
    setEditingUserId(u.uid);
    setEditRole(u.role);
    setEditActive(u.active);
    setEditDriId(u.driId);
    setEditDiwId(u.diwId);
    setEditUnitId(u.unitId);
  };

  const handleSaveUserRbac = async (targetUser: UserProfile) => {
    try {
      await apiClient.updateUserRbac({
        uid: targetUser.uid,
        role: editRole,
        active: editActive,
        driId: editDriId,
        diwId: editDiwId,
        unitId: editUnitId,
      });
      await refreshData();
      setEditingUserId('');
      notify('success', `${targetUser.displayName} : RBAC mis à jour`);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Erreur');
    }
  };

  const handleToggleUserActive = async (targetUser: UserProfile) => {
    const nextActive = !targetUser.active;
    setTogglingUserId(targetUser.uid);
    try {
      await apiClient.updateUserRbac({
        uid: targetUser.uid,
        role: targetUser.role,
        active: nextActive,
        driId: targetUser.driId,
        diwId: targetUser.diwId,
        unitId: targetUser.unitId,
      });
      await refreshData();
      if (editingUserId === targetUser.uid) {
        setEditActive(nextActive);
      }
      const label =
        language === 'ar'
          ? nextActive
            ? 'تم تفعيل الحساب'
            : 'تم تعطيل الحساب'
          : language === 'en'
            ? nextActive
              ? 'account activated'
              : 'account deactivated'
            : nextActive
              ? 'compte activé'
              : 'compte désactivé';
      notify('success', `${targetUser.displayName} : ${label}`);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Erreur');
    } finally {
      setTogglingUserId('');
    }
  };

  const handleCreateStaffAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEmail.trim() || !newDisplayName.trim()) return;
    if (newPassword && newPassword.length < 6) return;
    setCreatingUser(true);
    try {
      await apiClient.createUser({
        email: newEmail,
        password: newPassword || undefined,
        displayName: newDisplayName,
        role: newRole,
        driId: newDriId,
        diwId: newDiwId,
        unitId: newUnitId,
      });
      await refreshData();
      setNewEmail('');
      setNewPassword('');
      setNewDisplayName('');
      notify('success', `${newEmail.trim()} (${formatRoleLabel(newRole, language)})`);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Erreur');
    } finally {
      setCreatingUser(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {t('adminTitle')}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {t('adminSubtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setTab('structures')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  tab === 'structures' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t('structuresTab')} ({units.length})
              </button>
              <button
                type="button"
                onClick={() => setTab('users')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  tab === 'users' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t('usersTab')} ({users.length})
              </button>
              <button
                type="button"
                onClick={() => setTab('audit')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  tab === 'audit' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t('auditTab')}
              </button>
              <button
                type="button"
                onClick={() => setTab('datasource')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  tab === 'datasource' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t('datasourceTab')}
              </button>
            </div>

          <button
            type="button"
            disabled={seeding}
            onClick={triggerSeed}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${seeding ? 'animate-spin' : ''}`} />
            {seeding ? t('seeding') : t('seedNational')}
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-3.5 rounded-lg border text-sm ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <AdminSummaryCard
        onManageUsers={() => setTab('users')}
        onViewActivity={() => setActiveWorkspace('activity')}
      />

      {tab === 'structures' && (
        <div className="space-y-6">
          {/* Extracted Organigramme Summary Strip */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-4 flex-1">
              <div>
                <div className="text-xs text-slate-500">DRI</div>
                <div className="text-xl font-bold font-mono tabular-nums text-slate-900">{structureCounts.dris}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">DIW</div>
                <div className="text-xl font-bold font-mono tabular-nums text-slate-900">{structureCounts.diws}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">CDI</div>
                <div className="text-xl font-bold font-mono tabular-nums text-emerald-700">{structureCounts.cdi}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">CPI</div>
                <div className="text-xl font-bold font-mono tabular-nums text-emerald-700">{structureCounts.cpi}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">{t('sviTotal')}</div>
                <div className="text-xl font-bold font-mono tabular-nums text-slate-900">{structureCounts.svis}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">SVI · Recettes</div>
                <div className="text-xl font-bold font-mono tabular-nums text-slate-900">{structureCounts.recettes}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">SVI · Inspections</div>
                <div className="text-xl font-bold font-mono tabular-nums text-slate-900">{structureCounts.inspections}</div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleExportReferentielCsv}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg whitespace-nowrap cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> {t('exportCsv')}
              </button>
              <button
                type="button"
                onClick={handleExportReferentielJson}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg whitespace-nowrap cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> {t('exportJson')}
              </button>
            </div>
          </div>

          {/* 3 Creation Forms */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Add DRI */}
            <form onSubmit={handleCreateDri} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Database className="w-4 h-4 text-emerald-700" />
                {t('newDri')}
              </div>
              <input
                type="text"
                required
                placeholder="Code (ex : DRI-16)"
                value={driCode}
                onChange={(e) => setDriCode(e.target.value)}
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
              />
              <input
                type="text"
                required
                placeholder="Libellé (ex : DRI Alger)"
                value={driName}
                onChange={(e) => setDriName(e.target.value)}
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
              />
              <input
                type="text"
                required
                placeholder="Région (ex : Centre)"
                value={driRegion}
                onChange={(e) => setDriRegion(e.target.value)}
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
              />
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-1.5 h-9 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> {t('addDri')}
              </button>
            </form>

            {/* Add DIW */}
            <form onSubmit={handleCreateDiw} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Database className="w-4 h-4 text-emerald-700" />
                {t('newDiw')}
              </div>
              <select
                value={diwDriId || dris[0]?.id || ''}
                onChange={(e) => setDiwDriId(e.target.value)}
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg bg-white cursor-pointer"
              >
                {dris.map((d) => (
                  <option key={d.id} value={d.id}>
                    {locDri(d)}
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  required
                  placeholder="Code Wilaya (16)"
                  value={diwWilaya}
                  onChange={(e) => setDiwWilaya(e.target.value)}
                  className="h-9 px-3 text-sm border border-slate-300 rounded-lg"
                />
                <input
                  type="text"
                  required
                  placeholder="Code (DIW-16)"
                  value={diwCode}
                  onChange={(e) => setDiwCode(e.target.value)}
                  className="h-9 px-3 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <input
                type="text"
                required
                placeholder="Libellé (ex : DIW Tipaza)"
                value={diwName}
                onChange={(e) => setDiwName(e.target.value)}
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
              />
              <button
                type="submit"
                disabled={dris.length === 0}
                className="w-full inline-flex items-center justify-center gap-1.5 h-9 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 rounded-lg cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> {t('addDiw')}
              </button>
            </form>

            {/* Add Unit (CPI / CDI / SVI) */}
            <form onSubmit={handleCreateUnit} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Database className="w-4 h-4 text-emerald-700" />
                {t('newStructure')}
              </div>
              <select
                value={unitDiwId || diws[0]?.id || ''}
                onChange={(e) => setUnitDiwId(e.target.value)}
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg bg-white cursor-pointer"
              >
                {diws.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.wilayaCode} · {locDiw(w)}
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={unitType}
                  onChange={(e) => setUnitType(e.target.value as UnitType)}
                  className="h-9 px-3 text-sm border border-slate-300 rounded-lg bg-white cursor-pointer"
                >
                  <option value="CPI">CPI</option>
                  <option value="CDI">CDI</option>
                  <option value="SVI">SVI</option>
                </select>
                {unitType === 'SVI' ? (
                  <select
                    value={sviSubType === 'NONE' ? 'RECETTE' : sviSubType}
                    onChange={(e) => setSviSubType(e.target.value as SviSubType)}
                    className="h-9 px-3 text-sm border border-slate-300 rounded-lg bg-white cursor-pointer"
                  >
                    <option value="RECETTE">SVI · Recette</option>
                    <option value="INSPECTION">SVI · Inspection</option>
                  </select>
                ) : (
                  <input
                    type="text"
                    required
                    placeholder="Code (CPI-16-02)"
                    value={unitCode}
                    onChange={(e) => setUnitCode(e.target.value)}
                    className="h-9 px-3 text-sm border border-slate-300 rounded-lg"
                  />
                )}
              </div>
              {unitType === 'SVI' && (
                <input
                  type="text"
                  required
                  placeholder="Code (ex : SVI-16-REC)"
                  value={unitCode}
                  onChange={(e) => setUnitCode(e.target.value)}
                  className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
                />
              )}
              <input
                type="text"
                required
                placeholder="Nom de la structure"
                value={unitName}
                onChange={(e) => setUnitName(e.target.value)}
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
              />
              <button
                type="submit"
                disabled={diws.length === 0}
                className="w-full inline-flex items-center justify-center gap-1.5 h-9 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 rounded-lg cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> {t('addStructure')}
              </button>
            </form>
          </div>

          {/* Units Inventory Table */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-5 border-b border-slate-200 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-slate-900">
                  {t('directoryTitle')} ({filteredUnits.length} / {units.length})
                </h2>
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-xs text-slate-500">
                    {dris.length} DRI · {diws.length} DIW · {structureCounts.svis} SVI
                  </span>
                  <button
                    type="button"
                    onClick={() => exportStructuresToExcel(filteredUnits, dris, diws, 'dgi-structures')}
                    disabled={filteredUnits.length === 0}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100/80 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    {t('exportExcel')}
                  </button>
                  <button
                    type="button"
                    onClick={() => void exportStructuresTableToPdf(filteredUnits, dris, diws, 'dgi-structures', language)}
                    disabled={filteredUnits.length === 0}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    {t('exportPdf')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPrintTarget('structures')}
                    disabled={filteredUnits.length === 0}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    {t('printReport')}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 rtl:left-auto rtl:right-3" />
                  <input
                    type="text"
                    value={structSearch}
                    onChange={(e) => {
                      setStructSearch(e.target.value);
                      setPage(1);
                    }}
                    placeholder={t('searchStructPlaceholder')}
                    className="w-full h-9 pl-9 pr-3 rtl:pl-3 rtl:pr-9 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
                <select
                  value={structDriId}
                  onChange={(e) => {
                    setStructDriId(e.target.value);
                    setStructDiwId('ALL');
                    setPage(1);
                  }}
                  className="h-9 px-3 text-xs border border-slate-300 rounded-lg bg-white cursor-pointer"
                >
                  <option value="ALL">{t('allDris')} ({dris.length})</option>
                  {dris.map((d) => (
                    <option key={d.id} value={d.id}>
                      {locDri(d)}
                    </option>
                  ))}
                </select>
                <select
                  value={structDiwId}
                  onChange={(e) => {
                    setStructDiwId(e.target.value);
                    setPage(1);
                  }}
                  className="h-9 px-3 text-xs border border-slate-300 rounded-lg bg-white cursor-pointer"
                >
                  <option value="ALL">{t('allDiws')}</option>
                  {diws
                    .filter((w) => structDriId === 'ALL' || w.driId === structDriId)
                    .map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.wilayaCode} · {locDiw(w)}
                      </option>
                    ))}
                </select>
                <select
                  value={structType}
                  onChange={(e) => {
                    setStructType(e.target.value as UnitFilterType);
                    setPage(1);
                  }}
                  className="h-9 px-3 text-xs border border-slate-300 rounded-lg bg-white cursor-pointer"
                >
                  <option value="ALL">{t('allTypes')} ({units.length})</option>
                  <option value="CDI">CDI ({structureCounts.cdi})</option>
                  <option value="CPI">CPI ({structureCounts.cpi})</option>
                  <option value="SVI_RECETTE">SVI · Recette ({structureCounts.recettes})</option>
                  <option value="SVI_INSPECTION">SVI · Inspection ({structureCounts.inspections})</option>
                </select>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm rtl:text-right">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                    <th className="py-3 px-4">{t('codeCol')}</th>
                    <th className="py-3 px-4">{t('entityStructure')}</th>
                    <th className="py-3 px-4">{t('typeCol')}</th>
                    <th className="py-3 px-4">{t('diw')}</th>
                    <th className="py-3 px-4">{t('dri')}</th>
                    <th className="py-3 px-4 text-right rtl:text-left">{t('actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pagedUnits.map((u) => {
                    const locU = locUnit(u);
                    const diwObj = diws.find(w => w.id === u.diwId);
                    const locDiwName = locDiw({ name: u.diwName, wilayaCode: diwObj?.wilayaCode || '' });
                    const locDriName = locDri({ name: u.driName, region: '' });
                    return (
                      <tr key={u.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-4 font-mono text-xs text-slate-600">
                          <div>{u.code}</div>
                          {u.sapId && <div className="text-[11px] text-slate-400">{u.sapId}</div>}
                        </td>
                        <td className="py-2.5 px-4">
                          <div className="font-medium text-slate-900">{locU}</div>
                          {u.sviName && <div className="text-xs text-slate-500">{u.sviName}</div>}
                        </td>
                        <td className="py-2.5 px-4 text-xs text-slate-700">
                          {formatUnitTypeLabel(u.type, u.sviSubType, language)}
                        </td>
                        <td className="py-2.5 px-4 text-xs text-slate-600">{locDiwName}</td>
                        <td className="py-2.5 px-4 text-xs text-slate-600">{locDriName}</td>
                        <td className="py-2.5 px-4 text-right rtl:text-left">
                          <button
                            type="button"
                            onClick={async () => {
                              await apiClient.deleteStructure('units', u.id);
                              await refreshData();
                            }}
                            className="p-1.5 text-slate-400 hover:text-red-700 rounded-md transition-colors cursor-pointer"
                            title={t('deleteStructure')}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                  {pagedUnits.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-sm text-slate-500">
                        {t('noStructureMatch')}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            {totalPages > 1 && (
              <div className="px-5 py-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
                <span>
                  {t('pageLabel')} {safePage} / {totalPages} · {filteredUnits.length} {t('structuresCount')}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="px-3 py-1.5 border border-slate-300 rounded-md bg-white hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                  >
                    {t('previous')}
                  </button>
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="px-3 py-1.5 border border-slate-300 rounded-md bg-white hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                  >
                    {t('next')}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'users' && (
        <div className="space-y-6">
          <form onSubmit={handleCreateStaffAccount} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <UserPlus className="w-4 h-4 text-emerald-700" />
              {t('createUserTitle')}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <input
                type="text"
                required
                placeholder={t('fullName')}
                value={newDisplayName}
                onChange={(e) => setNewDisplayName(e.target.value)}
                className="h-9 px-3 text-sm border border-slate-300 rounded-lg"
              />
              <input
                type="email"
                required
                placeholder={t('emailPlaceholder')}
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                className="h-9 px-3 text-sm font-mono border border-slate-300 rounded-lg"
              />
              <input
                type="password"
                minLength={6}
                placeholder={t('passwordPlaceholder')}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="h-9 px-3 text-sm border border-slate-300 rounded-lg"
              />
              <select
                value={newRole}
                onChange={(e) => setNewRole(e.target.value as Exclude<UserRole, 'pending'>)}
                className="h-9 px-3 text-sm border border-slate-300 rounded-lg bg-white cursor-pointer"
              >
                <option value="agent">{formatRoleLabel('agent', language)}</option>
                <option value="dg">{formatRoleLabel('dg', language)}</option>
                <option value="admin">{formatRoleLabel('admin', language)}</option>
              </select>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-center">
              <select
                value={newDriId}
                onChange={(e) => {
                  setNewDriId(e.target.value);
                  setNewDiwId('');
                  setNewUnitId('');
                }}
                className="h-9 px-3 text-xs border border-slate-300 rounded-lg bg-white cursor-pointer"
              >
                <option value="">{t('allDrisNational')}</option>
                {dris.map((d) => (
                  <option key={d.id} value={d.id}>
                    {locDri(d)}
                  </option>
                ))}
              </select>
              <select
                value={newDiwId}
                onChange={(e) => {
                  setNewDiwId(e.target.value);
                  setNewUnitId('');
                }}
                className="h-9 px-3 text-xs border border-slate-300 rounded-lg bg-white cursor-pointer"
              >
                <option value="">{t('allDiwsOfDri')}</option>
                {diws
                  .filter((w) => !newDriId || w.driId === newDriId)
                  .map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.wilayaCode} · {locDiw(w)}
                    </option>
                  ))}
              </select>
              <select
                value={newUnitId}
                onChange={(e) => setNewUnitId(e.target.value)}
                className="h-9 px-3 text-xs border border-slate-300 rounded-lg bg-white cursor-pointer"
              >
                <option value="">{t('allUnitsOfDiw')}</option>
                {units
                  .filter((un) => (!newDiwId || un.diwId === newDiwId) && (!newDriId || un.driId === newDriId))
                  .map((un) => (
                    <option key={un.id} value={un.id}>
                      {locUnit(un)}
                    </option>
                  ))}
              </select>
              <button
                type="submit"
                disabled={creatingUser}
                className="h-9 px-4 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 rounded-lg whitespace-nowrap cursor-pointer"
              >
                {creatingUser ? t('creating') : t('createAccountBtn')}
              </button>
            </div>
          </form>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <UserCog className="w-5 h-5 text-emerald-700" />
                <div>
                  <h2 className="text-base font-semibold text-slate-900">{t('rbacTitle')}</h2>
                  <p className="text-xs text-slate-500">
                    {t('rbacSubtitle')}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => exportUsersToExcel(users, dris, diws, units, 'dgi-utilisateurs-rbac')}
                  disabled={users.length === 0}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100/80 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  {t('exportExcel')}
                </button>
                <button
                  type="button"
                  onClick={() => void exportUsersTableToPdf(users, dris, diws, units, 'dgi-utilisateurs-rbac', language)}
                  disabled={users.length === 0}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" />
                  {t('exportPdf')}
                </button>
                <button
                  type="button"
                  onClick={() => setPrintTarget('users')}
                  disabled={users.length === 0}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  {t('printReport')}
                </button>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm rtl:text-right">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                    <th className="py-3 px-4">{t('userCol')}</th>
                    <th className="py-3 px-4">{t('roleCol')}</th>
                    <th className="py-3 px-4">{t('territoryCol')}</th>
                    <th className="py-3 px-4">{t('status')}</th>
                    <th className="py-3 px-4 text-right rtl:text-left">{t('actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.map((u) => {
                    const isEditing = editingUserId === u.uid;
                    const driObj = dris.find((d) => d.id === u.driId);
                    const diwObj = diws.find((w) => w.id === u.diwId);
                    const unitObj = units.find((un) => un.id === u.unitId);
                    const driLabel = driObj ? locDri(driObj) : t('allDris');
                    const diwLabel = diwObj ? locDiw(diwObj) : t('allDiws');
                    const unitLabel = unitObj ? locUnit(unitObj) : t('allStructures');

                    return (
                      <tr key={u.uid} className="align-top">
                        <td className="py-3 px-4">
                          <div className="font-medium text-slate-900">{u.displayName}</div>
                          <div className="text-xs font-mono text-slate-500">{u.email}</div>
                        </td>
                        <td className="py-3 px-4">
                          {isEditing ? (
                            <select
                              value={editRole}
                              onChange={(e) => setEditRole(e.target.value as UserRole)}
                              className="h-9 px-2.5 text-xs border border-slate-300 rounded-lg bg-white cursor-pointer"
                            >
                              <option value="pending">{formatRoleLabel('pending', language)}</option>
                              <option value="agent">{formatRoleLabel('agent', language)}</option>
                              <option value="dg">{formatRoleLabel('dg', language)}</option>
                              <option value="admin">{formatRoleLabel('admin', language)}</option>
                            </select>
                          ) : (
                            <span className="text-xs font-medium text-slate-900">{formatRoleLabel(u.role, language)}</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-xs">
                          {isEditing ? (
                            <div className="space-y-1.5 min-w-[210px]">
                              <select
                                value={editDriId}
                                onChange={(e) => {
                                  setEditDriId(e.target.value);
                                  setEditDiwId('');
                                  setEditUnitId('');
                                }}
                                className="w-full h-8 px-2 text-xs border border-slate-300 rounded bg-white cursor-pointer"
                              >
                                <option value="">{t('allDrisNational')}</option>
                                {dris.map((d) => (
                                  <option key={d.id} value={d.id}>
                                    {locDri(d)}
                                  </option>
                                ))}
                              </select>
                              <select
                                value={editDiwId}
                                onChange={(e) => {
                                  setEditDiwId(e.target.value);
                                  setEditUnitId('');
                                }}
                                className="w-full h-8 px-2 text-xs border border-slate-300 rounded bg-white cursor-pointer"
                              >
                                <option value="">{t('allDiwsOfDri')}</option>
                                {diws
                                  .filter((w) => !editDriId || w.driId === editDriId)
                                  .map((w) => (
                                    <option key={w.id} value={w.id}>
                                      {w.wilayaCode} · {locDiw(w)}
                                    </option>
                                  ))}
                              </select>
                              <select
                                value={editUnitId}
                                onChange={(e) => setEditUnitId(e.target.value)}
                                className="w-full h-8 px-2 text-xs border border-slate-300 rounded bg-white cursor-pointer"
                              >
                                <option value="">{t('allUnitsOfDiw')}</option>
                                {units
                                  .filter((un) => (!editDiwId || un.diwId === editDiwId) && (!editDriId || un.driId === editDriId))
                                  .map((un) => (
                                    <option key={un.id} value={un.id}>
                                      {locUnit(un)}
                                    </option>
                                  ))}
                              </select>
                            </div>
                          ) : (
                            <div className="text-slate-600">
                              {driLabel} · {diwLabel} · {unitLabel}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 text-xs">
                          {isEditing ? (
                            <label className="inline-flex items-center gap-2 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={editActive}
                                disabled={u.uid === profile.uid}
                                onChange={(e) => setEditActive(e.target.checked)}
                                className="rounded border-slate-300 text-emerald-700"
                              />
                              <span>{t('active')}</span>
                            </label>
                          ) : (
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium ${
                                u.active
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : 'bg-red-50 text-red-700 border border-red-200'
                              }`}
                            >
                              {u.active
                                ? t('active')
                                : language === 'ar'
                                  ? 'معطّل'
                                  : language === 'en'
                                    ? 'Deactivated'
                                    : 'Désactivé'}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right rtl:text-left whitespace-nowrap">
                          {isEditing ? (
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleSaveUserRbac(u)}
                                className="px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-md cursor-pointer"
                              >
                                {t('saveData')}
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingUserId('')}
                                className="px-2.5 py-1.5 text-xs text-slate-600 border border-slate-200 rounded-md cursor-pointer hover:bg-slate-50"
                              >
                                {t('cancel')}
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => startEditUser(u)}
                                className="px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 hover:bg-slate-50 rounded-md cursor-pointer"
                              >
                                {t('editRole')}
                              </button>
                              {u.uid !== profile.uid && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setResetTarget(u);
                                    setResetPasswordVal('');
                                    setResetPasswordConfirm('');
                                    setShowResetPassword(false);
                                    setResetModalError(null);
                                  }}
                                  title={
                                    language === 'ar'
                                      ? 'إعادة تعيين كلمة المرور'
                                      : language === 'en'
                                        ? 'Reset password'
                                        : 'Réinitialiser le mot de passe'
                                  }
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 hover:bg-amber-100/70 rounded-md transition-colors cursor-pointer"
                                >
                                  <KeyRound className="w-3.5 h-3.5" />
                                  <span>
                                    {language === 'ar'
                                      ? 'كلمة المرور'
                                      : language === 'en'
                                        ? 'Reset password'
                                        : 'Réinitialiser MDP'}
                                  </span>
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={u.uid === profile.uid || togglingUserId === u.uid}
                                onClick={() => void handleToggleUserActive(u)}
                                title={
                                  u.uid === profile.uid
                                    ? language === 'ar'
                                      ? 'الحساب الحالي'
                                      : language === 'en'
                                        ? 'Current session account'
                                        : 'Compte connecté actuel'
                                    : u.active
                                      ? language === 'ar'
                                        ? 'تعطيل المستخدم'
                                        : language === 'en'
                                          ? 'Deactivate user'
                                          : 'Désactiver l’utilisateur'
                                      : language === 'ar'
                                        ? 'تفعيل المستخدم'
                                        : language === 'en'
                                          ? 'Activate user'
                                          : 'Activer l’utilisateur'
                                }
                                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer ${
                                  u.active
                                    ? 'text-red-700 bg-red-50 border-red-200 hover:bg-red-100/70'
                                    : 'text-emerald-700 bg-emerald-50 border-emerald-200 hover:bg-emerald-100/70'
                                }`}
                              >
                                {u.active ? (
                                  <>
                                    <UserX className="w-3.5 h-3.5" />
                                    <span>
                                      {language === 'ar'
                                        ? 'تعطيل'
                                        : language === 'en'
                                          ? 'Deactivate'
                                          : 'Désactiver'}
                                    </span>
                                  </>
                                ) : (
                                  <>
                                    <UserCheck className="w-3.5 h-3.5" />
                                    <span>
                                      {language === 'ar'
                                        ? 'تفعيل'
                                        : language === 'en'
                                          ? 'Activate'
                                          : 'Activer'}
                                    </span>
                                  </>
                                )}
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'audit' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Shield className="w-5 h-5 text-emerald-700" />
              <div>
                <h2 className="text-base font-semibold text-slate-900">{t('auditTitle')}</h2>
                <p className="text-xs text-slate-500">
                  {t('auditSubtitle')}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => exportAuditLogsToExcel(auditLogs, 'dgi-audit-logs')}
                disabled={auditLogs.length === 0}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100/80 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                {t('exportExcel')}
              </button>
              <button
                type="button"
                onClick={() => void exportAuditLogsTableToPdf(auditLogs, 'dgi-audit-logs', language)}
                disabled={auditLogs.length === 0}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5" />
                {t('exportPdf')}
              </button>
              <button
                type="button"
                onClick={() => setPrintTarget('audit')}
                disabled={auditLogs.length === 0}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                {t('printReport')}
              </button>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm rtl:text-right">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                  <th className="py-3 px-4">{t('timestamp')}</th>
                  <th className="py-3 px-4">{t('actor')}</th>
                  <th className="py-3 px-4">{t('actionCol')}</th>
                  <th className="py-3 px-4">{t('detailCol')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {auditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4 font-mono tabular-nums text-slate-500 whitespace-nowrap">
                      {log.createdAt
                        ? new Date(log.createdAt).toLocaleString(language === 'ar' ? 'ar-DZ' : language === 'en' ? 'en-US' : 'fr-DZ')
                        : t('justNow')}
                    </td>
                    <td className="py-2.5 px-4">
                      <span className="font-medium text-slate-900">{log.actorName}</span>{' '}
                      <span className="text-slate-500">({formatRoleLabel(log.actorRole, language)})</span>
                    </td>
                    <td className="py-2.5 px-4 font-mono text-slate-700">{log.action}</td>
                    <td className="py-2.5 px-4 text-slate-700">{log.summary}</td>
                  </tr>
                ))}
                {auditLogs.length === 0 && (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-sm text-slate-500">
                      {t('noAuditLogs')}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'datasource' && <AdminDataSourcePanel />}

      {printTarget === 'structures' && (
        <PrintPreviewModal
          open
          onClose={() => setPrintTarget(null)}
          title={t('directoryTitle')}
          subtitle={`${filteredUnits.length} ${t('structuresCount')} · ${dris.length} DRI · ${diws.length} DIW`}
          pdfTitle="Referentiel National des Structures Fiscales"
          pdfSubtitle={`${filteredUnits.length} structures | ${dris.length} DRI | ${diws.length} DIW`}
          pdfFilename="dgi-structures"
          defaultOrientation="landscape"
          columns={[
            { header: t('codeCol'), width: 24 },
            { header: 'SAP ID', width: 24 },
            { header: t('entityStructure') },
            { header: t('typeCol'), width: 28 },
            { header: t('diw') },
            { header: t('dri') },
            { header: t('status'), width: 18, highlight: true },
          ]}
          rows={filteredUnits.map((u) => {
            const diwObj = diws.find((w) => w.id === u.diwId);
            const locDiwName = locDiw({ name: u.diwName, wilayaCode: diwObj?.wilayaCode || '' });
            const locDriName = locDri({ name: u.driName, region: '' });
            return {
              id: u.id,
              cells: [
                u.code,
                u.sapId ?? '-',
                locUnit(u),
                formatUnitTypeLabel(u.type, u.sviSubType, language),
                locDiwName,
                locDriName,
                u.active ? t('active') : t('inactive'),
              ],
              subtexts: [undefined, undefined, u.sviName || undefined],
              pdfCells:
                language === 'ar'
                  ? [
                      u.code,
                      u.sapId ?? '-',
                      u.name,
                      u.type === 'SVI' ? `SVI ${u.sviSubType}` : u.type,
                      `${diwObj?.wilayaCode ?? ''} ${u.diwName}`.trim(),
                      u.driName,
                      u.active ? 'Actif' : 'Inactif',
                    ]
                  : undefined,
            };
          })}
        />
      )}

      {printTarget === 'users' && (
        <PrintPreviewModal
          open
          onClose={() => setPrintTarget(null)}
          title={t('rbacTitle')}
          subtitle={`${users.length} ${t('usersTab').toLowerCase()}`}
          pdfTitle="Habilitations & Comptes Utilisateurs (RBAC)"
          pdfSubtitle={`${users.length} comptes enregistres`}
          pdfFilename="dgi-utilisateurs-rbac"
          defaultOrientation="landscape"
          columns={[
            { header: t('userCol') },
            { header: 'E-mail' },
            { header: t('roleCol'), width: 26 },
            { header: t('territoryCol') },
            { header: t('status'), width: 22, highlight: true },
          ]}
          rows={users.map((u) => {
            const driObj = dris.find((d) => d.id === u.driId);
            const diwObj = diws.find((w) => w.id === u.diwId);
            const unitObj = units.find((un) => un.id === u.unitId);
            const driLabel = driObj ? locDri(driObj) : t('allDris');
            const diwLabel = diwObj ? locDiw(diwObj) : t('allDiws');
            const unitLabel = unitObj ? locUnit(unitObj) : t('allStructures');
            return {
              id: u.uid,
              cells: [
                u.displayName,
                u.email,
                formatRoleLabel(u.role, language),
                `${driLabel} · ${diwLabel} · ${unitLabel}`,
                u.active ? t('active') : t('inactive'),
              ],
              pdfCells:
                language === 'ar'
                  ? [
                      u.displayName,
                      u.email,
                      u.role.toUpperCase(),
                      [
                        driObj?.name ?? 'National',
                        diwObj?.name ?? 'Toutes DIW',
                        unitObj?.name ?? 'Toutes structures',
                      ].join(' / '),
                      u.active ? 'Actif' : 'Desactive',
                    ]
                  : undefined,
            };
          })}
        />
      )}

      {printTarget === 'audit' && (
        <PrintPreviewModal
          open
          onClose={() => setPrintTarget(null)}
          title={t('auditTitle')}
          subtitle={`${auditLogs.length} ${t('linesCount')}`}
          pdfTitle="Journal d'Activite & Audit"
          pdfSubtitle={`${auditLogs.length} evenements`}
          pdfFilename="dgi-audit-logs"
          defaultOrientation="landscape"
          columns={[
            { header: t('timestamp'), width: 34 },
            { header: t('actor'), width: 42 },
            { header: t('roleCol'), width: 20 },
            { header: t('actionCol'), width: 34, highlight: true },
            { header: t('detailCol') },
          ]}
          rows={auditLogs.map((log) => ({
            id: log.id,
            cells: [
              log.createdAt
                ? new Date(log.createdAt).toLocaleString(
                    language === 'ar' ? 'ar-DZ' : language === 'en' ? 'en-US' : 'fr-DZ',
                  )
                : t('justNow'),
              log.actorName,
              formatRoleLabel(log.actorRole, language),
              log.action,
              log.summary,
            ],
              pdfCells:
              language === 'ar'
                ? [
                    log.createdAt ? new Date(log.createdAt).toLocaleString('fr-FR') : '-',
                    log.actorName,
                    log.actorRole,
                    log.action,
                    log.summary,
                  ]
                : undefined,
          }))}
        />
      )}

      {resetTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-label={
            language === 'ar'
              ? 'إعادة تعيين كلمة المرور'
              : language === 'en'
                ? 'Reset user password'
                : 'Réinitialiser le mot de passe'
          }
        >
          <div className="bg-white border border-slate-200 rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <KeyRound className="w-5 h-5 text-amber-600 shrink-0" />
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-slate-900 truncate">
                    {language === 'ar'
                      ? 'إعادة تعيين كلمة مرور المستخدم'
                      : language === 'en'
                        ? 'Reset User Password'
                        : 'Réinitialiser le mot de passe utilisateur'}
                  </h3>
                  <p className="text-xs text-slate-500 truncate">
                    {resetTarget.displayName} · {resetTarget.email}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
                aria-label={t('closeModal')}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setResetModalError(null);
                if (resetPasswordVal.length < 6) {
                  setResetModalError(
                    language === 'ar'
                      ? 'يجب أن تتكون كلمة المرور من 6 أحرف على الأقل.'
                      : language === 'en'
                        ? 'Password must contain at least 6 characters.'
                        : 'Le mot de passe doit contenir au moins 6 caractères.',
                  );
                  return;
                }
                if (resetPasswordVal !== resetPasswordConfirm) {
                  setResetModalError(
                    language === 'ar'
                      ? 'كلمتا المرور غير متطابقتين.'
                      : language === 'en'
                        ? 'Passwords do not match.'
                        : 'Les mots de passe ne correspondent pas.',
                  );
                  return;
                }
                setResetBusy(true);
                try {
                  await apiClient.resetUserPassword({
                    uid: resetTarget.uid,
                    newPassword: resetPasswordVal,
                  });
                  await refreshData();
                  setFeedback({
                    type: 'success',
                    text:
                      language === 'ar'
                        ? `تمت إعادة تعيين كلمة المرور للمستخدم ${resetTarget.displayName}.`
                        : language === 'en'
                          ? `Password reset for ${resetTarget.displayName}.`
                          : `Mot de passe réinitialisé pour ${resetTarget.displayName} (${resetTarget.email}).`,
                  });
                  setResetTarget(null);
                } catch (err) {
                  setResetModalError(
                    err instanceof Error ? err.message : 'Erreur lors de la réinitialisation.',
                  );
                } finally {
                  setResetBusy(false);
                }
              }}
              className="p-5 space-y-4"
            >
              {resetModalError && (
                <div className="p-3 rounded-lg border border-red-200 bg-red-50 text-xs text-red-700">
                  {resetModalError}
                </div>
              )}

              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label htmlFor="admin-reset-pw" className="text-xs font-medium text-slate-700">
                    {language === 'ar'
                      ? 'كلمة المرور الجديدة'
                      : language === 'en'
                        ? 'New password'
                        : 'Nouveau mot de passe'}
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$';
                      const bytes = new Uint32Array(12);
                      crypto.getRandomValues(bytes);
                      const generated = Array.from(bytes, (b) => chars[b % chars.length]).join('');
                      setResetPasswordVal(generated);
                      setResetPasswordConfirm(generated);
                      setShowResetPassword(true);
                    }}
                    className="text-[11px] font-medium text-emerald-700 hover:underline cursor-pointer"
                  >
                    {language === 'ar'
                      ? 'توليد تلقائي'
                      : language === 'en'
                        ? 'Generate'
                        : 'Générer'}
                  </button>
                </div>
                <div className="relative">
                  <input
                    id="admin-reset-pw"
                    type={showResetPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    dir="ltr"
                    value={resetPasswordVal}
                    onChange={(e) => setResetPasswordVal(e.target.value)}
                    placeholder="••••••••"
                    className="w-full h-10 ps-3 pe-10 text-sm font-mono bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                  <button
                    type="button"
                    onClick={() => setShowResetPassword((v) => !v)}
                    className="absolute inset-y-0 end-0 px-3 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer"
                    aria-label={showResetPassword ? 'Masquer' : 'Afficher'}
                  >
                    {showResetPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="admin-reset-pw-confirm" className="block text-xs font-medium text-slate-700 mb-1">
                  {language === 'ar'
                    ? 'تأكيد كلمة المرور'
                    : language === 'en'
                      ? 'Confirm password'
                      : 'Confirmer le mot de passe'}
                </label>
                <input
                  id="admin-reset-pw-confirm"
                  type={showResetPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  dir="ltr"
                  value={resetPasswordConfirm}
                  onChange={(e) => setResetPasswordConfirm(e.target.value)}
                  placeholder="••••••••"
                  className="w-full h-10 px-3 text-sm font-mono bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setResetTarget(null)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
                >
                  {t('cancel')}
                </button>
                <button
                  type="submit"
                  disabled={resetBusy}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 rounded-lg cursor-pointer"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  {resetBusy
                    ? t('saving')
                    : language === 'ar'
                      ? 'تحديث كلمة المرور'
                      : language === 'en'
                        ? 'Reset password'
                        : 'Réinitialiser'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
