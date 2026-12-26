'use client';

import { useEffect, useState } from 'react';
import { Edit, Eye, Plus, Trash } from 'lucide-react';
import CustomTable from '../../../components/Table';
import Pagination from '../../../components/Pagination';
import { ConfirmModal, FormModal } from '../../../components/Modal';
import {
    createAdminPermission,
    createAdminRole,
    deleteAdminPermission,
    deleteAdminRole,
    getAdminPermissions,
    getAdminRoles,
    updateAdminPermission,
    updateAdminRole,
} from '../../../lib/admin-roles-permissions';
import type { AdminPermission, AdminRole } from '../../../types';

type RoleModal = { id?: number; name: string; description: string; permissionKeys: string[] };
type PermissionModal = { id?: number; key: string; description: string };

export default function RolesPermissionsPage() {
    const [tab, setTab] = useState<'roles' | 'permissions'>('roles');
    const [roles, setRoles] = useState<AdminRole[]>([]);
    const [permissions, setPermissions] = useState<AdminPermission[]>([]);
    const [page, setPage] = useState(1);
    const [q, setQ] = useState('');
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState<string | null>(null);
    const [roleModal, setRoleModal] = useState<RoleModal | null>(null);
    const [permissionModal, setPermissionModal] = useState<PermissionModal | null>(null);
    const [viewRole, setViewRole] = useState<AdminRole | null>(null);
    const [viewPermission, setViewPermission] = useState<AdminPermission | null>(null);
    const [confirm, setConfirm] = useState<{ title: string; message: string; action: () => void } | null>(null);
    const limit = 10;

    async function loadData() {
        try {
            setIsLoading(true);
            setError(null);
            const token = localStorage.getItem('token');
            if (!token) throw new Error('An authentication token is required.');
            const [roleData, permissionData] = await Promise.all([
                getAdminRoles(token),
                getAdminPermissions(token),
            ]);
            setRoles(roleData);
            setPermissions(permissionData);
        } catch (requestError) {
            setError(requestError instanceof Error ? requestError.message : 'Unable to load data.');
        } finally {
            setIsLoading(false);
        }
    }

    useEffect(() => {
        void loadData();
    }, []);

    function changeTab(nextTab: 'roles' | 'permissions') {
        setTab(nextTab);
        setPage(1);
        setQ('');
    }

    async function saveRole(event: React.FormEvent) {
        event.preventDefault();
        if (!roleModal) return;
        try {
            const token = localStorage.getItem('token');
            if (!token) throw new Error('An authentication token is required.');
            if (roleModal.id) {
                const existing = roles.find((role) => role.id === roleModal.id);
                await updateAdminRole(token, roleModal.id, {
                    ...(!existing?.isSystem ? { name: roleModal.name } : {}),
                    description: roleModal.description || null,
                    ...(existing?.name !== 'ADMIN' ? { permissions: roleModal.permissionKeys } : {}),
                });
            } else {
                await createAdminRole(token, {
                    name: roleModal.name,
                    description: roleModal.description || null,
                    permissions: roleModal.permissionKeys,
                });
            }
            setRoleModal(null);
            setSuccess(roleModal.id ? 'Role updated successfully.' : 'Role created successfully.');
            await loadData();
        } catch (requestError) {
            setError(requestError instanceof Error ? requestError.message : 'Unable to save role.');
        }
    }

    async function removeRole(role: AdminRole) {
        try {
            const token = localStorage.getItem('token');
            if (!token) throw new Error('An authentication token is required.');
            await deleteAdminRole(token, role.id);
            setConfirm(null);
            setSuccess('Role deleted successfully.');
            await loadData();
        } catch (requestError) {
            setConfirm(null);
            setError(requestError instanceof Error ? requestError.message : 'Unable to delete role.');
        }
    }

    async function savePermission(event: React.FormEvent) {
        event.preventDefault();
        if (!permissionModal) return;
        try {
            const token = localStorage.getItem('token');
            if (!token) throw new Error('An authentication token is required.');
            if (permissionModal.id) {
                const existing = permissions.find((permission) => permission.id === permissionModal.id);
                await updateAdminPermission(token, permissionModal.id, {
                    ...(!existing?.isSystem ? { key: permissionModal.key } : {}),
                    description: permissionModal.description || null,
                });
            } else {
                await createAdminPermission(token, {
                    key: permissionModal.key,
                    description: permissionModal.description || null,
                });
            }
            setPermissionModal(null);
            setSuccess(permissionModal.id ? 'Permission updated successfully.' : 'Permission created successfully.');
            await loadData();
        } catch (requestError) {
            setError(requestError instanceof Error ? requestError.message : 'Unable to save permission.');
        }
    }

    async function removePermission(permission: AdminPermission) {
        try {
            const token = localStorage.getItem('token');
            if (!token) throw new Error('An authentication token is required.');
            await deleteAdminPermission(token, permission.id);
            setConfirm(null);
            setSuccess('Permission deleted successfully.');
            await loadData();
        } catch (requestError) {
            setConfirm(null);
            setError(requestError instanceof Error ? requestError.message : 'Unable to delete permission.');
        }
    }

    const query = q.trim().toLowerCase();
    const filteredRoles = roles.filter((role) =>
        !query ||
        role.name.toLowerCase().includes(query) ||
        (role.description ?? '').toLowerCase().includes(query)
    );
    const filteredPermissions = permissions.filter((permission) =>
        !query ||
        permission.key.toLowerCase().includes(query) ||
        (permission.description ?? '').toLowerCase().includes(query)
    );
    const rolePages = Math.max(1, Math.ceil(filteredRoles.length / limit));
    const permissionPages = Math.max(1, Math.ceil(filteredPermissions.length / limit));
    const currentRolePage = Math.min(page, rolePages);
    const currentPermissionPage = Math.min(page, permissionPages);
    const pagedRoles = filteredRoles.slice((currentRolePage - 1) * limit, currentRolePage * limit);
    const pagedPermissions = filteredPermissions.slice((currentPermissionPage - 1) * limit, currentPermissionPage * limit);

    const roleColumns = [
        { key: 'name', label: 'Role', width: '22%', render: (_value: unknown, role: AdminRole) => (
            <div className="flex items-center gap-2"><span className="font-semibold">{role.name}</span>{role.isSystem && <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-bold text-gray-600">System</span>}</div>
        ) },
        { key: 'description', label: 'Description', width: '28%' },
        { key: 'permissions', label: 'Permissions', width: '38%', render: (_value: unknown, role: AdminRole) => (
            <div className="flex flex-wrap gap-1">
                {role.permissions.length ? role.permissions.slice(0, 4).map((permission) => (
                    <span key={permission.id} className="rounded bg-[#EEF0FF] px-2 py-1 text-[10px] font-medium text-[#4942F5]">{permission.key}</span>
                )) : <span className="text-xs text-gray-400">No permissions</span>}
                {role.permissions.length > 4 && <span className="rounded bg-gray-100 px-2 py-1 text-[10px] font-medium text-gray-600">+{role.permissions.length - 4}</span>}
            </div>
        ) },
        { key: 'actions', label: 'Actions', width: '12%', render: (_value: unknown, role: AdminRole) => (
            <div className="flex items-center gap-2">
                <button type="button" onClick={() => setViewRole(role)} className="text-blue-600 hover:text-blue-800" aria-label={`View ${role.name}`}><Eye className="h-4 w-4" /></button>
                <button type="button" onClick={() => setRoleModal({ id: role.id, name: role.name, description: role.description ?? '', permissionKeys: role.permissions.map((permission) => permission.key) })} className="text-gray-600 hover:text-gray-900" aria-label={`Edit ${role.name}`}><Edit className="h-4 w-4" /></button>
                <button type="button" disabled={role.isSystem} onClick={() => setConfirm({ title: 'Delete role', message: `Delete "${role.name}"?`, action: () => void removeRole(role) })} className="text-red-600 hover:text-red-800 disabled:cursor-not-allowed disabled:opacity-30" aria-label={`Delete ${role.name}`}><Trash className="h-4 w-4" /></button>
            </div>
        ) },
    ];

    const permissionColumns = [
        { key: 'key', label: 'Permission key', width: '30%', render: (_value: unknown, permission: AdminPermission) => (
            <div className="flex items-center gap-2"><code className="font-semibold text-[#4942F5]">{permission.key}</code>{permission.isSystem && <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-bold text-gray-600">System</span>}</div>
        ) },
        { key: 'description', label: 'Description', width: '38%' },
        { key: 'roles', label: 'Assigned roles', width: '20%', render: (_value: unknown, permission: AdminPermission) => (
            <span>{permission.roles.map((role) => role.name).join(', ') || '-'}</span>
        ) },
        { key: 'actions', label: 'Actions', width: '12%', render: (_value: unknown, permission: AdminPermission) => (
            <div className="flex items-center gap-2">
                <button type="button" onClick={() => setViewPermission(permission)} className="text-blue-600 hover:text-blue-800" aria-label={`View ${permission.key}`}><Eye className="h-4 w-4" /></button>
                <button type="button" onClick={() => setPermissionModal({ id: permission.id, key: permission.key, description: permission.description ?? '' })} className="text-gray-600 hover:text-gray-900" aria-label={`Edit ${permission.key}`}><Edit className="h-4 w-4" /></button>
                <button type="button" disabled={permission.isSystem} onClick={() => setConfirm({ title: 'Delete permission', message: `Delete "${permission.key}"?`, action: () => void removePermission(permission) })} className="text-red-600 hover:text-red-800 disabled:cursor-not-allowed disabled:opacity-30" aria-label={`Delete ${permission.key}`}><Trash className="h-4 w-4" /></button>
            </div>
        ) },
    ];

    return (
        <section>
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-[26px] font-bold leading-tight">Roles &amp; Permissions</h1>
                    <p className="mt-1 text-[12px] text-gray-500">Manage access roles and permission assignments</p>
                </div>
                <button type="button" onClick={() => tab === 'roles'
                    ? setRoleModal({ name: '', description: '', permissionKeys: [] })
                    : setPermissionModal({ key: '', description: '' })} className="flex items-center gap-1 rounded-[5px] bg-[#4942F5] px-4 py-2.5 text-[12px] font-semibold text-white">
                    <Plus className="h-4 w-4" /> {tab === 'roles' ? 'New role' : 'New permission'}
                </button>
            </div>

            <div className="mt-5 flex border-b border-gray-200">
                <button type="button" onClick={() => changeTab('roles')} className={`border-b-2 px-4 py-3 text-sm font-semibold ${tab === 'roles' ? 'border-[#4942F5] text-[#4942F5]' : 'border-transparent text-gray-500'}`}>Roles</button>
                <button type="button" onClick={() => changeTab('permissions')} className={`border-b-2 px-4 py-3 text-sm font-semibold ${tab === 'permissions' ? 'border-[#4942F5] text-[#4942F5]' : 'border-transparent text-gray-500'}`}>Permissions</button>
            </div>

            <div className="mt-4 rounded-[8px] bg-white p-4 shadow-[0_1px_4px_rgba(15,23,42,0.12)]">
                <input value={q} onChange={(event) => { setPage(1); setQ(event.target.value); }} placeholder={tab === 'roles' ? 'Search roles...' : 'Search permissions...'} className="mb-4 h-[38px] min-w-48 w-full rounded-[5px] border border-gray-300 px-3 text-[12px]" />
                {error && <p className="mb-3 rounded bg-red-50 p-3 text-sm text-red-600" role="alert">{error}</p>}
                {success && <p className="mb-3 rounded bg-green-50 p-3 text-sm text-green-700" role="status">{success}</p>}
                {isLoading ? <p className="py-8 text-center text-sm text-gray-500">Loading...</p> : (
                    <CustomTable
                        columns={tab === 'roles' ? roleColumns : permissionColumns}
                        data={tab === 'roles' ? pagedRoles : pagedPermissions}
                        padding="px-2 py-3"
                        headerPadding="pb-2"
                        emptyMessage={tab === 'roles' ? 'No roles found' : 'No permissions found'}
                    />
                )}
                {tab === 'roles' ? (
                    <Pagination page={currentRolePage} totalPages={rolePages} total={filteredRoles.length} limit={limit} itemLabel="roles" onPageChange={setPage} />
                ) : (
                    <Pagination page={currentPermissionPage} totalPages={permissionPages} total={filteredPermissions.length} limit={limit} itemLabel="permissions" onPageChange={setPage} />
                )}
            </div>

            <FormModal open={roleModal !== null} title={roleModal?.id ? 'Edit role' : 'Create role'} submitLabel={roleModal?.id ? 'Save role' : 'Create role'} onSubmit={saveRole} onClose={() => setRoleModal(null)}>
                <label className="block">
                    <span className="mb-1 block text-sm font-medium">Role name</span>
                    <input required pattern="[A-Z][A-Z0-9_]{1,63}" title="Use uppercase letters, numbers, and underscores" disabled={Boolean(roleModal?.id && roles.find((role) => role.id === roleModal.id)?.isSystem)} value={roleModal?.name ?? ''} onChange={(event) => setRoleModal((current) => current ? { ...current, name: event.target.value } : current)} className="h-[40px] w-full rounded border border-gray-300 px-3 disabled:bg-gray-100" />
                </label>
                <label className="block">
                    <span className="mb-1 block text-sm font-medium">Description</span>
                    <textarea rows={2} value={roleModal?.description ?? ''} onChange={(event) => setRoleModal((current) => current ? { ...current, description: event.target.value } : current)} className="w-full rounded border border-gray-300 px-3 py-2" />
                </label>
                <fieldset className="block">
                    <legend className="mb-2 text-sm font-medium">Permissions</legend>
                    <div className="max-h-52 overflow-y-auto rounded border border-gray-200 p-3">
                        {permissions.length ? permissions.map((permission) => {
                            const adminLocked = Boolean(roleModal?.id && roles.find((role) => role.id === roleModal.id)?.name === 'ADMIN');
                            return (
                                <label key={permission.id} className="flex cursor-pointer items-start gap-2 py-1.5">
                                    <input type="checkbox" checked={roleModal?.permissionKeys.includes(permission.key) ?? false} disabled={adminLocked} onChange={(event) => setRoleModal((current) => current ? { ...current, permissionKeys: event.target.checked ? [...current.permissionKeys, permission.key] : current.permissionKeys.filter((key) => key !== permission.key) } : current)} className="mt-0.5 h-4 w-4 accent-[#4942F5]" />
                                    <span><code className="text-xs font-semibold text-gray-800">{permission.key}</code>{permission.description && <span className="block text-xs text-gray-500">{permission.description}</span>}</span>
                                </label>
                            );
                        }) : <p className="text-sm text-gray-500">No permissions available.</p>}
                    </div>
                </fieldset>
            </FormModal>

            <FormModal open={permissionModal !== null} title={permissionModal?.id ? 'Edit permission' : 'Create permission'} submitLabel={permissionModal?.id ? 'Save permission' : 'Create permission'} onSubmit={savePermission} onClose={() => setPermissionModal(null)}>
                <label className="block">
                    <span className="mb-1 block text-sm font-medium">Permission key</span>
                    <input required pattern="[a-z_]+:[a-z_]+" title="Use the format action:resource" disabled={Boolean(permissionModal?.id && permissions.find((permission) => permission.id === permissionModal.id)?.isSystem)} value={permissionModal?.key ?? ''} onChange={(event) => setPermissionModal((current) => current ? { ...current, key: event.target.value } : current)} className="h-[40px] w-full rounded border border-gray-300 px-3 disabled:bg-gray-100" />
                </label>
                <label className="block">
                    <span className="mb-1 block text-sm font-medium">Description</span>
                    <textarea rows={3} value={permissionModal?.description ?? ''} onChange={(event) => setPermissionModal((current) => current ? { ...current, description: event.target.value } : current)} className="w-full rounded border border-gray-300 px-3 py-2" />
                </label>
            </FormModal>

            <ConfirmModal open={confirm !== null} title={confirm?.title ?? ''} message={confirm?.message ?? ''} confirmLabel="Delete" onConfirm={() => confirm?.action()} onClose={() => setConfirm(null)} />

            <FormModal open={viewRole !== null} title="Role details" submitLabel="Close" onSubmit={(event) => { event.preventDefault(); setViewRole(null); }} onClose={() => setViewRole(null)}>
                {viewRole && (
                    <div className="space-y-3 text-sm">
                        <p><strong>Name:</strong> {viewRole.name}</p>
                        <p><strong>Description:</strong> {viewRole.description || '-'}</p>
                        <p><strong>Type:</strong> {viewRole.isSystem ? 'System role' : 'Custom role'}</p>
                        <div><strong>Permissions:</strong>{viewRole.permissions.length ? <ul className="mt-2 max-h-48 list-disc space-y-1 overflow-y-auto pl-5">{viewRole.permissions.map((permission) => <li key={permission.id}><code>{permission.key}</code>{permission.description && <span className="ml-2 text-gray-500">{permission.description}</span>}</li>)}</ul> : <p className="mt-1 text-gray-500">No permissions assigned.</p>}</div>
                    </div>
                )}
            </FormModal>

            <FormModal open={viewPermission !== null} title="Permission details" submitLabel="Close" onSubmit={(event) => { event.preventDefault(); setViewPermission(null); }} onClose={() => setViewPermission(null)}>
                {viewPermission && (
                    <div className="space-y-3 text-sm">
                        <p><strong>Key:</strong> <code>{viewPermission.key}</code></p>
                        <p><strong>Description:</strong> {viewPermission.description || '-'}</p>
                        <p><strong>Type:</strong> {viewPermission.isSystem ? 'System permission' : 'Custom permission'}</p>
                        <p><strong>Assigned roles:</strong> {viewPermission.roles.map((role) => role.name).join(', ') || '-'}</p>
                    </div>
                )}
            </FormModal>
        </section>
    );
}
