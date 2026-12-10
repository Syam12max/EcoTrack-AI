import React, { useCallback, useEffect, useState } from 'react';
import api from '../services/api';
import PageHeader from '../components/PageHeader';

export default function UsersPage() {
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [confirmDeleteUser, setConfirmDeleteUser] = useState(null);
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'ranger', phone: '', department: '' });
  const [error, setError] = useState('');
  const [toast, setToast] = useState(null);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (roleFilter !== 'all') params.set('role', roleFilter);
      const res = await api.get(`/users?${params.toString()}`);
      setUsers(res.data.data || []);
    } finally {
      setLoading(false);
    }
  }, [search, roleFilter]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const showNotice = (type, text) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4000);
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api.post('/users', form);
      setShowModal(false);
      setForm({ name: '', email: '', password: '', role: 'ranger', phone: '', department: '' });
      showNotice('success', 'User account created.');
      loadUsers();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create user');
    }
  };

  const updateUser = async (id, patch) => {
    await api.put(`/users/${id}`, patch);
    showNotice('success', 'User updated.');
    loadUsers();
  };

  const confirmDelete = async () => {
    if (!confirmDeleteUser) return;
    try {
      await api.delete(`/users/${confirmDeleteUser._id}`);
      setConfirmDeleteUser(null);
      showNotice('success', 'User account deleted.');
      loadUsers();
    } catch (err) {
      setConfirmDeleteUser(null);
      showNotice('danger', err.response?.data?.message || 'Delete failed');
    }
  };

  return (
    <div>
      <PageHeader
        icon="bi-people"
        title="User Management"
        subtitle="Manage system accounts, role-based access, and account activation status."
        actions={
          <button type="button" className="btn eco-btn-primary btn-sm" onClick={() => setShowModal(true)}>
            <i className="bi bi-person-plus me-1" /> Add User
          </button>
        }
      />

      {toast && (
        <div className={`alert alert-${toast.type} py-2 small d-flex justify-content-between align-items-center`}>
          <span>{toast.text}</span>
          <button type="button" className="btn-close btn-sm" onClick={() => setToast(null)} />
        </div>
      )}

      <div className="eco-card p-3 mb-3">
        <div className="row g-2">
          <div className="col-12 col-md-6">
            <input
              type="text"
              className="form-control form-control-sm"
              placeholder="Search users by name, email, or department..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="col-12 col-md-3">
            <select className="form-select form-select-sm" value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
              <option value="all">All Roles</option>
              <option value="admin">Admin</option>
              <option value="officer">Officer</option>
              <option value="ranger">Ranger</option>
              <option value="citizen">Citizen</option>
            </select>
          </div>
        </div>
      </div>

      <div className="eco-card overflow-hidden">
        <div className="table-responsive">
          <table className="table eco-table table-hover">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Department</th>
                <th>Role</th>
                <th>Status</th>
                <th className="text-end">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                [0, 1, 2].map((r) => (
                  <tr key={r}>
                    <td colSpan="6"><div className="eco-skeleton" /></td>
                  </tr>
                ))
              ) : users.length === 0 ? (
                <tr><td colSpan="6" className="text-center py-4 text-muted">No users found.</td></tr>
              ) : (
                users.map((u) => (
                  <tr key={u._id}>
                    <td className="fw-semibold">{u.name}</td>
                    <td>{u.email}</td>
                    <td>{u.department || '—'}</td>
                    <td>
                      <select
                        className="form-select form-select-sm"
                        style={{ width: 125 }}
                        value={u.role}
                        onChange={(e) => updateUser(u._id, { role: e.target.value })}
                      >
                        <option value="admin">admin</option>
                        <option value="officer">officer</option>
                        <option value="ranger">ranger</option>
                        <option value="citizen">citizen</option>
                      </select>
                    </td>
                    <td>
                      <button
                        type="button"
                        className={`btn btn-sm ${u.isActive ? 'btn-success' : 'btn-secondary'}`}
                        onClick={() => updateUser(u._id, { isActive: !u.isActive })}
                      >
                        {u.isActive ? 'Active' : 'Inactive'}
                      </button>
                    </td>
                    <td className="text-end">
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-danger"
                        onClick={() => setConfirmDeleteUser(u)}
                      >
                        <i className="bi bi-trash" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <div className="modal d-block" style={{ backgroundColor: 'rgba(15, 23, 42, 0.55)' }}>
          <div className="modal-dialog">
            <div className="modal-content">
              <form onSubmit={handleCreate}>
                <div className="modal-header">
                  <h5 className="modal-title fw-bold">Create User Account</h5>
                  <button type="button" className="btn-close" onClick={() => setShowModal(false)} />
                </div>
                <div className="modal-body">
                  {error && <div className="alert alert-danger py-2">{error}</div>}
                  <div className="mb-2">
                    <label className="form-label small fw-semibold">Full Name *</label>
                    <input className="form-control" value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} required />
                  </div>
                  <div className="mb-2">
                    <label className="form-label small fw-semibold">Email *</label>
                    <input type="email" className="form-control" value={form.email} onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))} required />
                  </div>
                  <div className="mb-2">
                    <label className="form-label small fw-semibold">Password *</label>
                    <input type="password" className="form-control" value={form.password} onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))} required />
                  </div>
                  <div className="row g-2">
                    <div className="col-6">
                      <label className="form-label small fw-semibold">Role</label>
                      <select className="form-select" value={form.role} onChange={(e) => setForm((p) => ({ ...p, role: e.target.value }))}>
                        <option value="admin">Admin</option>
                        <option value="officer">Officer</option>
                        <option value="ranger">Ranger</option>
                        <option value="citizen">Citizen</option>
                      </select>
                    </div>
                    <div className="col-6">
                      <label className="form-label small fw-semibold">Department</label>
                      <input className="form-control" value={form.department} onChange={(e) => setForm((p) => ({ ...p, department: e.target.value }))} />
                    </div>
                  </div>
                </div>
                <div className="modal-footer">
                  <button type="button" className="btn btn-outline-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                  <button type="submit" className="btn eco-btn-primary">Create User</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {confirmDeleteUser && (
        <div className="modal d-block" style={{ backgroundColor: 'rgba(15, 23, 42, 0.55)' }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title fw-bold text-danger">Delete User Account</h5>
                <button type="button" className="btn-close" onClick={() => setConfirmDeleteUser(null)} />
              </div>
              <div className="modal-body small">
                Permanently delete user <strong>{confirmDeleteUser.email}</strong>?
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setConfirmDeleteUser(null)}>Cancel</button>
                <button type="button" className="btn btn-danger btn-sm" onClick={confirmDelete}>Delete</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
