import { useMemo, useState } from 'react';
import { Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import {
  formatPHP,
  type PrintingRequest,
  type PrintingService,
  type User,
  type UserRole,
} from '../types';
import { readApiJson } from '../utils/api';

interface AdminPanelViewProps {
  services: PrintingService[];
  users: User[];
  requests: PrintingRequest[];
  authToken: string;
  currentUserId?: string;
  onRefresh: () => void;
}

interface FeedbackMessage {
  type: 'success' | 'error';
  text: string;
}

export function AdminPanelView({
  services,
  users,
  requests,
  authToken,
  currentUserId,
  onRefresh,
}: AdminPanelViewProps) {
  const [editingServiceId, setEditingServiceId] = useState<string | null>(null);
  const [svcName, setSvcName] = useState('');
  const [svcDesc, setSvcDesc] = useState('');
  const [svcPrice, setSvcPrice] = useState('2.00');
  const [svcUnit, setSvcUnit] = useState('per page');
  const [svcActive, setSvcActive] = useState(true);
  const [savingService, setSavingService] = useState(false);
  const [busyServiceId, setBusyServiceId] = useState<string | null>(null);
  const [confirmDeleteServiceId, setConfirmDeleteServiceId] = useState<string | null>(null);

  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [userName, setUserName] = useState('');
  const [userEmail, setUserEmail] = useState('');
  const [userRole, setUserRole] = useState<UserRole>('STAFF');
  const [userPassword, setUserPassword] = useState('');
  const [savingUser, setSavingUser] = useState(false);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [confirmDeleteUserId, setConfirmDeleteUserId] = useState<string | null>(null);

  const [feedback, setFeedback] = useState<FeedbackMessage | null>(null);

  const totalRevenue = useMemo(
    () =>
      requests.reduce(
        (sum, r) => sum + (r.paymentRecord ? r.paymentRecord.amount : 0),
        0
      ),
    [requests]
  );

  const completedCount = useMemo(
    () => requests.filter((r) => r.status === 'COMPLETED' || r.status === 'PICKED_UP').length,
    [requests]
  );

  function startEditService(svc: PrintingService) {
    setEditingServiceId(svc.serviceId);
    setSvcName(svc.name);
    setSvcDesc(svc.description);
    setSvcPrice(String(svc.basePrice));
    setSvcUnit(svc.unitLabel);
    setSvcActive(svc.active);
    setFeedback(null);
  }

  function cancelEditService() {
    setEditingServiceId(null);
    setSvcName('');
    setSvcDesc('');
    setSvcPrice('2.00');
    setSvcUnit('per page');
    setSvcActive(true);
  }

  async function handleSaveService(e: React.FormEvent) {
    e.preventDefault();
    if (!svcName.trim()) return;
    setSavingService(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/services', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          serviceId: editingServiceId || undefined,
          name: svcName.trim(),
          description: svcDesc.trim(),
          basePrice: parseFloat(svcPrice) || 0,
          unitLabel: svcUnit.trim() || 'per page',
          active: editingServiceId ? svcActive : true,
        }),
      });
      const data = await readApiJson<{ error?: string }>(res);
      if (!res.ok) throw new Error(data.error || 'Failed to save printing service.');
      const wasEdit = Boolean(editingServiceId);
      cancelEditService();
      setFeedback({
        type: 'success',
        text: wasEdit ? 'Printing service updated.' : 'Printing service added.',
      });
      onRefresh();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Error saving service.',
      });
    } finally {
      setSavingService(false);
    }
  }

  async function toggleServiceActive(svc: PrintingService) {
    setBusyServiceId(svc.serviceId);
    setFeedback(null);
    try {
      const res = await fetch('/api/services', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ ...svc, active: !svc.active }),
      });
      const data = await readApiJson<{ error?: string }>(res);
      if (!res.ok) throw new Error(data.error || 'Failed to update service status.');
      setFeedback({
        type: 'success',
        text: `${svc.name} is now ${!svc.active ? 'active' : 'disabled'}.`,
      });
      onRefresh();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Error updating service status.',
      });
    } finally {
      setBusyServiceId(null);
    }
  }

  async function handleDeleteService(serviceId: string) {
    setBusyServiceId(serviceId);
    setFeedback(null);
    try {
      const res = await fetch(`/api/services/${encodeURIComponent(serviceId)}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      });
      const data = await readApiJson<{ error?: string }>(res);
      if (!res.ok) throw new Error(data.error || 'Failed to delete service.');
      if (editingServiceId === serviceId) cancelEditService();
      setConfirmDeleteServiceId(null);
      setFeedback({ type: 'success', text: 'Printing service removed.' });
      onRefresh();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Error deleting service.',
      });
    } finally {
      setBusyServiceId(null);
    }
  }

  function startEditUser(u: User) {
    setEditingUserId(u.userId);
    setUserName(u.name);
    setUserEmail(u.email);
    setUserRole(u.role);
    setUserPassword('');
    setFeedback(null);
  }

  function cancelEditUser() {
    setEditingUserId(null);
    setUserName('');
    setUserEmail('');
    setUserRole('STAFF');
    setUserPassword('');
  }

  async function handleSaveUser(e: React.FormEvent) {
    e.preventDefault();
    if (!userName.trim() || !userEmail.trim()) return;
    setSavingUser(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          userId: editingUserId || undefined,
          name: userName.trim(),
          email: userEmail.trim(),
          role: userRole,
          password: userPassword.trim() || undefined,
        }),
      });
      const data = await readApiJson<{ error?: string }>(res);
      if (!res.ok) throw new Error(data.error || 'Failed to save user.');
      const wasEdit = Boolean(editingUserId);
      cancelEditUser();
      setFeedback({
        type: 'success',
        text: wasEdit ? 'User account updated.' : 'User account created.',
      });
      onRefresh();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Error saving user.',
      });
    } finally {
      setSavingUser(false);
    }
  }

  async function handleChangeRole(user: User, nextRole: UserRole) {
    setBusyUserId(user.userId);
    setFeedback(null);
    try {
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ ...user, role: nextRole }),
      });
      const data = await readApiJson<{ error?: string }>(res);
      if (!res.ok) throw new Error(data.error || 'Failed to update user role.');
      setFeedback({
        type: 'success',
        text: `${user.name} role updated to ${nextRole}.`,
      });
      onRefresh();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Error updating user role.',
      });
    } finally {
      setBusyUserId(null);
    }
  }

  async function handleDeleteUser(userId: string) {
    setBusyUserId(userId);
    setFeedback(null);
    try {
      const res = await fetch(`/api/users/${encodeURIComponent(userId)}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      });
      const data = await readApiJson<{ error?: string }>(res);
      if (!res.ok) throw new Error(data.error || 'Failed to delete user.');
      if (editingUserId === userId) cancelEditUser();
      setConfirmDeleteUserId(null);
      setFeedback({ type: 'success', text: 'User account removed.' });
      onRefresh();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Error deleting user.',
      });
    } finally {
      setBusyUserId(null);
    }
  }

  return (
    <div className="space-y-8">
      <div className="border-b border-slate-200 pb-5">
        <p className="text-xs font-medium text-blue-700">Shop Administration</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Services, Pricing & User Roles
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Configure Hannah Printing Shop service rates, manage staff and customer accounts, and view recorded pickup payments.
        </p>
      </div>

      {feedback && (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={`flex items-center justify-between gap-3 rounded-lg border px-4 py-2.5 text-xs font-medium ${
            feedback.type === 'error'
              ? 'border-red-200 bg-red-50 text-red-800'
              : 'border-emerald-200 bg-emerald-50 text-emerald-900'
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Dismiss message"
            className="rounded p-0.5 hover:bg-black/5"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* 4-column Admin Summary */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Total Requests</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {requests.length}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Completed / Picked Up</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
            {completedCount}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Recorded Payments</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {formatPHP(totalRevenue)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Active Services</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-blue-700 tabular-nums">
            {services.filter((s) => s.active).length}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        {/* Printing Services Management */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Printing Services Catalog</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Active services appear immediately in the Customer Print Request Form.
            </p>
          </div>

          <div className="divide-y divide-slate-200 border-y border-slate-200">
            {services.map((svc) => (
              <div key={svc.serviceId} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-slate-900">{svc.name}</p>
                  <p className="text-xs text-slate-500">{svc.description}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
                    {formatPHP(svc.basePrice)} / {svc.unitLabel}
                  </span>
                  <button
                    type="button"
                    disabled={busyServiceId === svc.serviceId}
                    onClick={() => toggleServiceActive(svc)}
                    className={`rounded-md border px-2.5 py-1 text-xs font-medium ${
                      svc.active
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                        : 'border-slate-200 bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {svc.active ? 'Active' : 'Disabled'}
                  </button>
                  <button
                    type="button"
                    onClick={() => startEditService(svc)}
                    aria-label={`Edit ${svc.name}`}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  {confirmDeleteServiceId === svc.serviceId ? (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={busyServiceId === svc.serviceId}
                        onClick={() => handleDeleteService(svc.serviceId)}
                        className="rounded bg-red-700 px-2 py-1 text-[11px] font-medium text-white hover:bg-red-800"
                      >
                        Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteServiceId(null)}
                        className="rounded border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50"
                      >
                        No
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteServiceId(svc.serviceId)}
                      aria-label={`Delete ${svc.name}`}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <form onSubmit={handleSaveService} className="space-y-3 pt-1">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-slate-800">
                {editingServiceId ? 'Edit Printing Service' : 'Add New Service Option'}
              </p>
              {editingServiceId && (
                <button
                  type="button"
                  onClick={cancelEditService}
                  className="text-xs font-medium text-slate-500 hover:text-slate-800"
                >
                  Cancel Edit
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                type="text"
                required
                value={svcName}
                onChange={(e) => setSvcName(e.target.value)}
                placeholder="Service name (e.g. Lamination)"
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
              />
              <div className="flex gap-2">
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  required
                  value={svcPrice}
                  onChange={(e) => setSvcPrice(e.target.value)}
                  className="w-24 rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs tabular-nums"
                />
                <input
                  type="text"
                  value={svcUnit}
                  onChange={(e) => setSvcUnit(e.target.value)}
                  placeholder="per sheet"
                  className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
            </div>
            <input
              type="text"
              value={svcDesc}
              onChange={(e) => setSvcDesc(e.target.value)}
              placeholder="Short service description..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={savingService}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-50"
              >
                {editingServiceId ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                {editingServiceId ? 'Update Service' : 'Add Service'}
              </button>
            </div>
          </form>
        </section>

        {/* Users & Role Management */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Users & Access Roles</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Manage Customer, Shop Staff, and Administrator accounts.
            </p>
          </div>

          <div className="divide-y divide-slate-200 border-y border-slate-200">
            {users.map((u) => {
              const isSelf = u.userId === currentUserId;
              return (
                <div key={u.userId} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-900">
                      {u.name}
                      {isSelf && (
                        <span className="ml-1.5 text-[11px] font-normal text-slate-500">(You)</span>
                      )}
                    </p>
                    <p className="truncate text-xs text-slate-500">{u.email}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <select
                      aria-label={`Role for ${u.name}`}
                      disabled={busyUserId === u.userId || isSelf}
                      value={u.role}
                      onChange={(e) => handleChangeRole(u, e.target.value as UserRole)}
                      className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 disabled:bg-slate-100 disabled:text-slate-500"
                    >
                      <option value="CUSTOMER">CUSTOMER</option>
                      <option value="STAFF">STAFF</option>
                      <option value="ADMIN">ADMIN</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => startEditUser(u)}
                      aria-label={`Edit ${u.name}`}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    {!isSelf &&
                      (confirmDeleteUserId === u.userId ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={busyUserId === u.userId}
                            onClick={() => handleDeleteUser(u.userId)}
                            className="rounded bg-red-700 px-2 py-1 text-[11px] font-medium text-white hover:bg-red-800"
                          >
                            Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteUserId(null)}
                            className="rounded border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50"
                          >
                            No
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteUserId(u.userId)}
                          aria-label={`Delete ${u.name}`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      ))}
                  </div>
                </div>
              );
            })}
          </div>

          <form onSubmit={handleSaveUser} className="space-y-3 pt-1">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-slate-800">
                {editingUserId ? 'Edit User Account' : 'Add User Account'}
              </p>
              {editingUserId && (
                <button
                  type="button"
                  onClick={cancelEditUser}
                  className="text-xs font-medium text-slate-500 hover:text-slate-800"
                >
                  Cancel Edit
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                type="text"
                required
                value={userName}
                onChange={(e) => setUserName(e.target.value)}
                placeholder="Full name"
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
              <input
                type="email"
                required
                value={userEmail}
                onChange={(e) => setUserEmail(e.target.value)}
                placeholder="Email address"
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <select
                value={userRole}
                disabled={editingUserId === currentUserId}
                onChange={(e) => setUserRole(e.target.value as UserRole)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs disabled:bg-slate-100 disabled:text-slate-500"
              >
                <option value="CUSTOMER">CUSTOMER</option>
                <option value="STAFF">STAFF</option>
                <option value="ADMIN">ADMIN</option>
              </select>
              <input
                type="password"
                value={userPassword}
                onChange={(e) => setUserPassword(e.target.value)}
                placeholder={
                  editingUserId
                    ? 'New password (leave blank to keep)'
                    : 'Initial password (default: Print@123)'
                }
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
            <button
              type="submit"
              disabled={savingUser}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-50"
            >
              {editingUserId ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
              {editingUserId ? 'Update User' : 'Save User'}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
