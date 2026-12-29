import React, { useMemo, useState } from 'react';
import {
  Copy,
  Check,
  QrCode,
  ExternalLink,
  Edit2,
  Trash2,
  Search,
  Folder,
  FolderOpen,
  FolderPlus,
  BarChart2,
  Plus,
  X,
  Layers,
  Inbox,
  Globe,
  ShoppingBag,
  Play,
  Music,
  Camera,
  Video,
  Link2,
  StickyNote,
  ArrowRight,
  Lock,
} from 'lucide-react';
import { DeepLink, SupportedPlatform } from '../types/deepLink';
import { getPlatformName } from '../lib/deepLinkEngine';

interface LinksTableProps {
  links: DeepLink[];
  folders: string[];
  customBaseUrl?: string;
  isPro?: boolean;
  onOpenCreateModal: (preselectedFolder?: string) => void;
  onCreateFolder: (name: string) => Promise<void> | void;
  onRenameFolder: (oldName: string, newName: string) => Promise<void> | void;
  onDeleteFolder: (name: string) => Promise<void> | void;
  onEditLink: (link: DeepLink) => void;
  onUpdateLinkNotes?: (link: DeepLink, notes: string) => Promise<void> | void;
  onDeleteLink: (id: string) => void;
  onOpenQrModal: (link: DeepLink) => void;
  onOpenStatsModal: (link: DeepLink) => void;
}

interface FolderAccent {
  iconBox: string;
  iconBoxActive: string;
  rowActive: string;
  textLink: string;
  headerBg: string;
}

const FOLDER_ACCENTS: FolderAccent[] = [
  {
    iconBox: 'bg-violet-100/90 dark:bg-violet-500/20 text-violet-700 dark:text-violet-300',
    iconBoxActive: 'bg-violet-600 text-white shadow-sm shadow-violet-600/30',
    rowActive: 'bg-violet-50/90 dark:bg-violet-500/15 text-violet-900 dark:text-violet-100 ring-1 ring-violet-200/90 dark:ring-violet-500/30',
    textLink: 'text-violet-700 dark:text-violet-300',
    headerBg: 'bg-gradient-to-r from-violet-50/90 via-fuchsia-50/40 to-white dark:from-violet-950/40 dark:via-slate-900 dark:to-slate-900',
  },
  {
    iconBox: 'bg-rose-100/90 dark:bg-rose-500/20 text-rose-700 dark:text-rose-300',
    iconBoxActive: 'bg-rose-600 text-white shadow-sm shadow-rose-600/30',
    rowActive: 'bg-rose-50/90 dark:bg-rose-500/15 text-rose-900 dark:text-rose-100 ring-1 ring-rose-200/90 dark:ring-rose-500/30',
    textLink: 'text-rose-700 dark:text-rose-300',
    headerBg: 'bg-gradient-to-r from-rose-50/90 via-pink-50/40 to-white dark:from-rose-950/40 dark:via-slate-900 dark:to-slate-900',
  },
  {
    iconBox: 'bg-emerald-100/90 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300',
    iconBoxActive: 'bg-emerald-600 text-white shadow-sm shadow-emerald-600/30',
    rowActive: 'bg-emerald-50/90 dark:bg-emerald-500/15 text-emerald-900 dark:text-emerald-100 ring-1 ring-emerald-200/90 dark:ring-emerald-500/30',
    textLink: 'text-emerald-700 dark:text-emerald-300',
    headerBg: 'bg-gradient-to-r from-emerald-50/90 via-teal-50/40 to-white dark:from-emerald-950/40 dark:via-slate-900 dark:to-slate-900',
  },
  {
    iconBox: 'bg-amber-100/90 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300',
    iconBoxActive: 'bg-amber-600 text-white shadow-sm shadow-amber-600/30',
    rowActive: 'bg-amber-50/90 dark:bg-amber-500/15 text-amber-900 dark:text-amber-100 ring-1 ring-amber-200/90 dark:ring-amber-500/30',
    textLink: 'text-amber-700 dark:text-amber-300',
    headerBg: 'bg-gradient-to-r from-amber-50/90 via-orange-50/40 to-white dark:from-amber-950/40 dark:via-slate-900 dark:to-slate-900',
  },
  {
    iconBox: 'bg-sky-100/90 dark:bg-sky-500/20 text-sky-700 dark:text-sky-300',
    iconBoxActive: 'bg-sky-600 text-white shadow-sm shadow-sky-600/30',
    rowActive: 'bg-sky-50/90 dark:bg-sky-500/15 text-sky-900 dark:text-sky-100 ring-1 ring-sky-200/90 dark:ring-sky-500/30',
    textLink: 'text-sky-700 dark:text-sky-300',
    headerBg: 'bg-gradient-to-r from-sky-50/90 via-cyan-50/40 to-white dark:from-sky-950/40 dark:via-slate-900 dark:to-slate-900',
  },
  {
    iconBox: 'bg-indigo-100/90 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300',
    iconBoxActive: 'bg-indigo-600 text-white shadow-sm shadow-indigo-600/30',
    rowActive: 'bg-indigo-50/90 dark:bg-indigo-500/15 text-indigo-900 dark:text-indigo-100 ring-1 ring-indigo-200/90 dark:ring-indigo-500/30',
    textLink: 'text-indigo-700 dark:text-indigo-300',
    headerBg: 'bg-gradient-to-r from-indigo-50/90 via-violet-50/40 to-white dark:from-indigo-950/40 dark:via-slate-900 dark:to-slate-900',
  },
];

function getFolderAccent(name: string): FolderAccent {
  const clean = name.trim().toLowerCase();
  let hash = 0;
  for (let i = 0; i < clean.length; i++) {
    hash = (hash * 31 + clean.charCodeAt(i)) >>> 0;
  }
  return FOLDER_ACCENTS[hash % FOLDER_ACCENTS.length];
}

function getPlatformVisual(platform: SupportedPlatform): {
  bg: string;
  Icon: React.ComponentType<{ className?: string }>;
} {
  switch (platform) {
    case 'amazon':
      return {
        bg: 'bg-gradient-to-br from-amber-100 to-orange-100 dark:from-amber-500/20 dark:to-orange-500/15 text-amber-700 dark:text-amber-300 ring-1 ring-amber-200/80 dark:ring-amber-500/30',
        Icon: ShoppingBag,
      };
    case 'youtube':
      return {
        bg: 'bg-gradient-to-br from-red-100 to-rose-100 dark:from-red-500/20 dark:to-rose-500/15 text-red-600 dark:text-red-300 ring-1 ring-red-200/80 dark:ring-red-500/30',
        Icon: Play,
      };
    case 'spotify':
      return {
        bg: 'bg-gradient-to-br from-emerald-100 to-green-100 dark:from-emerald-500/20 dark:to-green-500/15 text-emerald-700 dark:text-emerald-300 ring-1 ring-emerald-200/80 dark:ring-emerald-500/30',
        Icon: Music,
      };
    case 'instagram':
      return {
        bg: 'bg-gradient-to-br from-fuchsia-100 to-pink-100 dark:from-fuchsia-500/20 dark:to-pink-500/15 text-pink-700 dark:text-pink-300 ring-1 ring-pink-200/80 dark:ring-pink-500/30',
        Icon: Camera,
      };
    case 'tiktok':
      return {
        bg: 'bg-gradient-to-br from-cyan-100 to-sky-100 dark:from-cyan-500/20 dark:to-sky-500/15 text-cyan-700 dark:text-cyan-300 ring-1 ring-cyan-200/80 dark:ring-cyan-500/30',
        Icon: Video,
      };
    case 'generic':
      return {
        bg: 'bg-gradient-to-br from-indigo-100 to-violet-100 dark:from-indigo-500/20 dark:to-violet-500/15 text-indigo-700 dark:text-indigo-300 ring-1 ring-indigo-200/80 dark:ring-indigo-500/30',
        Icon: Globe,
      };
    default:
      return {
        bg: 'bg-gradient-to-br from-violet-100 to-purple-100 dark:from-violet-500/20 dark:to-purple-500/15 text-violet-700 dark:text-violet-300 ring-1 ring-violet-200/80 dark:ring-violet-500/30',
        Icon: Link2,
      };
  }
}

export const LinksTable: React.FC<LinksTableProps> = ({
  links,
  folders,
  customBaseUrl,
  isPro = true,
  onOpenCreateModal,
  onCreateFolder,
  onRenameFolder,
  onDeleteFolder,
  onEditLink,
  onUpdateLinkNotes,
  onDeleteLink,
  onOpenQrModal,
  onOpenStatsModal,
}) => {
  const [search, setSearch] = useState('');
  const [folderFilter, setFolderFilter] = useState<string>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedNoteId, setCopiedNoteId] = useState<string | null>(null);

  // Quick inline note editor state
  const [editingNoteLinkId, setEditingNoteLinkId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [isSavingNote, setIsSavingNote] = useState(false);

  // Standalone folder creation state
  const [isCreatingFolder, setIsCreatingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [folderError, setFolderError] = useState<string | null>(null);

  // Inline rename / delete folder state
  const [renamingFolder, setRenamingFolder] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [confirmDeleteFolder, setConfirmDeleteFolder] = useState<string | null>(null);

  const effectiveBaseUrl =
    customBaseUrl || (typeof window !== 'undefined' ? window.location.origin : '');

  const getShareableUrl = (link: DeepLink) => {
    return `${effectiveBaseUrl}/l/${link.slug}`;
  };

  const handleCopy = (link: DeepLink) => {
    const url = getShareableUrl(link);
    navigator.clipboard.writeText(url);
    setCopiedId(link.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleCopyNote = (link: DeepLink) => {
    const text = (link.notes || '').trim();
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedNoteId(link.id);
    setTimeout(() => setCopiedNoteId(null), 2000);
  };

  const startEditingNote = (link: DeepLink) => {
    setEditingNoteLinkId(link.id);
    setNoteDraft(link.notes || '');
  };

  const handleSaveInlineNote = async (link: DeepLink) => {
    if (!onUpdateLinkNotes) {
      setEditingNoteLinkId(null);
      return;
    }
    try {
      setIsSavingNote(true);
      await onUpdateLinkNotes(link, noteDraft);
      setEditingNoteLinkId(null);
      setNoteDraft('');
    } finally {
      setIsSavingNote(false);
    }
  };

  const availableFolders = useMemo(() => {
    const map = new Map<string, string>();
    for (const f of folders) {
      const clean = (f || '').trim();
      if (clean && clean.toLowerCase() !== 'no project') {
        map.set(clean.toLowerCase(), clean);
      }
    }
    for (const l of links) {
      const clean = (l.folder || l.project || '').trim();
      if (clean && clean.toLowerCase() !== 'no project' && !map.has(clean.toLowerCase())) {
        map.set(clean.toLowerCase(), clean);
      }
    }
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b, 'it'));
  }, [folders, links]);

  const unassignedCount = useMemo(
    () =>
      links.filter((l) => {
        const f = (l.folder || l.project || '').trim();
        return !f || f.toLowerCase() === 'no project';
      }).length,
    [links]
  );

  const folderCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const l of links) {
      const f = (l.folder || l.project || '').trim().toLowerCase();
      if (f && f !== 'no project') {
        counts.set(f, (counts.get(f) || 0) + 1);
      }
    }
    return counts;
  }, [links]);

  const filteredLinks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return links.filter((l) => {
      const title = l?.title || '';
      const slug = l?.slug || '';
      const originalUrl = l?.originalUrl || '';
      const linkNotes = l?.notes || '';
      const linkFolder = (l?.folder || l?.project || '').trim();
      const normalizedFolder = linkFolder.toLowerCase() === 'no project' ? '' : linkFolder;

      const matchesSearch =
        !q ||
        title.toLowerCase().includes(q) ||
        slug.toLowerCase().includes(q) ||
        originalUrl.toLowerCase().includes(q) ||
        linkNotes.toLowerCase().includes(q) ||
        normalizedFolder.toLowerCase().includes(q);

      const matchesFolder =
        folderFilter === 'all' ||
        (folderFilter === '__none__'
          ? !normalizedFolder
          : normalizedFolder.toLowerCase() === folderFilter.toLowerCase());

      return matchesSearch && matchesFolder;
    });
  }, [links, search, folderFilter]);

  const totalFilteredClicks = useMemo(
    () => filteredLinks.reduce((sum, l) => sum + (l.clicks ?? 0), 0),
    [filteredLinks]
  );

  const activeSpecificFolder =
    folderFilter !== 'all' && folderFilter !== '__none__' ? folderFilter : '';

  const activeViewLabel =
    folderFilter === 'all'
      ? 'Tutti i link'
      : folderFilter === '__none__'
      ? 'Senza cartella'
      : folderFilter;

  const activeHeaderStyle = activeSpecificFolder
    ? getFolderAccent(activeSpecificFolder).headerBg
    : folderFilter === '__none__'
    ? 'bg-gradient-to-r from-amber-50/80 via-slate-50 to-white dark:from-amber-950/30 dark:via-slate-900 dark:to-slate-900'
    : 'bg-gradient-to-r from-violet-50/90 via-fuchsia-50/45 to-amber-50/35 dark:from-violet-950/40 dark:via-fuchsia-950/20 dark:to-slate-900';

  const activeHeaderIconBox = activeSpecificFolder
    ? getFolderAccent(activeSpecificFolder).iconBoxActive
    : folderFilter === '__none__'
    ? 'bg-amber-600 text-white shadow-sm shadow-amber-600/30'
    : 'bg-gradient-to-br from-violet-600 via-fuchsia-600 to-pink-500 text-white shadow-sm shadow-fuchsia-600/25';

  const handleSubmitNewFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newFolderName.trim();
    if (!clean) {
      setFolderError('Inserisci un nome per la cartella.');
      return;
    }
    if (clean.length > 80) {
      setFolderError('Massimo 80 caratteri.');
      return;
    }
    if (clean.toLowerCase() === 'no project') {
      setFolderError('Scegli un nome diverso.');
      return;
    }
    if (availableFolders.some((f) => f.toLowerCase() === clean.toLowerCase())) {
      setFolderError('Esiste già una cartella con questo nome.');
      return;
    }

    setFolderError(null);
    await onCreateFolder(clean);
    setNewFolderName('');
    setIsCreatingFolder(false);
    setFolderFilter(clean);
  };

  const handleSubmitRename = async (e: React.FormEvent, oldName: string) => {
    e.preventDefault();
    const clean = renameValue.trim();
    if (!clean || clean.length > 80 || clean.toLowerCase() === 'no project') {
      return;
    }
    await onRenameFolder(oldName, clean);
    if (folderFilter.toLowerCase() === oldName.toLowerCase()) {
      setFolderFilter(clean);
    }
    setRenamingFolder(null);
    setRenameValue('');
  };

  const handleConfirmDelete = async (name: string) => {
    await onDeleteFolder(name);
    if (folderFilter.toLowerCase() === name.toLowerCase()) {
      setFolderFilter('all');
    }
    setConfirmDeleteFolder(null);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[276px_minmax(0,1fr)] gap-6 items-start">
      {/* =====================================================================
          MODERN COLOR-CODED FOLDERS SIDEBAR / PANEL
         ===================================================================== */}
      <aside
        aria-label="Gestione cartelle"
        className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm shadow-slate-900/[0.04] dark:shadow-black/20 transition-colors lg:sticky lg:top-24"
      >
        {/* Soft Tinted Panel Header */}
        <div className="px-4 py-3.5 bg-gradient-to-r from-violet-50/90 via-fuchsia-50/50 to-amber-50/40 dark:from-violet-950/50 dark:via-fuchsia-950/25 dark:to-slate-900 border-b border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-violet-600 to-fuchsia-600 text-white flex items-center justify-center shadow-xs shadow-violet-600/25 shrink-0">
              <Folder className="w-3.5 h-3.5" />
            </div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white truncate">
              Cartelle
            </h2>
            <span className="text-xs text-violet-700/80 dark:text-violet-300/80 font-mono tabular-nums font-medium">
              {availableFolders.length}
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              setIsCreatingFolder((prev) => !prev);
              setFolderError(null);
              setNewFolderName('');
              setRenamingFolder(null);
              setConfirmDeleteFolder(null);
            }}
            className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 text-white shadow-xs shadow-violet-600/25 transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900"
          >
            <FolderPlus className="w-3.5 h-3.5" />
            <span>Nuova</span>
          </button>
        </div>

        <div className="p-3.5">
          {/* Inline Create Folder Form */}
          {isCreatingFolder && (
            <form
              onSubmit={handleSubmitNewFolder}
              className="mb-3 p-3 rounded-xl bg-violet-50/70 dark:bg-violet-950/30 border border-violet-200/80 dark:border-violet-500/30 space-y-2.5"
            >
              <label
                htmlFor="new-folder-input"
                className="block text-xs font-semibold text-violet-950 dark:text-violet-200"
              >
                Nome della nuova cartella
              </label>
              <input
                id="new-folder-input"
                type="text"
                value={newFolderName}
                onChange={(e) => {
                  setNewFolderName(e.target.value);
                  if (folderError) setFolderError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setIsCreatingFolder(false);
                    setNewFolderName('');
                    setFolderError(null);
                  }
                }}
                maxLength={80}
                autoFocus
                placeholder="es. Campagne 2026, Amazon..."
                className="w-full min-h-[40px] px-3 py-2 bg-white dark:bg-slate-950 border border-violet-300 dark:border-violet-500/40 rounded-lg text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20"
              />
              {folderError && (
                <p className="text-xs text-red-600 dark:text-red-400" role="alert">
                  {folderError}
                </p>
              )}
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  className="flex-1 min-h-[38px] px-3 py-1.5 rounded-lg bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 text-white text-xs font-semibold transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
                >
                  Crea cartella
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsCreatingFolder(false);
                    setNewFolderName('');
                    setFolderError(null);
                  }}
                  className="min-h-[38px] px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
                >
                  Annulla
                </button>
              </div>
            </form>
          )}

          {/* Folder Navigation List */}
          <nav aria-label="Filtra link per cartella" className="space-y-1">
            {/* All Links */}
            <button
              type="button"
              onClick={() => setFolderFilter('all')}
              aria-current={folderFilter === 'all' ? 'page' : undefined}
              className={`w-full min-h-[44px] px-2.5 py-2 rounded-xl flex items-center justify-between gap-2 text-sm transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${
                folderFilter === 'all'
                  ? 'bg-gradient-to-r from-violet-50 via-fuchsia-50/60 to-violet-50/40 dark:from-violet-500/20 dark:via-fuchsia-500/10 dark:to-transparent text-violet-950 dark:text-white font-semibold ring-1 ring-violet-200/90 dark:ring-violet-500/30'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800/70'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <span
                  className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                    folderFilter === 'all'
                      ? 'bg-gradient-to-br from-violet-600 to-fuchsia-600 text-white shadow-xs shadow-violet-600/25'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                </span>
                <span className="truncate">Tutti i link</span>
              </span>
              <span className="text-xs font-mono tabular-nums opacity-75 shrink-0 pr-1">
                {links.length}
              </span>
            </button>

            {/* Unassigned Links */}
            <button
              type="button"
              onClick={() => setFolderFilter('__none__')}
              aria-current={folderFilter === '__none__' ? 'page' : undefined}
              className={`w-full min-h-[44px] px-2.5 py-2 rounded-xl flex items-center justify-between gap-2 text-sm transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
                folderFilter === '__none__'
                  ? 'bg-amber-50/90 dark:bg-amber-500/15 text-amber-950 dark:text-amber-100 font-semibold ring-1 ring-amber-200/90 dark:ring-amber-500/30'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800/70'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <span
                  className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                    folderFilter === '__none__'
                      ? 'bg-amber-600 text-white shadow-xs shadow-amber-600/25'
                      : 'bg-amber-100/70 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300'
                  }`}
                >
                  <Inbox className="w-3.5 h-3.5" />
                </span>
                <span className="truncate">Senza cartella</span>
              </span>
              <span className="text-xs font-mono tabular-nums opacity-75 shrink-0 pr-1">
                {unassignedCount}
              </span>
            </button>

            <div className="my-2.5 border-t border-slate-100 dark:border-slate-800" />

            {/* User Folders */}
            {availableFolders.length === 0 ? (
              <p className="px-2.5 py-3 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Nessuna cartella creata. Clicca su <strong>Nuova</strong> per organizzare i tuoi link per progetto o campagna.
              </p>
            ) : (
              <ul className="space-y-1">
                {availableFolders.map((fld) => {
                  const isActive = folderFilter.toLowerCase() === fld.toLowerCase();
                  const count = folderCounts.get(fld.toLowerCase()) || 0;
                  const isRenaming = renamingFolder === fld;
                  const isConfirmingDelete = confirmDeleteFolder === fld;
                  const accent = getFolderAccent(fld);

                  return (
                    <li key={fld}>
                      {isRenaming ? (
                        <form
                          onSubmit={(e) => handleSubmitRename(e, fld)}
                          className="flex items-center gap-1.5 px-1 py-1"
                        >
                          <input
                            type="text"
                            value={renameValue}
                            onChange={(e) => setRenameValue(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Escape') {
                                setRenamingFolder(null);
                                setRenameValue('');
                              }
                            }}
                            maxLength={80}
                            autoFocus
                            aria-label={`Rinomina cartella ${fld}`}
                            className="flex-1 min-w-0 min-h-[38px] px-2.5 py-1.5 bg-slate-50 dark:bg-slate-950 border border-violet-400 rounded-lg text-xs text-slate-900 dark:text-white focus:outline-none"
                          />
                          <button
                            type="submit"
                            aria-label="Salva nuovo nome"
                            className="min-h-[38px] min-w-[36px] flex items-center justify-center rounded-lg bg-violet-600 hover:bg-violet-500 text-white cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setRenamingFolder(null);
                              setRenameValue('');
                            }}
                            aria-label="Annulla rinomina"
                            className="min-h-[38px] min-w-[36px] flex items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </form>
                      ) : isConfirmingDelete ? (
                        <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 space-y-2">
                          <p className="text-xs text-rose-900 dark:text-rose-200 leading-snug">
                            Eliminare <strong>{fld}</strong>? I link al suo interno resteranno intatti.
                          </p>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleConfirmDelete(fld)}
                              className="flex-1 min-h-[34px] px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold cursor-pointer"
                            >
                              Elimina
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteFolder(null)}
                              className="flex-1 min-h-[34px] px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-medium cursor-pointer"
                            >
                              Annulla
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div
                          className={`group flex items-center rounded-xl transition-all ${
                            isActive
                              ? accent.rowActive
                              : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800/70'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => setFolderFilter(fld)}
                            aria-current={isActive ? 'page' : undefined}
                            title={fld}
                            className="flex-1 min-w-0 min-h-[44px] pl-2.5 pr-1.5 py-2 flex items-center justify-between gap-2 text-sm text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 rounded-xl"
                          >
                            <span className="flex items-center gap-2.5 min-w-0">
                              <span
                                className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                                  isActive ? accent.iconBoxActive : accent.iconBox
                                }`}
                              >
                                {isActive ? (
                                  <FolderOpen className="w-3.5 h-3.5" />
                                ) : (
                                  <Folder className="w-3.5 h-3.5" />
                                )}
                              </span>
                              <span className={`truncate ${isActive ? 'font-semibold' : 'font-medium'}`}>
                                {fld}
                              </span>
                            </span>
                            <span className="text-xs font-mono tabular-nums opacity-75 shrink-0">
                              {count}
                            </span>
                          </button>

                          {/* Folder Actions (rename / delete) */}
                          <div
                            className={`flex items-center pr-1.5 gap-0.5 transition-opacity ${
                              isActive
                                ? 'opacity-100'
                                : 'opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setRenamingFolder(fld);
                                setRenameValue(fld);
                                setConfirmDeleteFolder(null);
                                setIsCreatingFolder(false);
                              }}
                              aria-label={`Rinomina cartella ${fld}`}
                              title="Rinomina cartella"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-white/80 dark:hover:bg-slate-800 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setConfirmDeleteFolder(fld);
                                setRenamingFolder(null);
                                setIsCreatingFolder(false);
                              }}
                              aria-label={`Elimina cartella ${fld}`}
                              title="Elimina cartella"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </nav>
        </div>
      </aside>

      {/* =====================================================================
          MAIN LINKS COLUMN (CLEAN SEARCH BAR + MODERN LINKS LIST)
         ===================================================================== */}
      <div className="min-w-0 space-y-4">
        {/* Clean Search Bar + Contextual Create Link Action */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-violet-500/70 dark:text-violet-400/70 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Cerca per titolo, cartella, note o URL..."
              aria-label="Cerca link"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full min-h-[44px] pl-10 pr-9 py-2.5 bg-white/95 dark:bg-slate-900/95 border border-slate-200/90 dark:border-slate-800 rounded-xl text-slate-900 dark:text-white text-sm shadow-xs shadow-slate-900/[0.03] focus:outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20 placeholder:text-slate-400 dark:placeholder:text-slate-500 transition-all"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Pulisci ricerca"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-md cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => onOpenCreateModal(activeSpecificFolder)}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 via-fuchsia-600 to-pink-600 hover:from-violet-500 hover:via-fuchsia-500 hover:to-pink-500 text-white text-sm font-semibold shadow-sm shadow-fuchsia-600/25 transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-950"
          >
            <Plus className="w-4 h-4" />
            <span>{activeSpecificFolder ? 'Aggiungi link qui' : 'Nuovo Deep Link'}</span>
          </button>
        </div>

        {/* Links List / Table */}
        <div className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm shadow-slate-900/[0.04] dark:shadow-black/20 transition-colors">
          {/* Tinted Active Folder Header Strip */}
          <div
            className={`px-5 py-4 border-b border-slate-200/70 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 ${activeHeaderStyle}`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${activeHeaderIconBox}`}
              >
                {activeSpecificFolder ? (
                  <FolderOpen className="w-4 h-4" />
                ) : folderFilter === '__none__' ? (
                  <Inbox className="w-4 h-4" />
                ) : (
                  <Layers className="w-4 h-4" />
                )}
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                  {activeViewLabel}
                </h3>
                <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 font-mono tabular-nums">
                  <span>{filteredLinks.length} link</span>
                  <span aria-hidden="true">·</span>
                  <span>{totalFilteredClicks} click totali</span>
                </div>
              </div>
            </div>

            {(folderFilter !== 'all' || search.trim() !== '') && (
              <button
                type="button"
                onClick={() => {
                  setFolderFilter('all');
                  setSearch('');
                }}
                className="text-xs font-semibold text-violet-700 dark:text-violet-300 hover:underline cursor-pointer"
              >
                Mostra tutti i link
              </button>
            )}
          </div>

          {filteredLinks.length === 0 ? (
            links.length === 0 && !search.trim() && !activeSpecificFolder && folderFilter === 'all' ? (
              <div className="px-6 py-12 sm:px-10 sm:py-16 text-center flex flex-col items-center justify-center space-y-6">
                {/* Animated SmartJump Launch Sticker (SVG + CSS compositor animations) */}
                <div className="relative w-52 h-44 flex items-center justify-center select-none" aria-hidden="true">
                  <svg
                    viewBox="0 0 240 200"
                    className="w-full h-full overflow-visible"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <defs>
                      <linearGradient id="sjStickerBg" x1="20" y1="20" x2="220" y2="180" gradientUnits="userSpaceOnUse">
                        <stop offset="0%" stopColor="#8b5cf6" stopOpacity="0.18" />
                        <stop offset="50%" stopColor="#ec4899" stopOpacity="0.14" />
                        <stop offset="100%" stopColor="#f59e0b" stopOpacity="0.16" />
                      </linearGradient>
                      <linearGradient id="sjPhoneGrad" x1="82" y1="36" x2="158" y2="168" gradientUnits="userSpaceOnUse">
                        <stop offset="0%" stopColor="#7c3aed" />
                        <stop offset="55%" stopColor="#db2777" />
                        <stop offset="100%" stopColor="#f59e0b" />
                      </linearGradient>
                      <linearGradient id="sjArrowGrad" x1="120" y1="12" x2="120" y2="96" gradientUnits="userSpaceOnUse">
                        <stop offset="0%" stopColor="#f59e0b" />
                        <stop offset="50%" stopColor="#ec4899" />
                        <stop offset="100%" stopColor="#7c3aed" />
                      </linearGradient>
                    </defs>

                    {/* Soft Expanding Halo Rings */}
                    <circle
                      cx="120"
                      cy="104"
                      r="64"
                      fill="url(#sjStickerBg)"
                      className="sj-animate-ring"
                    />
                    <circle
                      cx="120"
                      cy="104"
                      r="56"
                      stroke="#a855f7"
                      strokeOpacity="0.22"
                      strokeWidth="1.5"
                      strokeDasharray="6 6"
                    />

                    {/* Central Floating Smartphone Card */}
                    <g className="sj-animate-float">
                      <rect
                        x="82"
                        y="42"
                        width="76"
                        height="122"
                        rx="20"
                        fill="url(#sjPhoneGrad)"
                        opacity="0.16"
                        transform="translate(0 6)"
                      />
                      <rect
                        x="82"
                        y="40"
                        width="76"
                        height="122"
                        rx="20"
                        className="fill-white dark:fill-slate-800 stroke-slate-200 dark:stroke-slate-700"
                        strokeWidth="2.5"
                      />
                      {/* Top notch */}
                      <rect x="108" y="49" width="24" height="4" rx="2" className="fill-slate-200 dark:fill-slate-700" />
                      {/* Mini link card inside screen */}
                      <rect x="93" y="64" width="54" height="18" rx="7" fill="url(#sjPhoneGrad)" opacity="0.15" />
                      <rect x="100" y="71" width="28" height="4" rx="2" fill="#8b5cf6" />
                      <circle cx="138" cy="73" r="3" fill="#ec4899" />
                      {/* Mini lines inside screen */}
                      <rect x="93" y="90" width="54" height="10" rx="5" className="fill-slate-100 dark:fill-slate-700/80" />
                      <rect x="93" y="106" width="40" height="8" rx="4" className="fill-slate-100 dark:fill-slate-700/60" />
                      {/* Bottom mini button inside phone */}
                      <rect x="95" y="128" width="50" height="18" rx="9" fill="url(#sjPhoneGrad)" />
                      <rect x="108" y="135" width="24" height="4" rx="2" fill="#ffffff" />
                    </g>

                    {/* Leaping SmartJump Bolt Sticker */}
                    <g className="sj-animate-jump">
                      <circle cx="120" cy="36" r="20" fill="url(#sjArrowGrad)" />
                      <circle cx="120" cy="36" r="20" stroke="#ffffff" strokeWidth="3" className="dark:stroke-slate-900" />
                      <path
                        d="M122.5 25L113 37.5H120L117.5 47L127 34.5H120L122.5 25Z"
                        fill="#ffffff"
                      />
                    </g>

                    {/* Orbiting Sticker 1: YouTube / Video (Top Left) */}
                    <g className="sj-animate-float-alt">
                      <rect
                        x="24"
                        y="56"
                        width="42"
                        height="42"
                        rx="14"
                        className="fill-rose-50 dark:fill-rose-950/90 stroke-rose-200 dark:stroke-rose-500/40"
                        strokeWidth="2"
                      />
                      <path d="M41 70L53 77L41 84V70Z" fill="#e11d48" />
                    </g>

                    {/* Orbiting Sticker 2: Shop / Amazon (Top Right) */}
                    <g className="sj-animate-float-reverse">
                      <rect
                        x="174"
                        y="64"
                        width="42"
                        height="42"
                        rx="14"
                        className="fill-amber-50 dark:fill-amber-950/90 stroke-amber-200 dark:stroke-amber-500/40"
                        strokeWidth="2"
                      />
                      <path
                        d="M187 82H203L201.5 96H188.5L187 82Z"
                        stroke="#d97706"
                        strokeWidth="2.2"
                        strokeLinejoin="round"
                      />
                      <path
                        d="M191 82V79C191 76.8 192.8 75 195 75C197.2 75 199 76.8 199 79V82"
                        stroke="#d97706"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                      />
                    </g>

                    {/* Orbiting Sticker 3: Spotify / Audio (Bottom Left) */}
                    <g className="sj-animate-float-reverse">
                      <rect
                        x="32"
                        y="128"
                        width="38"
                        height="38"
                        rx="13"
                        className="fill-emerald-50 dark:fill-emerald-950/90 stroke-emerald-200 dark:stroke-emerald-500/40"
                        strokeWidth="2"
                      />
                      <path
                        d="M46 152V140L56 138V150"
                        stroke="#059669"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      <circle cx="44" cy="153" r="2.6" fill="#059669" />
                      <circle cx="54" cy="151" r="2.6" fill="#059669" />
                    </g>

                    {/* Small Sparkle Accents */}
                    <path d="M184 36L186.5 41.5L192 44L186.5 46.5L184 52L181.5 46.5L176 44L181.5 41.5L184 36Z" fill="#f59e0b" />
                    <path d="M56 32L57.8 36.2L62 38L57.8 39.8L56 44L54.2 39.8L50 38L54.2 36.2L56 32Z" fill="#8b5cf6" />
                    <circle cx="192" cy="142" r="4" fill="#ec4899" opacity="0.7" />
                  </svg>
                </div>

                {/* Headline & Friendly Copy */}
                <div className="space-y-2 max-w-md mx-auto">
                  <h3 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                    Crea il tuo primo Deep Link!
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    Il tuo account è vuoto e pronto a partire. Incolla un link di YouTube, Amazon, Spotify o del tuo sito per aprirlo subito nell&apos;app nativa da Instagram e TikTok.
                  </p>
                </div>

                {/* Large Prominent Primary CTA */}
                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={() => onOpenCreateModal()}
                    className="min-h-[54px] px-8 py-3.5 text-sm sm:text-base font-bold text-white bg-gradient-to-r from-violet-600 via-fuchsia-600 to-pink-600 hover:opacity-95 rounded-2xl shadow-xl shadow-violet-600/25 hover:scale-[1.02] transition-all inline-flex items-center justify-center gap-2.5 cursor-pointer"
                  >
                    <Plus className="w-5 h-5" />
                    <span>Crea il tuo primo Deep Link</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {isPro
                      ? 'Piano PRO attivo · Crea deep link illimitati con statistiche complete'
                      : 'Piano Free attivo · Puoi creare fino a 3 deep link gratuiti'}
                  </p>
                </div>

                {/* Quick-Start Idea Tiles */}
                <div className="w-full max-w-xl pt-2 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    onClick={() => onOpenCreateModal()}
                    className="p-3 rounded-xl bg-slate-50 hover:bg-rose-50/70 dark:bg-slate-950/60 dark:hover:bg-rose-950/25 border border-slate-200/80 hover:border-rose-200 dark:border-slate-800 dark:hover:border-rose-500/30 text-left transition-colors cursor-pointer flex items-center gap-2.5"
                  >
                    <div className="w-8 h-8 rounded-lg bg-rose-100 dark:bg-rose-500/20 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                      <Play className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-white truncate">Video YouTube</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">Apri l&apos;app YouTube</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenCreateModal()}
                    className="p-3 rounded-xl bg-slate-50 hover:bg-amber-50/70 dark:bg-slate-950/60 dark:hover:bg-amber-950/25 border border-slate-200/80 hover:border-amber-200 dark:border-slate-800 dark:hover:border-amber-500/30 text-left transition-colors cursor-pointer flex items-center gap-2.5"
                  >
                    <div className="w-8 h-8 rounded-lg bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                      <ShoppingBag className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-white truncate">Amazon &amp; Shop</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">Carrello diretto</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenCreateModal()}
                    className="p-3 rounded-xl bg-slate-50 hover:bg-violet-50/70 dark:bg-slate-950/60 dark:hover:bg-violet-950/25 border border-slate-200/80 hover:border-violet-200 dark:border-slate-800 dark:hover:border-violet-500/30 text-left transition-colors cursor-pointer flex items-center gap-2.5"
                  >
                    <div className="w-8 h-8 rounded-lg bg-violet-100 dark:bg-violet-500/20 text-violet-700 dark:text-violet-300 flex items-center justify-center shrink-0">
                      <Globe className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-white truncate">Sito &amp; Offerte</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">Apri Safari/Chrome</div>
                    </div>
                  </button>
                </div>
              </div>
            ) : (
              <div className="p-10 sm:p-12 text-center space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-violet-100 to-fuchsia-100 dark:from-violet-500/20 dark:to-fuchsia-500/20 text-violet-600 dark:text-violet-300 flex items-center justify-center mx-auto">
                  <FolderOpen className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    {search.trim()
                      ? 'Nessun risultato per la tua ricerca'
                      : activeSpecificFolder
                      ? `La cartella "${activeSpecificFolder}" è ancora vuota`
                      : 'Tutti i tuoi link sono organizzati in cartelle'}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                    {search.trim()
                      ? 'Prova con un altro termine oppure azzera il filtro di ricerca.'
                      : activeSpecificFolder
                      ? 'Crea un nuovo link per salvarlo subito dentro questa cartella, oppure modifica un link esistente.'
                      : 'Crea un nuovo deep link oppure seleziona una delle tue cartelle.'}
                  </p>
                </div>
                <div className="pt-1 flex items-center justify-center gap-2">
                  {search.trim() ? (
                    <button
                      type="button"
                      onClick={() => setSearch('')}
                      className="min-h-[40px] px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl cursor-pointer transition-colors"
                    >
                      Pulisci ricerca
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onOpenCreateModal(activeSpecificFolder)}
                      className="min-h-[40px] px-4 py-2 text-xs font-semibold text-white bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 rounded-xl shadow-sm shadow-violet-600/20 cursor-pointer transition-all"
                    >
                      {activeSpecificFolder
                        ? `Crea link in "${activeSpecificFolder}"`
                        : 'Crea un Nuovo Link'}
                    </button>
                  )}
                </div>
              </div>
            )
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {filteredLinks.map((link) => {
                const fullShortUrl = `${effectiveBaseUrl}/l/${link.slug}`;
                const isCopied = copiedId === link.id;
                const appOpens = link.stats?.appOpens ?? 0;
                const browserEscapes = link.stats?.browserEscapes ?? 0;
                const clicks = link.clicks ?? 0;
                const breakoutRate =
                  clicks > 0
                    ? Math.round(((appOpens + browserEscapes) / clicks) * 100)
                    : 100;
                const rawFolder = (link.folder || link.project || '').trim();
                const linkFolder = rawFolder.toLowerCase() === 'no project' ? '' : rawFolder;
                const folderAccent = linkFolder ? getFolderAccent(linkFolder) : null;
                const { bg: platformBg, Icon: PlatformIcon } = getPlatformVisual(link.platform);

                return (
                  <div
                    key={link.id}
                    className="p-4 sm:p-5 hover:bg-violet-50/35 dark:hover:bg-violet-950/20 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-4"
                  >
                    {/* Left: Platform Icon Tile + Link Details */}
                    <div className="flex items-start gap-3.5 min-w-0 flex-1">
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${platformBg}`}
                        title={getPlatformName(link.platform)}
                      >
                        <PlatformIcon className="w-4 h-4" />
                      </div>

                      <div className="space-y-1.5 min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                          <h4 className="text-sm font-semibold text-slate-900 dark:text-white truncate max-w-md">
                            {link.title}
                          </h4>
                          <div className="flex items-center flex-wrap gap-x-1.5 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                            {linkFolder && folderAccent && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => setFolderFilter(linkFolder)}
                                  className={`inline-flex items-center gap-1 hover:underline font-medium cursor-pointer ${folderAccent.textLink}`}
                                >
                                  <Folder className="w-3 h-3" />
                                  <span>{linkFolder}</span>
                                </button>
                                <span aria-hidden="true">·</span>
                              </>
                            )}
                            <span>{getPlatformName(link.platform)}</span>
                            <span aria-hidden="true">·</span>
                            <span>
                              {link.targetMode === 'native_app' ? 'App Nativa' : 'Smart / Browser'}
                            </span>
                          </div>
                        </div>

                        {/* Short Deep Link Display */}
                        <div className="flex items-center gap-2 flex-wrap">
                          <div className="text-xs font-mono font-semibold text-violet-700 dark:text-violet-300 truncate max-w-sm">
                            {fullShortUrl}
                          </div>

                          <button
                            type="button"
                            onClick={() => handleCopy(link)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                              isCopied
                                ? 'bg-emerald-600 text-white shadow-xs shadow-emerald-600/25'
                                : 'bg-violet-50 hover:bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:hover:bg-violet-500/25 dark:text-violet-300'
                            }`}
                            title="Copia link breve"
                          >
                            {isCopied ? (
                              <Check className="w-3.5 h-3.5" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                            <span>{isCopied ? 'Copiato' : 'Copia'}</span>
                          </button>

                          <a
                            href={fullShortUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="p-1.5 text-slate-400 hover:text-violet-600 dark:hover:text-violet-300 hover:bg-violet-50 dark:hover:bg-violet-500/15 transition-colors rounded-lg"
                            title="Testa reindirizzamento"
                            aria-label={`Apri ${link.title} in una nuova scheda`}
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        </div>

                        {/* Destination URL */}
                        <div className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-lg">
                          <span className="font-medium text-slate-600 dark:text-slate-300">
                            Destinazione:{' '}
                          </span>
                          {link.originalUrl}
                        </div>

                        {/* Inline Note / Coupon / Promo Display or Quick Editor */}
                        {editingNoteLinkId === link.id ? (
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              handleSaveInlineNote(link);
                            }}
                            className="mt-2 p-2.5 rounded-xl bg-amber-50/90 dark:bg-amber-950/30 border border-amber-300/90 dark:border-amber-500/35 space-y-2 max-w-xl"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <label
                                htmlFor={`inline-note-${link.id}`}
                                className="text-[11px] font-semibold text-amber-900 dark:text-amber-200 flex items-center gap-1.5"
                              >
                                <StickyNote className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                                <span>Nota / Coupon / Promo</span>
                              </label>
                              <span className="text-[10px] font-mono tabular-nums text-amber-700/70 dark:text-amber-300/70">
                                {noteDraft.length}/500
                              </span>
                            </div>
                            <textarea
                              id={`inline-note-${link.id}`}
                              rows={2}
                              maxLength={500}
                              autoFocus
                              value={noteDraft}
                              onChange={(e) => setNoteDraft(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Escape') {
                                  setEditingNoteLinkId(null);
                                  setNoteDraft('');
                                } else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                                  e.preventDefault();
                                  handleSaveInlineNote(link);
                                }
                              }}
                              placeholder="es. Codice sconto: PROMO20 · Sconto automatico 15%"
                              className="w-full px-3 py-2 bg-white dark:bg-slate-950 border border-amber-300 dark:border-amber-500/40 rounded-lg text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 resize-y"
                            />
                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingNoteLinkId(null);
                                  setNoteDraft('');
                                }}
                                className="min-h-[32px] px-3 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
                              >
                                Annulla
                              </button>
                              <button
                                type="submit"
                                disabled={isSavingNote}
                                className="min-h-[32px] px-3 py-1 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold shadow-xs cursor-pointer disabled:opacity-50"
                              >
                                {isSavingNote ? 'Salvataggio...' : 'Salva nota'}
                              </button>
                            </div>
                          </form>
                        ) : link.notes && link.notes.trim() ? (
                          <div className="mt-2 inline-flex items-start gap-2 max-w-xl px-3 py-2 rounded-xl bg-amber-50/90 dark:bg-amber-500/10 border border-amber-200/90 dark:border-amber-500/25 text-xs text-amber-950 dark:text-amber-100">
                            <StickyNote className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                            <p className="whitespace-pre-line break-words leading-relaxed flex-1 min-w-0">
                              {link.notes}
                            </p>
                            <div className="flex items-center gap-0.5 shrink-0 -mr-1 -my-0.5">
                              <button
                                type="button"
                                onClick={() => handleCopyNote(link)}
                                className={`p-1 rounded-md transition-colors cursor-pointer ${
                                  copiedNoteId === link.id
                                    ? 'text-emerald-700 dark:text-emerald-300 bg-emerald-100/80 dark:bg-emerald-500/20'
                                    : 'text-amber-700/70 dark:text-amber-300/70 hover:text-amber-950 dark:hover:text-amber-100 hover:bg-amber-200/60 dark:hover:bg-amber-500/20'
                                }`}
                                title={copiedNoteId === link.id ? 'Nota copiata!' : 'Copia nota / coupon'}
                                aria-label={`Copia nota di ${link.title}`}
                              >
                                {copiedNoteId === link.id ? (
                                  <Check className="w-3.5 h-3.5" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                              </button>
                              {onUpdateLinkNotes && (
                                <button
                                  type="button"
                                  onClick={() => startEditingNote(link)}
                                  className="p-1 rounded-md text-amber-700/70 dark:text-amber-300/70 hover:text-amber-950 dark:hover:text-amber-100 hover:bg-amber-200/60 dark:hover:bg-amber-500/20 transition-colors cursor-pointer"
                                  title="Modifica nota"
                                  aria-label={`Modifica nota di ${link.title}`}
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        ) : null}
                      </div>
                    </div>

                    {/* Right: Tinted Performance Metrics + Actions */}
                    <div className="flex items-center justify-between md:justify-end gap-3.5 shrink-0 pl-12 md:pl-0">
                      <button
                        type="button"
                        onClick={() => onOpenStatsModal(link)}
                        className="flex items-center gap-3.5 bg-gradient-to-br from-violet-50/75 via-white to-emerald-50/60 hover:from-violet-100/75 hover:to-emerald-100/60 dark:from-violet-950/35 dark:via-slate-900 dark:to-emerald-950/25 dark:hover:from-violet-950/60 dark:hover:to-emerald-950/40 px-3.5 py-2 rounded-xl border border-violet-200/70 dark:border-violet-500/20 hover:border-violet-300 dark:hover:border-violet-400/40 transition-all cursor-pointer group text-left"
                        title={
                          isPro
                            ? 'Visualizza statistiche dettagliate del link'
                            : 'Statistiche complete disponibili nel Piano PRO'
                        }
                      >
                        <div className="text-center">
                          <div className="text-sm font-bold text-violet-900 dark:text-violet-200 group-hover:text-violet-700 dark:group-hover:text-white leading-tight font-mono tabular-nums transition-colors">
                            {isPro ? clicks : 'PRO'}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-center gap-0.5">
                            {!isPro && <Lock className="w-2.5 h-2.5 text-pink-500" />}
                            <span>{isPro ? 'Click' : 'Analytics'}</span>
                          </div>
                        </div>

                        {isPro && (
                          <>
                            <div className="w-px h-6 bg-slate-200/90 dark:bg-slate-700/80" />

                            <div className="text-center">
                              <div className="text-xs font-bold text-emerald-700 dark:text-emerald-400 leading-tight font-mono tabular-nums">
                                {breakoutRate}%
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                Bypass
                              </div>
                            </div>
                          </>
                        )}
                      </button>

                      {/* Action buttons */}
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onOpenStatsModal(link)}
                          className="min-h-[36px] min-w-[36px] flex items-center justify-center text-violet-600 dark:text-violet-400 hover:text-violet-800 dark:hover:text-violet-200 rounded-lg hover:bg-violet-100/70 dark:hover:bg-violet-500/20 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
                          title={isPro ? 'Visualizza statistiche dettagliate' : 'Sblocca Analytics (Piano PRO)'}
                          aria-label={`Statistiche di ${link.title}`}
                        >
                          {isPro ? <BarChart2 className="w-4 h-4" /> : <Lock className="w-4 h-4 text-pink-500 dark:text-pink-400" />}
                        </button>

                        <button
                          type="button"
                          onClick={() => onOpenQrModal(link)}
                          className="min-h-[36px] min-w-[36px] flex items-center justify-center text-fuchsia-600/80 dark:text-fuchsia-400 hover:text-fuchsia-700 dark:hover:text-fuchsia-300 rounded-lg hover:bg-fuchsia-100/70 dark:hover:bg-fuchsia-500/20 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fuchsia-500"
                          title="Visualizza QR Code"
                          aria-label={`QR Code di ${link.title}`}
                        >
                          <QrCode className="w-4 h-4" />
                        </button>

                        {onUpdateLinkNotes && (
                          <button
                            type="button"
                            onClick={() => {
                              if (editingNoteLinkId === link.id) {
                                setEditingNoteLinkId(null);
                                setNoteDraft('');
                              } else {
                                startEditingNote(link);
                              }
                            }}
                            className={`min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
                              link.notes?.trim() || editingNoteLinkId === link.id
                                ? 'text-amber-600 dark:text-amber-400 bg-amber-50/90 dark:bg-amber-500/15 hover:bg-amber-100 dark:hover:bg-amber-500/25'
                                : 'text-slate-400 hover:text-amber-600 dark:hover:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-500/15'
                            }`}
                            title={link.notes?.trim() ? 'Modifica nota / coupon' : 'Aggiungi nota / coupon'}
                            aria-label={link.notes?.trim() ? `Modifica nota di ${link.title}` : `Aggiungi nota a ${link.title}`}
                          >
                            <StickyNote className="w-4 h-4" />
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => onEditLink(link)}
                          className="min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-500 hover:text-indigo-700 dark:text-slate-400 dark:hover:text-indigo-300 rounded-lg hover:bg-indigo-50 dark:hover:bg-indigo-500/15 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                          title="Modifica link"
                          aria-label={`Modifica ${link.title}`}
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>

                        <button
                          type="button"
                          onClick={() => onDeleteLink(link.id)}
                          className="min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-400 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                          title="Elimina link"
                          aria-label={`Elimina ${link.title}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
