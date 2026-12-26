'use client';

import { useEffect, useState } from 'react';
import { Edit, Eye, Plus, Trash } from 'lucide-react';
import CustomTable from '../../../components/Table';
import Pagination from '../../../components/Pagination';
import { ConfirmModal, FormModal } from '../../../components/Modal';
import {
    createAdminCategory,
    deleteAdminCategory,
    getAdminCategories,
    updateAdminCategory,
} from '../../../lib/courses';
import type { CategorySummary } from '../../../types';

type CategoryModal = { id?: number; name: string; slug: string };

function slugify(value: string) {
    return value
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
}

export default function CategoriesPage() {
    const [categories, setCategories] = useState<CategorySummary[]>([]);
    const [page, setPage] = useState(1);
    const [q, setQ] = useState('');
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState<string | null>(null);
    const [modal, setModal] = useState<CategoryModal | null>(null);
    const [viewCategory, setViewCategory] = useState<CategorySummary | null>(null);
    const [confirm, setConfirm] = useState<{ title: string; message: string; action: () => void } | null>(null);
    const limit = 10;

    async function loadCategories() {
        try {
            setIsLoading(true);
            setError(null);
            const token = localStorage.getItem('token');
            if (!token) throw new Error('An authentication token is required.');
            setCategories(await getAdminCategories(token));
        } catch (requestError) {
            setError(requestError instanceof Error ? requestError.message : 'Unable to load categories.');
        } finally {
            setIsLoading(false);
        }
    }

    useEffect(() => {
        void loadCategories();
    }, []);

    async function saveCategory(event: React.FormEvent) {
        event.preventDefault();
        if (!modal) return;
        try {
            const token = localStorage.getItem('token');
            if (!token) throw new Error('An authentication token is required.');
            const input = {
                name: modal.name.trim(),
                slug: slugify(modal.slug) || slugify(modal.name),
            };
            if (modal.id) {
                await updateAdminCategory(token, modal.id, input);
                setSuccess('Category updated successfully.');
            } else {
                await createAdminCategory(token, input);
                setSuccess('Category created successfully.');
            }
            setModal(null);
            await loadCategories();
        } catch (requestError) {
            setError(requestError instanceof Error ? requestError.message : 'Unable to save category.');
        }
    }

    async function removeCategory(category: CategorySummary) {
        try {
            const token = localStorage.getItem('token');
            if (!token) throw new Error('An authentication token is required.');
            await deleteAdminCategory(token, category.id);
            setConfirm(null);
            setSuccess('Category deleted successfully.');
            await loadCategories();
        } catch (requestError) {
            setConfirm(null);
            setError(requestError instanceof Error ? requestError.message : 'Unable to delete category.');
        }
    }

    const query = q.trim().toLowerCase();
    const filtered = categories.filter((category) =>
        !query ||
        category.name.toLowerCase().includes(query) ||
        category.slug.toLowerCase().includes(query)
    );
    const totalPages = Math.max(1, Math.ceil(filtered.length / limit));
    const currentPage = Math.min(page, totalPages);
    const paged = filtered.slice((currentPage - 1) * limit, currentPage * limit);

    const columns = [
        { key: 'name', label: 'Category name', width: '32%' },
        { key: 'slug', label: 'Slug', width: '42%', render: (_value: unknown, category: CategorySummary) => (
            <code className="rounded bg-gray-100 px-2 py-1 text-xs text-gray-700">{category.slug}</code>
        ) },
        { key: 'actions', label: 'Actions', width: '26%', render: (_value: unknown, category: CategorySummary) => (
            <div className="flex items-center gap-2">
                <button type="button" onClick={() => setViewCategory(category)} className="text-blue-600 hover:text-blue-800" aria-label={`View ${category.name}`}>
                    <Eye className="h-4 w-4" />
                </button>
                <button type="button" onClick={() => setModal({ id: category.id, name: category.name, slug: category.slug })} className="text-gray-600 hover:text-gray-900" aria-label={`Edit ${category.name}`}>
                    <Edit className="h-4 w-4" />
                </button>
                <button type="button" onClick={() => setConfirm({
                    title: 'Delete category',
                    message: `Delete "${category.name}"? Courses in this category will no longer have a category.`,
                    action: () => void removeCategory(category),
                })} className="text-red-600 hover:text-red-800" aria-label={`Delete ${category.name}`}>
                    <Trash className="h-4 w-4" />
                </button>
            </div>
        ) },
    ];

    return (
        <section>
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-[26px] font-bold leading-tight">Categories</h1>
                    <p className="mt-1 text-[12px] text-gray-500">Manage course categories</p>
                </div>
                <button type="button" onClick={() => setModal({ name: '', slug: '' })} className="flex items-center gap-1 rounded-[5px] bg-[#4942F5] px-4 py-2.5 text-[12px] font-semibold text-white">
                    <Plus className="h-4 w-4" /> New category
                </button>
            </div>

            <div className="mt-5 rounded-[8px] bg-white p-4 shadow-[0_1px_4px_rgba(15,23,42,0.12)]">
                <input
                    value={q}
                    onChange={(event) => { setPage(1); setQ(event.target.value); }}
                    placeholder="Search categories..."
                    className="mb-4 h-[38px] min-w-48 w-full rounded-[5px] border border-gray-300 px-3 text-[12px]"
                />
                {error && <p className="mb-3 rounded bg-red-50 p-3 text-sm text-red-600" role="alert">{error}</p>}
                {success && <p className="mb-3 rounded bg-green-50 p-3 text-sm text-green-700" role="status">{success}</p>}
                {isLoading ? (
                    <p className="py-8 text-center text-sm text-gray-500">Loading...</p>
                ) : (
                    <CustomTable
                        columns={columns}
                        data={paged}
                        padding="px-2 py-3"
                        headerPadding="pb-2"
                        emptyMessage="No categories found"
                    />
                )}
                <Pagination
                    page={currentPage}
                    totalPages={totalPages}
                    total={filtered.length}
                    limit={limit}
                    itemLabel="categories"
                    onPageChange={setPage}
                />
            </div>

            <FormModal
                open={modal !== null}
                title={modal?.id ? 'Edit category' : 'Create category'}
                submitLabel={modal?.id ? 'Save category' : 'Create category'}
                onSubmit={saveCategory}
                onClose={() => setModal(null)}
            >
                <label className="block">
                    <span className="mb-1 block text-sm font-medium">Name</span>
                    <input
                        required
                        minLength={2}
                        value={modal?.name ?? ''}
                        onChange={(event) => setModal((current) => {
                            if (!current) return current;
                            return {
                                ...current,
                                name: event.target.value,
                                slug: current.id ? current.slug : slugify(event.target.value),
                            };
                        })}
                        className="h-[40px] w-full rounded border border-gray-300 px-3"
                    />
                </label>
                <label className="block">
                    <span className="mb-1 block text-sm font-medium">Slug</span>
                    <input
                        required
                        minLength={2}
                        value={modal?.slug ?? ''}
                        onChange={(event) => setModal((current) => current ? { ...current, slug: event.target.value } : current)}
                        className="h-[40px] w-full rounded border border-gray-300 px-3"
                    />
                </label>
            </FormModal>

            <ConfirmModal
                open={confirm !== null}
                title={confirm?.title ?? ''}
                message={confirm?.message ?? ''}
                confirmLabel="Delete"
                onConfirm={() => confirm?.action()}
                onClose={() => setConfirm(null)}
            />

            <FormModal
                open={viewCategory !== null}
                title="Category details"
                submitLabel="Close"
                onSubmit={(event) => { event.preventDefault(); setViewCategory(null); }}
                onClose={() => setViewCategory(null)}
            >
                {viewCategory && (
                    <div className="space-y-2 text-sm">
                        <p><strong>Name:</strong> {viewCategory.name}</p>
                        <p><strong>Slug:</strong> <code>{viewCategory.slug}</code></p>
                        <p><strong>ID:</strong> {viewCategory.id}</p>
                    </div>
                )}
            </FormModal>
        </section>
    );
}
