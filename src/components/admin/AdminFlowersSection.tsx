import { ChangeEvent, FormEvent, useCallback, useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import { Box, Loader2, Pencil, Plus, Search, Trash2, Upload, X } from 'lucide-react';
import { CONTINENTS, type BotanicalSpecies, type BotanicalStats } from '../../types/botanical';
import {
  createSpeciesAdmin,
  deleteSpeciesAdmin,
  fetchSpeciesPage,
  updateSpeciesAdmin,
} from '../../lib/botanicalApi';
import { uploadCatalogAsset } from '../../lib/firebase';
import { sanitizeImageFile, sanitizeModel3DFile } from '../../utils/validation';
import { ConfirmDialog } from './ConfirmDialog';

interface AdminFlowersSectionProps {
  currentAdmin: User;
  onStatsUpdated: (stats: BotanicalStats) => void;
  onNotify: (msg: string, isError?: boolean) => void;
}

interface FlowerFormState {
  id?: string;
  commonName: string;
  scientificName: string;
  family: string;
  genus: string;
  order: string;
  country: string;
  continent: string;
  nativeDistribution: string;
  description: string;
  photoUrl: string;
  photoAttribution: string;
  photoLicense: string;
  modelUrl: string;
  license: string;
}

const EMPTY_FORM: FlowerFormState = {
  commonName: '',
  scientificName: '',
  family: '',
  genus: '',
  order: '',
  country: '',
  continent: 'Asia',
  nativeDistribution: '',
  description: '',
  photoUrl: '',
  photoAttribution: '',
  photoLicense: '',
  modelUrl: '',
  license: 'Curated by Floraverse Admin',
};

export function AdminFlowersSection({
  currentAdmin,
  onStatsUpdated,
  onNotify,
}: AdminFlowersSectionProps) {
  const [search, setSearch] = useState('');
  const [filterPhoto, setFilterPhoto] = useState<'all' | 'true' | 'false'>('all');
  const [filter3D, setFilter3D] = useState<'all' | 'true' | 'false'>('all');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [rows, setRows] = useState<BotanicalSpecies[]>([]);
  const [loading, setLoading] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<FlowerFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [uploadingAsset, setUploadingAsset] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<BotanicalSpecies | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadRows = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchSpeciesPage({
        q: search.trim() || undefined,
        hasPhoto: filterPhoto,
        has3D: filter3D,
        sort: 'name_asc',
        page,
        pageSize: 15,
      });
      setRows(res.items);
      setTotal(res.total);
      setTotalPages(res.totalPages);
    } catch {
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [search, filterPhoto, filter3D, page]);

  useEffect(() => {
    const t = window.setTimeout(() => void loadRows(), 220);
    return () => window.clearTimeout(t);
  }, [loadRows]);

  const openCreate = () => {
    setForm(EMPTY_FORM);
    setFormOpen(true);
  };

  const openEdit = (sp: BotanicalSpecies) => {
    setForm({
      id: sp.id,
      commonName: sp.commonName || '',
      scientificName: sp.scientificName,
      family: sp.family,
      genus: sp.genus,
      order: sp.order || '',
      country: sp.country,
      continent: sp.continent,
      nativeDistribution: (sp.nativeDistribution || []).join(', '),
      description: sp.description || '',
      photoUrl: sp.photo?.url || '',
      photoAttribution: sp.photo?.attribution || '',
      photoLicense: sp.photo?.license || '',
      modelUrl: sp.model3D.modelUrl || '',
      license: sp.license || '',
    });
    setFormOpen(true);
  };

  const handleUploadAsset = async (
    e: ChangeEvent<HTMLInputElement>,
    kind: 'photo' | 'model'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const validationErr =
      kind === 'photo' ? sanitizeImageFile(file) : sanitizeModel3DFile(file);
    if (validationErr) {
      onNotify(validationErr, true);
      return;
    }
    const targetId =
      form.id ||
      form.scientificName.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 48) ||
      `species-${Date.now()}`;
    setUploadingAsset(true);
    try {
      const url = await uploadCatalogAsset(file, targetId, kind);
      setForm((prev) =>
        kind === 'photo' ? { ...prev, photoUrl: url } : { ...prev, modelUrl: url }
      );
      onNotify(
        kind === 'photo' ? 'Photograph uploaded to Firebase Storage.' : '3D model uploaded to Firebase Storage.'
      );
    } catch (err) {
      onNotify(
        err instanceof Error
          ? err.message
          : 'Storage upload failed. Ensure Firebase Storage is enabled or paste an https:// URL.',
        true
      );
    } finally {
      setUploadingAsset(false);
    }
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const payload = {
      commonName: form.commonName,
      scientificName: form.scientificName,
      family: form.family,
      genus: form.genus,
      order: form.order,
      country: form.country,
      continent: form.continent,
      nativeDistribution: form.nativeDistribution
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      description: form.description,
      photoUrl: form.photoUrl.trim() || null,
      photoAttribution: form.photoAttribution,
      photoLicense: form.photoLicense,
      modelUrl: form.modelUrl.trim() || null,
      license: form.license,
    };

    try {
      if (form.id) {
        const res = await updateSpeciesAdmin(currentAdmin, form.id, payload);
        onStatsUpdated(res.stats);
        onNotify(`Updated ${res.item.scientificName}.`);
      } else {
        const res = await createSpeciesAdmin(currentAdmin, payload);
        onStatsUpdated(res.stats);
        onNotify(`Added ${res.item.scientificName}.`);
      }
      setFormOpen(false);
      void loadRows();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to save flower record.', true);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await deleteSpeciesAdmin(currentAdmin, deleteTarget.id);
      onStatsUpdated(res.stats);
      onNotify(`Deleted ${deleteTarget.scientificName}.`);
      setDeleteTarget(null);
      void loadRows();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to delete flower record.', true);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 text-[#68706b] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search species, family, country…"
              className="w-full h-10 pl-9 pr-3 text-xs bg-white dark:bg-[#161b18] border border-[#e4dfd6] dark:border-[#28302b]"
            />
          </div>
          <select
            value={filterPhoto}
            onChange={(e) => {
              setFilterPhoto(e.target.value as typeof filterPhoto);
              setPage(1);
            }}
            className="h-10 px-3 text-xs bg-white dark:bg-[#161b18] border border-[#e4dfd6] dark:border-[#28302b]"
          >
            <option value="all">Photo: Any</option>
            <option value="true">Has photo</option>
            <option value="false">Missing photo</option>
          </select>
          <select
            value={filter3D}
            onChange={(e) => {
              setFilter3D(e.target.value as typeof filter3D);
              setPage(1);
            }}
            className="h-10 px-3 text-xs bg-white dark:bg-[#161b18] border border-[#e4dfd6] dark:border-[#28302b]"
          >
            <option value="all">3D model: Any</option>
            <option value="true">Has 3D model</option>
            <option value="false">Missing 3D model</option>
          </select>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="h-10 px-4 inline-flex items-center gap-1.5 text-xs font-medium bg-[#1f4e3d] text-white dark:bg-[#79b89f] dark:text-[#0f1311] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          Add flower record
        </button>
      </div>

      <div className="border border-[#e4dfd6] dark:border-[#28302b] bg-white dark:bg-[#161b18] overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#e4dfd6] dark:border-[#28302b] bg-[#f5f2ec] dark:bg-[#141a17] text-[#68706b] dark:text-[#939d97]">
            <tr>
              <th className="py-3 px-4 font-medium">Species</th>
              <th className="py-3 px-4 font-medium">Family</th>
              <th className="py-3 px-4 font-medium">Country / Continent</th>
              <th className="py-3 px-4 font-medium">Media</th>
              <th className="py-3 px-4 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#e4dfd6] dark:divide-[#28302b]">
            {loading ? (
              <tr>
                <td colSpan={5} className="py-10 text-center text-[#68706b]">
                  Loading flower catalog…
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-10 text-center text-[#68706b]">
                  No flower records match the current filters.
                </td>
              </tr>
            ) : (
              rows.map((sp) => (
                <tr key={sp.id} className="hover:bg-[#faf8f4] dark:hover:bg-[#1a221d]">
                  <td className="py-3 px-4">
                    <div className="font-medium text-[#1a1d1b] dark:text-[#f1efe9]">
                      {sp.commonName || sp.scientificName}
                    </div>
                    <div className="italic text-[#68706b] dark:text-[#939d97]">
                      {sp.scientificName} · {sp.wfoId}
                    </div>
                  </td>
                  <td className="py-3 px-4">{sp.family}</td>
                  <td className="py-3 px-4">
                    {sp.country} <span className="text-[#68706b]">· {sp.continent}</span>
                  </td>
                  <td className="py-3 px-4 font-mono text-[11px]">
                    {sp.photo ? 'Photo ✓' : 'No photo'} ·{' '}
                    {sp.model3D.available ? (
                      <span className="inline-flex items-center gap-0.5 text-[#1f4e3d] dark:text-[#79b89f]">
                        <Box className="w-3 h-3" /> 3D
                      </span>
                    ) : (
                      <span className="text-[#68706b]">No 3D</span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                    <button
                      type="button"
                      onClick={() => openEdit(sp)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 border border-[#e4dfd6] dark:border-[#28302b] hover:bg-[#f2efe9] dark:hover:bg-[#1f2823] cursor-pointer"
                    >
                      <Pencil className="w-3 h-3" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(sp)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 border border-[#c98882] text-[#8c2b24] dark:text-[#f0b4ae] cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      Delete
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between text-xs text-[#68706b] dark:text-[#939d97]">
        <span className="tabular-nums">
          Page {page} of {totalPages} · {total.toLocaleString()} records
        </span>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="px-3 py-1.5 border border-[#e4dfd6] dark:border-[#28302b] disabled:opacity-40 cursor-pointer"
          >
            Previous
          </button>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="px-3 py-1.5 border border-[#e4dfd6] dark:border-[#28302b] disabled:opacity-40 cursor-pointer"
          >
            Next
          </button>
        </div>
      </div>

      {/* Add / Edit Flower Modal */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55" role="dialog" aria-modal="true">
          <form
            onSubmit={handleSave}
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-[#faf8f4] dark:bg-[#141a17] border border-[#e4dfd6] dark:border-[#28302b] p-6 space-y-4 relative"
          >
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              aria-label="Close flower editor"
              className="absolute top-4 right-4 text-[#68706b] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <h3 className="font-serif text-xl font-medium text-[#1a1d1b] dark:text-[#f1efe9]">
              {form.id ? `Edit ${form.scientificName}` : 'Add new flower record'}
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <span>Common name</span>
                <input
                  type="text"
                  value={form.commonName}
                  onChange={(e) => setForm((p) => ({ ...p, commonName: e.target.value }))}
                  className="w-full h-9 px-3 bg-white dark:bg-[#0f1311] border border-[#e4dfd6] dark:border-[#28302b]"
                />
              </label>
              <label className="space-y-1">
                <span>Scientific name *</span>
                <input
                  type="text"
                  required
                  value={form.scientificName}
                  onChange={(e) => setForm((p) => ({ ...p, scientificName: e.target.value }))}
                  className="w-full h-9 px-3 italic bg-white dark:bg-[#0f1311] border border-[#e4dfd6] dark:border-[#28302b]"
                />
              </label>
              <label className="space-y-1">
                <span>Family *</span>
                <input
                  type="text"
                  required
                  value={form.family}
                  onChange={(e) => setForm((p) => ({ ...p, family: e.target.value }))}
                  className="w-full h-9 px-3 bg-white dark:bg-[#0f1311] border border-[#e4dfd6] dark:border-[#28302b]"
                />
              </label>
              <label className="space-y-1">
                <span>Genus</span>
                <input
                  type="text"
                  value={form.genus}
                  onChange={(e) => setForm((p) => ({ ...p, genus: e.target.value }))}
                  className="w-full h-9 px-3 bg-white dark:bg-[#0f1311] border border-[#e4dfd6] dark:border-[#28302b]"
                />
              </label>
              <label className="space-y-1">
                <span>Primary country *</span>
                <input
                  type="text"
                  required
                  value={form.country}
                  onChange={(e) => setForm((p) => ({ ...p, country: e.target.value }))}
                  className="w-full h-9 px-3 bg-white dark:bg-[#0f1311] border border-[#e4dfd6] dark:border-[#28302b]"
                />
              </label>
              <label className="space-y-1">
                <span>Continent *</span>
                <select
                  value={form.continent}
                  onChange={(e) => setForm((p) => ({ ...p, continent: e.target.value }))}
                  className="w-full h-9 px-3 bg-white dark:bg-[#0f1311] border border-[#e4dfd6] dark:border-[#28302b]"
                >
                  {CONTINENTS.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </label>
            </div>

            <label className="block space-y-1 text-xs">
              <span>Distribution (comma-separated countries)</span>
              <input
                type="text"
                value={form.nativeDistribution}
                onChange={(e) => setForm((p) => ({ ...p, nativeDistribution: e.target.value }))}
                placeholder="Japan, South Korea, China"
                className="w-full h-9 px-3 bg-white dark:bg-[#0f1311] border border-[#e4dfd6] dark:border-[#28302b]"
              />
            </label>

            <label className="block space-y-1 text-xs">
              <span>Botanical description</span>
              <textarea
                rows={3}
                value={form.description}
                onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                className="w-full p-3 bg-white dark:bg-[#0f1311] border border-[#e4dfd6] dark:border-[#28302b]"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs border-t border-[#e4dfd6] dark:border-[#28302b] pt-4">
              <div className="space-y-2">
                <label className="block font-medium">Photograph URL (https://)</label>
                <input
                  type="url"
                  value={form.photoUrl}
                  onChange={(e) => setForm((p) => ({ ...p, photoUrl: e.target.value }))}
                  placeholder="https://... (leave empty to remove)"
                  className="w-full h-9 px-3 bg-white dark:bg-[#0f1311] border border-[#e4dfd6] dark:border-[#28302b]"
                />
                <label className="inline-flex items-center gap-1.5 text-[#1f4e3d] dark:text-[#79b89f] cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploadingAsset ? 'Uploading…' : 'Upload photo (max 5 MB)'}</span>
                  <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => void handleUploadAsset(e, 'photo')} className="sr-only" />
                </label>
              </div>
              <div className="space-y-2">
                <label className="block font-medium">GLB/GLTF 3D model URL (https://)</label>
                <input
                  type="url"
                  value={form.modelUrl}
                  onChange={(e) => setForm((p) => ({ ...p, modelUrl: e.target.value }))}
                  placeholder="https://... (leave empty to remove)"
                  className="w-full h-9 px-3 bg-white dark:bg-[#0f1311] border border-[#e4dfd6] dark:border-[#28302b]"
                />
                <label className="inline-flex items-center gap-1.5 text-[#1f4e3d] dark:text-[#79b89f] cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploadingAsset ? 'Uploading…' : 'Upload .glb/.gltf (max 25 MB)'}</span>
                  <input type="file" accept=".glb,.gltf" onChange={(e) => void handleUploadAsset(e, 'model')} className="sr-only" />
                </label>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3">
              <button type="button" onClick={() => setFormOpen(false)} className="h-9 px-4 text-xs border border-[#e4dfd6] dark:border-[#28302b] cursor-pointer">
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving || uploadingAsset}
                className="h-9 px-5 text-xs font-medium bg-[#1f4e3d] text-white dark:bg-[#79b89f] dark:text-[#0f1311] inline-flex items-center gap-1.5 cursor-pointer"
              >
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Save record
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete flower record?"
        description={`This permanently removes ${deleteTarget?.scientificName} from the catalog and writes an audit log entry.`}
        confirmLabel="Delete record"
        destructive
        busy={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}
