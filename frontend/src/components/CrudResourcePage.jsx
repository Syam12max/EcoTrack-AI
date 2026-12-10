import React, { useCallback, useEffect, useMemo, useState } from 'react';
import api from '../services/api';
import PageHeader from './PageHeader';
import StatusBadge from './StatusBadge';

/**
 * Reusable Enterprise CRUD management page with search, filters, sorting,
 * pagination, validation, loading skeletons, toast feedback, and confirmation modal.
 */
export default function CrudResourcePage({
  title,
  subtitle,
  icon = 'bi-grid',
  endpoint,
  columns,
  fields,
  filters = [],
  defaultForm,
  canWrite = true,
  canDelete = true,
  searchPlaceholder = 'Search records...',
  extraHeaderContent = null,
  renderAfterToolbar = null,
  topSlot = null,
  extraRowActions = null
}) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState(null);
  const [search, setSearch] = useState('');
  const [filterValues, setFilterValues] = useState(() =>
    Object.fromEntries(filters.map((f) => [f.key, 'all']))
  );
  const [lookups, setLookups] = useState({});

  const [sortField, setSortField] = useState('');
  const [sortDir, setSortDir] = useState('asc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [showModal, setShowModal] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [form, setForm] = useState(defaultForm);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [confirmDeleteItem, setConfirmDeleteItem] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchItems = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      Object.entries(filterValues).forEach(([k, v]) => {
        if (v && v !== 'all') params.set(k, v);
      });
      const res = await api.get(`${endpoint}?${params.toString()}`);
      setItems(res.data.data || []);
      setPage(1);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load records');
    } finally {
      setLoading(false);
    }
  }, [endpoint, search, filterValues]);

  useEffect(() => {
    fetchItems();
  }, [fetchItems]);

  useEffect(() => {
    const lookupEndpoints = Array.from(
      new Set(fields.filter((f) => f.lookupEndpoint).map((f) => f.lookupEndpoint))
    );
    lookupEndpoints.forEach((ep) => {
      api
        .get(ep)
        .then((res) => setLookups((prev) => ({ ...prev, [ep]: res.data.data || [] })))
        .catch(() => {});
    });
  }, [fields]);

  const sortedItems = useMemo(() => {
    if (!sortField) return items;
    return [...items].sort((a, b) => {
      const va = a[sortField];
      const vb = b[sortField];
      const sa = va && typeof va === 'object' ? (va.name || va.fullName || '') : (va ?? '');
      const sb = vb && typeof vb === 'object' ? (vb.name || vb.fullName || '') : (vb ?? '');
      if (typeof sa === 'number' && typeof sb === 'number') {
        return sortDir === 'asc' ? sa - sb : sb - sa;
      }
      return sortDir === 'asc'
        ? String(sa).localeCompare(String(sb))
        : String(sb).localeCompare(String(sa));
    });
  }, [items, sortField, sortDir]);

  const totalPages = Math.max(1, Math.ceil(sortedItems.length / pageSize));
  const pagedItems = useMemo(() => {
    const start = (page - 1) * pageSize;
    return sortedItems.slice(start, start + pageSize);
  }, [sortedItems, page, pageSize]);

  const toggleSort = (key) => {
    if (sortField === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(key);
      setSortDir('asc');
    }
  };

  const showNotice = (type, text) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4000);
  };

  const openCreate = () => {
    setEditingItem(null);
    setForm({ ...defaultForm });
    setFormError('');
    setShowModal(true);
  };

  const openEdit = (item) => {
    const populated = { ...defaultForm };
    fields.forEach((f) => {
      const raw = item[f.name];
      if (f.type === 'date' && raw) {
        populated[f.name] = String(raw).slice(0, 10);
      } else if (raw && typeof raw === 'object' && raw._id) {
        populated[f.name] = raw._id;
      } else if (f.type === 'tags' && Array.isArray(raw)) {
        populated[f.name] = raw.join(', ');
      } else if (raw !== undefined && raw !== null) {
        populated[f.name] = raw;
      }
    });
    setEditingItem(item);
    setForm(populated);
    setFormError('');
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    for (const f of fields) {
      if (f.required && (form[f.name] === '' || form[f.name] === undefined || form[f.name] === null)) {
        setFormError(`${f.label} is required`);
        return;
      }
    }

    const payload = { ...form };
    fields.forEach((f) => {
      if (f.type === 'number' && payload[f.name] !== '') {
        payload[f.name] = Number(payload[f.name]);
      }
      if (f.type === 'tags' && typeof payload[f.name] === 'string') {
        payload[f.name] = payload[f.name]
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean);
      }
      if (f.lookupEndpoint && payload[f.name] === '') {
        delete payload[f.name];
      }
    });

    setSaving(true);
    try {
      if (editingItem) {
        await api.put(`${endpoint}/${editingItem._id}`, payload);
        showNotice('success', 'Record updated successfully.');
      } else {
        await api.post(endpoint, payload);
        showNotice('success', 'Record created successfully.');
      }
      setShowModal(false);
      fetchItems();
    } catch (err) {
      setFormError(err.response?.data?.message || 'Failed to save record');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!confirmDeleteItem) return;
    setDeleting(true);
    try {
      await api.delete(`${endpoint}/${confirmDeleteItem._id}`);
      setConfirmDeleteItem(null);
      showNotice('success', 'Record deleted successfully.');
      fetchItems();
    } catch (err) {
      showNotice('danger', err.response?.data?.message || 'Delete failed');
    } finally {
      setDeleting(false);
    }
  };

  const hasActionsColumn = canWrite || canDelete || Boolean(extraRowActions);

  return (
    <div>
      <PageHeader
        icon={icon}
        title={title}
        subtitle={subtitle}
        actions={
          <>
            {extraHeaderContent}
            {canWrite && (
              <button type="button" className="btn eco-btn-primary btn-sm" onClick={openCreate}>
                <i className="bi bi-plus-lg me-1" />
                Add New
              </button>
            )}
          </>
        }
      />

      {toast && (
        <div className={`alert alert-${toast.type} py-2 small d-flex justify-content-between align-items-center`}>
          <span>{toast.text}</span>
          <button type="button" className="btn-close btn-sm" onClick={() => setToast(null)} />
        </div>
      )}

      {topSlot}

      {/* Search & Filters */}
      <div className="eco-card p-3 mb-3">
        <div className="row g-2 align-items-center">
          <div className="col-12 col-md-5">
            <div className="input-group input-group-sm">
              <span className="input-group-text">
                <i className="bi bi-search" />
              </span>
              <input
                type="text"
                className="form-control"
                placeholder={searchPlaceholder}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
          {filters.map((f) => (
            <div className="col-6 col-md-2" key={f.key}>
              <select
                className="form-select form-select-sm"
                value={filterValues[f.key] || 'all'}
                onChange={(e) => setFilterValues((prev) => ({ ...prev, [f.key]: e.target.value }))}
              >
                <option value="all">All {f.label}</option>
                {f.options.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          ))}
          <div className="col-auto ms-auto d-flex align-items-center gap-2">
            <select
              className="form-select form-select-sm"
              style={{ width: 92 }}
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              aria-label="Rows per page"
            >
              <option value={10}>10 / pg</option>
              <option value={25}>25 / pg</option>
              <option value={50}>50 / pg</option>
            </select>
            <span className="badge text-bg-light border text-dark">{items.length} total</span>
          </div>
        </div>
      </div>

      {renderAfterToolbar && renderAfterToolbar(items)}

      {error && <div className="alert alert-danger">{error}</div>}

      <div className="eco-card overflow-hidden">
        <div className="table-responsive">
          <table className="table eco-table table-hover">
            <thead>
              <tr>
                {columns.map((col) => (
                  <th
                    key={col.key}
                    style={{ cursor: 'pointer', userSelect: 'none' }}
                    onClick={() => toggleSort(col.key)}
                  >
                    {col.label}{' '}
                    {sortField === col.key && (
                      <i className={`bi bi-caret-${sortDir === 'asc' ? 'up' : 'down'}-fill small`} />
                    )}
                  </th>
                ))}
                {hasActionsColumn && <th className="text-end">Actions</th>}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                [0, 1, 2, 3].map((row) => (
                  <tr key={row}>
                    {columns.map((col) => (
                      <td key={col.key}>
                        <div className="eco-skeleton" style={{ width: '80%' }} />
                      </td>
                    ))}
                    {hasActionsColumn && (
                      <td>
                        <div className="eco-skeleton ms-auto" style={{ width: 64 }} />
                      </td>
                    )}
                  </tr>
                ))
              ) : pagedItems.length === 0 ? (
                <tr>
                  <td colSpan={columns.length + (hasActionsColumn ? 1 : 0)} className="text-center py-5 text-muted">
                    <i className="bi bi-inbox fs-2 d-block mb-2 opacity-50" />
                    No records match your current search or filter.
                  </td>
                </tr>
              ) : (
                pagedItems.map((item) => (
                  <tr key={item._id}>
                    {columns.map((col) => (
                      <td key={col.key}>
                        {col.render ? (
                          col.render(item)
                        ) : col.badge ? (
                          <StatusBadge value={item[col.key]} />
                        ) : (
                          item[col.key] ?? '—'
                        )}
                      </td>
                    ))}
                    {hasActionsColumn && (
                      <td className="text-end text-nowrap">
                        {extraRowActions && extraRowActions(item)}
                        {canWrite && (
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-primary me-1"
                            onClick={() => openEdit(item)}
                            title="Edit"
                          >
                            <i className="bi bi-pencil" />
                          </button>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-danger"
                            onClick={() => setConfirmDeleteItem(item)}
                            title="Delete"
                          >
                            <i className="bi bi-trash" />
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        {!loading && sortedItems.length > 0 && (
          <div className="px-3 py-2 border-top d-flex justify-content-between align-items-center small">
            <span className="text-muted">
              Page {page} of {totalPages}
            </span>
            <div className="btn-group btn-group-sm">
              <button
                type="button"
                className="btn btn-outline-secondary"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
              >
                Previous
              </button>
              <button
                type="button"
                className="btn btn-outline-secondary"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Create / Edit Modal */}
      {showModal && (
        <div className="modal d-block" style={{ backgroundColor: 'rgba(15, 23, 42, 0.55)' }} tabIndex="-1">
          <div className="modal-dialog modal-lg modal-dialog-scrollable">
            <div className="modal-content">
              <form onSubmit={handleSubmit}>
                <div className="modal-header">
                  <h5 className="modal-title fw-bold">
                    {editingItem ? `Edit ${title}` : `Add ${title}`}
                  </h5>
                  <button type="button" className="btn-close" onClick={() => setShowModal(false)} />
                </div>
                <div className="modal-body">
                  {formError && <div className="alert alert-danger py-2">{formError}</div>}
                  <div className="row g-3">
                    {fields.map((f) => {
                      const colClass = f.fullWidth ? 'col-12' : 'col-12 col-md-6';
                      const lookupList = f.lookupEndpoint ? lookups[f.lookupEndpoint] || [] : [];
                      return (
                        <div className={colClass} key={f.name}>
                          <label className="form-label fw-semibold small">
                            {f.label} {f.required && <span className="text-danger">*</span>}
                          </label>
                          {f.type === 'select' ? (
                            <select
                              className="form-select"
                              value={form[f.name] ?? ''}
                              onChange={(e) => setForm((p) => ({ ...p, [f.name]: e.target.value }))}
                              required={f.required}
                            >
                              {!f.required && <option value="">Select {f.label}...</option>}
                              {f.lookupEndpoint
                                ? lookupList.map((opt) => (
                                    <option key={opt._id} value={opt._id}>
                                      {opt[f.lookupLabel || 'name']}
                                    </option>
                                  ))
                                : f.options.map((opt) => (
                                    <option key={opt} value={opt}>
                                      {opt}
                                    </option>
                                  ))}
                            </select>
                          ) : f.type === 'textarea' ? (
                            <textarea
                              className="form-control"
                              rows={3}
                              value={form[f.name] ?? ''}
                              onChange={(e) => setForm((p) => ({ ...p, [f.name]: e.target.value }))}
                              placeholder={f.placeholder || ''}
                              required={f.required}
                            />
                          ) : (
                            <input
                              type={f.type || 'text'}
                              className="form-control"
                              value={form[f.name] ?? ''}
                              min={f.min}
                              max={f.max}
                              step={f.step}
                              onChange={(e) => setForm((p) => ({ ...p, [f.name]: e.target.value }))}
                              placeholder={f.placeholder || ''}
                              required={f.required}
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
                <div className="modal-footer">
                  <button type="button" className="btn btn-outline-secondary" onClick={() => setShowModal(false)}>
                    Cancel
                  </button>
                  <button type="submit" className="btn eco-btn-primary" disabled={saving}>
                    {saving ? 'Saving...' : editingItem ? 'Update Record' : 'Create Record'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Dialog */}
      {confirmDeleteItem && (
        <div className="modal d-block" style={{ backgroundColor: 'rgba(15, 23, 42, 0.55)' }} tabIndex="-1">
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title fw-bold text-danger">
                  <i className="bi bi-exclamation-octagon me-2" />
                  Confirm Deletion
                </h5>
                <button type="button" className="btn-close" onClick={() => setConfirmDeleteItem(null)} />
              </div>
              <div className="modal-body small">
                Are you sure you want to permanently delete this record? This action cannot be undone.
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setConfirmDeleteItem(null)}>
                  Cancel
                </button>
                <button type="button" className="btn btn-danger btn-sm" onClick={confirmDelete} disabled={deleting}>
                  {deleting ? 'Deleting...' : 'Delete Permanently'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
