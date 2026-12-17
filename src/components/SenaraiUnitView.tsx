import { useMemo, useState } from 'react';
import {
  Folder,
  Pencil,
  Check,
  X,
  Plus,
  Trash2,
  ArrowRight,
  Search,
  CloudUpload,
} from 'lucide-react';
import { UNIT_FOLDERS, UNIT_FOLDER_THEMES } from '../constants/kokurikulumData';
import type { KokurikulumUnit, UnitCategory } from '../types';

interface SenaraiUnitViewProps {
  units: KokurikulumUnit[];
  persistedUnitIds: Set<string>;
  canEdit: boolean;
  onSelectUnit: (unit: KokurikulumUnit) => void;
  onRenameUnit: (unit: KokurikulumUnit, newName: string) => Promise<void>;
  onCreateUnit: (name: string, category: UnitCategory) => Promise<void>;
  onDeleteUnit: (unitId: string) => Promise<void>;
  onSyncAllUnits: () => Promise<void>;
}

export function SenaraiUnitView({
  units,
  persistedUnitIds,
  canEdit,
  onSelectUnit,
  onRenameUnit,
  onCreateUnit,
  onDeleteUnit,
  onSyncAllUnits,
}: SenaraiUnitViewProps) {
  const [activeFolder, setActiveFolder] = useState<'semua' | UnitCategory>('semua');
  const [search, setSearch] = useState('');
  const [editingUnitId, setEditingUnitId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [addingFolder, setAddingFolder] = useState<UnitCategory | null>(null);
  const [newUnitName, setNewUnitName] = useState('');
  const [busy, setBusy] = useState(false);

  const unsyncedCount = useMemo(
    () => units.filter((u) => !persistedUnitIds.has(u.id)).length,
    [units, persistedUnitIds]
  );

  const startEdit = (unit: KokurikulumUnit) => {
    setEditingUnitId(unit.id);
    setEditName(unit.name);
  };

  const commitEdit = async (unit: KokurikulumUnit) => {
    if (!editName.trim()) {
      setEditingUnitId(null);
      return;
    }
    setBusy(true);
    try {
      await onRenameUnit(unit, editName.trim());
      setEditingUnitId(null);
    } finally {
      setBusy(false);
    }
  };

  const handleAddUnit = async (e: React.FormEvent, category: UnitCategory) => {
    e.preventDefault();
    if (!newUnitName.trim()) return;
    setBusy(true);
    try {
      await onCreateUnit(newUnitName.trim(), category);
      setNewUnitName('');
      setAddingFolder(null);
    } finally {
      setBusy(false);
    }
  };

  const handleSyncAll = async () => {
    setBusy(true);
    try {
      await onSyncAllUnits();
    } finally {
      setBusy(false);
    }
  };

  const visibleFolders = UNIT_FOLDERS.filter((f) =>
    activeFolder === 'semua' ? true : f.id === activeFolder
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white/95 backdrop-blur-sm border border-slate-200 rounded-xl p-5">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            Senarai Unit Kokurikulum (4 Folder Induk)
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            {canEdit
              ? 'Klik mana-mana unit untuk mengurus fail unit. Nama setiap unit boleh disunting terus.'
              : 'Klik mana-mana unit untuk melihat fail dan rekod kokurikulum.'}
          </p>
        </div>
        {canEdit && unsyncedCount > 0 && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleSyncAll()}
            className="inline-flex items-center gap-2 px-4 py-2 border border-slate-300 bg-white text-slate-700 text-sm font-medium rounded-lg hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
          >
            <CloudUpload className="w-4 h-4 text-[#0B3B8C]" />
            <span>Simpan Semua {unsyncedCount} Unit ke Pangkalan Data</span>
          </button>
        )}
      </div>

      {/* Folder Tabs & Search */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white/95 backdrop-blur-sm border border-slate-200 rounded-xl p-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => setActiveFolder('semua')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeFolder === 'semua'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Semua Folder ({units.length})
          </button>
          {UNIT_FOLDERS.map((folder) => {
            const count = units.filter((u) => u.category === folder.id).length;
            const theme = UNIT_FOLDER_THEMES[folder.id];
            return (
              <button
                key={folder.id}
                type="button"
                onClick={() => setActiveFolder(folder.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeFolder === folder.id
                    ? theme.tabActive
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {folder.code}) {folder.label} ({count})
              </button>
            );
          })}
        </div>

        <div className="relative min-w-[240px] flex-1 max-w-xs">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama unit..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B3B8C]"
          />
        </div>
      </div>

      {/* 4 Folders */}
      <div className="space-y-8">
        {visibleFolders.map((folder) => {
          const folderUnits = units
            .filter((u) => u.category === folder.id)
            .filter((u) =>
              !search.trim()
                ? true
                : u.name.toLowerCase().includes(search.trim().toLowerCase())
            )
            .sort((a, b) => a.order - b.order);

          const theme = UNIT_FOLDER_THEMES[folder.id];

          return (
            <section
              key={folder.id}
              className={`border rounded-xl p-6 space-y-5 shadow-xs ${theme.boxBg} ${theme.topBar}`}
            >
              <div className={`flex flex-wrap items-start justify-between gap-4 border-b pb-4 ${theme.headerBorder}`}>
                <div className="flex items-start gap-3">
                  <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${theme.iconBg}`}>
                    <Folder className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className={`text-base font-bold ${theme.titleText}`}>
                      {folder.code}) {folder.label}
                    </h3>
                    <p className={`text-xs mt-0.5 ${theme.descText}`}>
                      {folder.description} ·{' '}
                      <span className="font-mono tabular-nums font-semibold">
                        {folderUnits.length} unit
                      </span>{' '}
                      ·{' '}
                      <span>
                        {folder.hasPerlembagaan
                          ? '8 Sub-Fail (Termasuk Perlembagaan)'
                          : '7 Sub-Fail (Tanpa Perlembagaan)'}
                      </span>
                    </p>
                  </div>
                </div>

                {canEdit && (
                  <button
                    type="button"
                    onClick={() => {
                      setAddingFolder(addingFolder === folder.id ? null : folder.id);
                      setNewUnitName('');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-slate-300 bg-white/90 text-xs font-semibold text-slate-800 rounded-lg hover:bg-white whitespace-nowrap shrink-0 cursor-pointer shadow-2xs"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Tambah Unit</span>
                  </button>
                )}
              </div>

              {canEdit && addingFolder === folder.id && (
                <form
                  onSubmit={(e) => void handleAddUnit(e, folder.id)}
                  className="flex flex-wrap items-center gap-2 bg-white/85 border border-slate-200 rounded-lg p-3"
                >
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={newUnitName}
                    onChange={(e) => setNewUnitName(e.target.value)}
                    placeholder={`Nama unit baharu dalam ${folder.label}...`}
                    className="flex-1 min-w-[200px] px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-md"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="px-3.5 py-1.5 bg-slate-900 text-white text-xs font-medium rounded-md hover:bg-slate-800 cursor-pointer"
                  >
                    Simpan
                  </button>
                  <button
                    type="button"
                    onClick={() => setAddingFolder(null)}
                    className="px-3 py-1.5 text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
                  >
                    Batal
                  </button>
                </form>
              )}

              {folderUnits.length === 0 ? (
                <p className="text-sm text-slate-600 py-4 text-center">
                  Tiada unit sepadan dengan carian dalam folder ini.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {folderUnits.map((unit, idx) => {
                    const isEditing = editingUnitId === unit.id;
                    return (
                      <div
                        key={unit.id}
                        className={`border rounded-lg p-3.5 flex items-center justify-between gap-2 transition-colors shadow-2xs ${theme.unitCard}`}
                      >
                        {isEditing ? (
                          <div className="flex items-center gap-1.5 flex-1">
                            <input
                              type="text"
                              autoFocus
                              maxLength={120}
                              value={editName}
                              onChange={(e) => setEditName(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') void commitEdit(unit);
                                if (e.key === 'Escape') setEditingUnitId(null);
                              }}
                              className="flex-1 min-w-0 px-2.5 py-1 text-sm border border-teal-600 rounded focus:outline-none"
                            />
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void commitEdit(unit)}
                              className="p-1.5 text-emerald-700 hover:bg-emerald-50 rounded cursor-pointer"
                              title="Simpan Nama"
                            >
                              <Check className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingUnitId(null)}
                              className="p-1.5 text-slate-400 hover:bg-slate-100 rounded cursor-pointer"
                              title="Batal"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => onSelectUnit(unit)}
                              className="flex items-center gap-2.5 text-left min-w-0 flex-1 group cursor-pointer"
                            >
                              <span className="text-xs font-mono text-slate-400 tabular-nums w-5 shrink-0">
                                {String(idx + 1).padStart(2, '0')}
                              </span>
                              <span className="text-sm font-medium text-slate-900 group-hover:text-teal-700 truncate">
                                {unit.name}
                              </span>
                            </button>
                            <div className="flex items-center gap-1 shrink-0">
                              {canEdit && (
                                <button
                                  type="button"
                                  onClick={() => startEdit(unit)}
                                  title="Edit / Ubah Nama Unit"
                                  className="p-1.5 text-slate-400 hover:text-slate-800 rounded hover:bg-slate-100 cursor-pointer"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                              )}
                              {canEdit && persistedUnitIds.has(unit.id) && (
                                <button
                                  type="button"
                                  onClick={() => void onDeleteUnit(unit.id)}
                                  title="Padam Unit"
                                  className="p-1.5 text-slate-400 hover:text-red-600 rounded hover:bg-red-50 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => onSelectUnit(unit)}
                                title="Buka Fail Unit"
                                className="p-1.5 text-slate-500 hover:text-[#0B3B8C] rounded hover:bg-blue-50 cursor-pointer"
                              >
                                <ArrowRight className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
