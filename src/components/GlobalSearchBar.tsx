import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  BarChart3,
  Building2,
  FilePlus2,
  FileText,
  Map as MapIcon,
  Search,
  Settings2,
  Users,
  X,
} from 'lucide-react';
import { useDgi } from '../context/DgiContext';
import type { Language } from '../lib/i18n';
import { formatInt, formatPct, formatPeriod, formatRoleLabel, safeRate } from '../lib/kpi';

type ResultKind = 'report' | 'dri' | 'diw' | 'unit' | 'declaration' | 'user';

interface SearchResultItem {
  id: string;
  kind: ResultKind;
  title: string;
  subtitle: string;
  badge?: string;
  onSelect: () => void;
}

const SEARCH_COPY: Record<
  Language,
  {
    placeholder: string;
    noResults: string;
    reportsGroup: string;
    territoriesGroup: string;
    recordsGroup: string;
    usersGroup: string;
    hint: string;
    clear: string;
  }
> = {
  fr: {
    placeholder: 'Rechercher un rapport, DRI, DIW, structure, période...',
    noResults: 'Aucun enregistrement ou rapport trouvé.',
    reportsGroup: 'Rapports & Espaces',
    territoriesGroup: 'Directions (DRI / DIW)',
    recordsGroup: 'Structures & Déclarations Fiscales',
    usersGroup: 'Utilisateurs',
    hint: 'Tapez un nom de wilaya, DRI, structure (CPI, CDI, SVI), code ou période (ex: 2026-11).',
    clear: 'Effacer la recherche',
  },
  ar: {
    placeholder: 'ابحث عن تقرير، مديرية، هيكل جبائي أو فترة...',
    noResults: 'لم يتم العثور على أي سجل أو تقرير مطابق.',
    reportsGroup: 'التقارير والفضاءات',
    territoriesGroup: 'المديريات (DRI / DIW)',
    recordsGroup: 'الهياكل والتصريحات الجبائية',
    usersGroup: 'المستخدمون',
    hint: 'اكتب اسم ولاية أو مديرية أو هيكل (CPI, CDI, SVI) أو فترة (مثل 2026-11).',
    clear: 'مسح البحث',
  },
  en: {
    placeholder: 'Search reports, DRI, DIW, tax office, period...',
    noResults: 'No matching fiscal records or reports found.',
    reportsGroup: 'Reports & Workspaces',
    territoriesGroup: 'Directions (DRI / DIW)',
    recordsGroup: 'Tax Offices & Fiscal Records',
    usersGroup: 'Users',
    hint: 'Type a wilaya, DRI, office (CPI, CDI, SVI), code, or period (e.g. 2026-11).',
    clear: 'Clear search',
  },
};

export function GlobalSearchBar() {
  const {
    profile,
    dris,
    diws,
    units,
    declarations,
    users,
    language,
    t,
    locDri,
    locDiw,
    locUnit,
    navigateWithSearchFocus,
  } = useDgi();

  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [highlightedIdx, setHighlightedIdx] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const copy = SEARCH_COPY[language];

  // Keyboard shortcuts: Ctrl/Cmd+K or "/" focuses search; Esc closes dropdown
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      } else if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA' &&
        document.activeElement?.tagName !== 'SELECT'
      ) {
        e.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      } else if (e.key === 'Escape') {
        setOpen(false);
        inputRef.current?.blur();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    const onMouseDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onMouseDown);
    return () => document.removeEventListener('mousedown', onMouseDown);
  }, [open]);

  const groupedResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    const isAgentOnly = profile?.role === 'agent';
    const canDg = profile?.role === 'dg' || profile?.role === 'admin';
    const isAdmin = profile?.role === 'admin';

    const reports: SearchResultItem[] = [];
    const territories: SearchResultItem[] = [];
    const records: SearchResultItem[] = [];
    const matchedUsers: SearchResultItem[] = [];

    const reportCandidates: {
      id: string;
      visible: boolean;
      title: string;
      subtitle: string;
      keywords: string;
      onSelect: () => void;
    }[] = [
      {
        id: 'ws-dg',
        visible: canDg,
        title: t('navDg'),
        subtitle: t('dgSubtitle'),
        keywords: 'dashboard rapport kpi synthese indicateurs dg',
        onSelect: () => navigateWithSearchFocus({ workspace: 'dg' }),
      },
      {
        id: 'ws-carte',
        visible: canDg,
        title: t('navMap'),
        subtitle: t('mapSubtitle'),
        keywords: 'carte wilaya map algerie 58',
        onSelect: () => navigateWithSearchFocus({ workspace: 'carte' }),
      },
      {
        id: 'ws-agent',
        visible: isAgentOnly || isAdmin,
        title: t('navAgent'),
        subtitle: t('historySubtitle'),
        keywords: 'saisie declaration formulaire import excel agent',
        onSelect: () => navigateWithSearchFocus({ workspace: 'agent' }),
      },
      {
        id: 'ws-admin',
        visible: isAdmin,
        title: t('navAdmin'),
        subtitle: t('rbacSubtitle'),
        keywords: 'administration rbac utilisateurs structures catalogue',
        onSelect: () => navigateWithSearchFocus({ workspace: 'admin', adminTab: 'structures' }),
      },
      {
        id: 'ws-activity',
        visible: isAdmin,
        title: t('navActivity'),
        subtitle: t('auditSubtitle'),
        keywords: 'journal activite logs audit securite mot de passe',
        onSelect: () => navigateWithSearchFocus({ workspace: 'activity' }),
      },
    ];

    for (const r of reportCandidates) {
      if (!r.visible) continue;
      if (
        !q ||
        r.title.toLowerCase().includes(q) ||
        r.subtitle.toLowerCase().includes(q) ||
        r.keywords.includes(q)
      ) {
        reports.push({
          id: r.id,
          kind: 'report',
          title: r.title,
          subtitle: r.subtitle,
          onSelect: r.onSelect,
        });
      }
    }

    if (q.length > 0) {
      // DRIs
      if (canDg) {
        for (const dri of dris) {
          const locName = locDri(dri);
          const hay = `${dri.code} ${dri.name} ${dri.region} ${locName}`.toLowerCase();
          if (hay.includes(q)) {
            territories.push({
              id: `dri-${dri.id}`,
              kind: 'dri',
              title: locName,
              subtitle: `${dri.code} · ${dri.region}`,
              badge: 'DRI',
              onSelect: () =>
                navigateWithSearchFocus({
                  workspace: 'dg',
                  driId: dri.id,
                  diwId: 'ALL',
                  drillLevel: 'diw',
                  queryText: '',
                }),
            });
          }
          if (territories.length >= 6) break;
        }
      }

      // DIWs
      if (canDg && territories.length < 10) {
        for (const diw of diws) {
          const locName = locDiw(diw);
          const hay = `${diw.code} ${diw.wilayaCode} ${diw.name} ${diw.driName} ${locName}`.toLowerCase();
          if (hay.includes(q)) {
            territories.push({
              id: `diw-${diw.id}`,
              kind: 'diw',
              title: `${diw.wilayaCode} · ${locName}`,
              subtitle: diw.driName,
              badge: 'DIW',
              onSelect: () =>
                navigateWithSearchFocus({
                  workspace: 'dg',
                  driId: diw.driId,
                  diwId: diw.id,
                  drillLevel: 'unit',
                  queryText: '',
                }),
            });
          }
          if (territories.length >= 10) break;
        }
      }

      // Declarations (Fiscal Records)
      for (const decl of declarations) {
        const hay = `${decl.period} ${decl.unitName} ${decl.diwName} ${decl.driName} ${decl.unitType} ${decl.sviSubType} ${decl.status} ${decl.observations}`.toLowerCase();
        if (hay.includes(q)) {
          const pop = decl.popPmReel + decl.popPmForfait + decl.popPpReel + decl.popPpForfait;
          const telDecl =
            decl.telDeclPmReel + decl.telDeclPmForfait + decl.telDeclPpReel + decl.telDeclPpForfait;
          const rate = safeRate(telDecl, pop);
          const unitObj = units.find((u) => u.id === decl.unitId);
          const locU = locUnit({
            name: decl.unitName,
            type: decl.unitType,
            sviName: unitObj?.sviName,
          });
          records.push({
            id: `decl-${decl.id}`,
            kind: 'declaration',
            title: `${locU} · ${formatPeriod(decl.period, language)}`,
            subtitle: `${decl.diwName} · Pop: ${formatInt(pop)} · ${formatPct(rate)}`,
            badge: decl.unitType,
            onSelect: () => {
              if (isAgentOnly) {
                navigateWithSearchFocus({
                  workspace: 'agent',
                  driId: decl.driId,
                  diwId: decl.diwId,
                  unitId: decl.unitId,
                  period: decl.period,
                });
              } else {
                navigateWithSearchFocus({
                  workspace: 'dg',
                  driId: decl.driId,
                  diwId: decl.diwId,
                  period: decl.period,
                  drillLevel: 'unit',
                  queryText: decl.unitName,
                });
              }
            },
          });
          if (records.length >= 8) break;
        }
      }

      // Units fallback (for structures without declarations matching query)
      if (records.length < 8) {
        const seenUnitIds = new Set(records.map((r) => r.id));
        for (const u of units) {
          if (seenUnitIds.has(`unit-${u.id}`)) continue;
          const locU = locUnit(u);
          const hay = `${u.code} ${u.sapId ?? ''} ${u.name} ${u.diwName} ${u.driName} ${u.type} ${locU}`.toLowerCase();
          if (hay.includes(q)) {
            records.push({
              id: `unit-${u.id}`,
              kind: 'unit',
              title: locU,
              subtitle: `${u.code} · ${u.diwName} · ${u.driName}`,
              badge: u.type,
              onSelect: () => {
                if (isAgentOnly) {
                  navigateWithSearchFocus({
                    workspace: 'agent',
                    driId: u.driId,
                    diwId: u.diwId,
                    unitId: u.id,
                  });
                } else {
                  navigateWithSearchFocus({
                    workspace: 'dg',
                    driId: u.driId,
                    diwId: u.diwId,
                    drillLevel: 'unit',
                    queryText: u.name,
                  });
                }
              },
            });
          }
          if (records.length >= 10) break;
        }
      }

      // Users (admin only)
      if (isAdmin) {
        for (const u of users) {
          const hay = `${u.displayName} ${u.email} ${u.role}`.toLowerCase();
          if (hay.includes(q)) {
            matchedUsers.push({
              id: `usr-${u.uid}`,
              kind: 'user',
              title: u.displayName,
              subtitle: `${u.email} · ${formatRoleLabel(u.role, language)}`,
              badge: u.active ? 'ACTIF' : 'INACTIF',
              onSelect: () =>
                navigateWithSearchFocus({
                  workspace: 'admin',
                  adminTab: 'users',
                  queryText: u.email,
                }),
            });
          }
          if (matchedUsers.length >= 5) break;
        }
      }
    }

    return { reports, territories, records, matchedUsers };
  }, [
    query,
    profile,
    dris,
    diws,
    units,
    declarations,
    users,
    language,
    t,
    locDri,
    locDiw,
    locUnit,
    navigateWithSearchFocus,
  ]);

  const flatResults = useMemo(
    () => [
      ...groupedResults.reports,
      ...groupedResults.territories,
      ...groupedResults.records,
      ...groupedResults.matchedUsers,
    ],
    [groupedResults],
  );

  useEffect(() => {
    setHighlightedIdx(0);
  }, [query]);

  const handleSelectItem = (item: SearchResultItem) => {
    item.onSelect();
    setOpen(false);
    setQuery('');
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open) {
      if (e.key === 'ArrowDown') setOpen(true);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (flatResults.length > 0) {
        setHighlightedIdx((idx) => (idx + 1) % flatResults.length);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (flatResults.length > 0) {
        setHighlightedIdx((idx) => (idx - 1 + flatResults.length) % flatResults.length);
      }
    } else if (e.key === 'Enter' && flatResults[highlightedIdx]) {
      e.preventDefault();
      handleSelectItem(flatResults[highlightedIdx]);
    }
  };

  const renderIcon = (item: SearchResultItem) => {
    if (item.id === 'ws-dg') return <BarChart3 className="w-4 h-4 text-emerald-700 shrink-0" />;
    if (item.id === 'ws-carte') return <MapIcon className="w-4 h-4 text-emerald-700 shrink-0" />;
    if (item.id === 'ws-agent') return <FilePlus2 className="w-4 h-4 text-emerald-700 shrink-0" />;
    if (item.id === 'ws-admin') return <Settings2 className="w-4 h-4 text-emerald-700 shrink-0" />;
    if (item.id === 'ws-activity') return <Activity className="w-4 h-4 text-emerald-700 shrink-0" />;
    if (item.kind === 'dri' || item.kind === 'diw' || item.kind === 'unit') {
      return <Building2 className="w-4 h-4 text-slate-500 shrink-0" />;
    }
    if (item.kind === 'user') return <Users className="w-4 h-4 text-blue-600 shrink-0" />;
    return <FileText className="w-4 h-4 text-emerald-700 shrink-0" />;
  };

  let runningIndex = 0;

  const renderGroup = (label: string, items: SearchResultItem[]) => {
    if (items.length === 0) return null;
    return (
      <div key={label} className="py-1">
        <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
          {label}
        </div>
        {items.map((item) => {
          const currentIdx = runningIndex++;
          const isHighlighted = currentIdx === highlightedIdx;
          return (
            <button
              key={item.id}
              type="button"
              onMouseEnter={() => setHighlightedIdx(currentIdx)}
              onClick={() => handleSelectItem(item)}
              className={`w-full text-start px-3 py-2 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                isHighlighted ? 'bg-emerald-50 text-emerald-900' : 'hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                {renderIcon(item)}
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-900 truncate">{item.title}</div>
                  <div className="text-[11px] text-slate-500 truncate">{item.subtitle}</div>
                </div>
              </div>
              {item.badge && (
                <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 shrink-0">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>
    );
  };

  return (
    <div ref={containerRef} className="relative flex-1 max-w-md min-w-[180px]">
      <div className="relative flex items-center">
        <Search className="w-4 h-4 text-slate-400 absolute start-3 pointer-events-none" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onKeyDown={handleInputKeyDown}
          placeholder={copy.placeholder}
          aria-label={copy.placeholder}
          className="w-full h-9 ps-9 pe-16 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-transparent transition-colors"
        />
        {query ? (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              inputRef.current?.focus();
            }}
            aria-label={copy.clear}
            className="absolute end-2 p-1 text-slate-400 hover:text-slate-600 rounded cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        ) : (
          <kbd
            dir="ltr"
            className="hidden sm:inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono text-slate-400 bg-white border border-slate-200 rounded absolute end-2 pointer-events-none"
          >
            Ctrl K
          </kbd>
        )}
      </div>

      {open && (
        <div className="absolute start-0 end-0 mt-1.5 bg-white border border-slate-200 rounded-xl shadow-xl z-50 max-h-[70vh] overflow-y-auto divide-y divide-slate-100">
          {flatResults.length === 0 ? (
            <div className="px-4 py-6 text-center text-xs text-slate-500">
              {copy.noResults}
            </div>
          ) : (
            <>
              {renderGroup(copy.reportsGroup, groupedResults.reports)}
              {renderGroup(copy.territoriesGroup, groupedResults.territories)}
              {renderGroup(copy.recordsGroup, groupedResults.records)}
              {renderGroup(copy.usersGroup, groupedResults.matchedUsers)}
            </>
          )}
          <div className="px-3 py-2 bg-slate-50 text-[11px] text-slate-500">
            {copy.hint}
          </div>
        </div>
      )}
    </div>
  );
}
