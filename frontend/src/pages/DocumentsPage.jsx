import React, { useCallback, useEffect, useState } from 'react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import StatusBadge from '../components/StatusBadge';
import PageHeader from '../components/PageHeader';

const CATEGORIES = ['SOP', 'Permit', 'Survey Report', 'Policy', 'Training Manual', 'Legal'];
const STATUSES = ['Draft', 'Active', 'Archived'];

const EMPTY_FORM = {
  title: '',
  category: 'Survey Report',
  forest: '',
  version: '1.0',
  fileUrl: '',
  summary: '',
  tags: '',
  status: 'Active'
};

export default function DocumentsPage() {
  const { hasRole } = useAuth();
  const canWrite = hasRole('admin', 'officer', 'ranger');
  const canDelete = hasRole('admin', 'officer');

  const [docs, setDocs] = useState([]);
  const [forests, setForests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState('newest');
  const [toast, setToast] = useState(null);

  const [showModal, setShowModal] = useState(false);
  const [editingDoc, setEditingDoc] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [selectedFile, setSelectedFile] = useState(null);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [previewState, setPreviewState] = useState(null);
  const [confirmDeleteDoc, setConfirmDeleteDoc] = useState(null);

  const loadDocs = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (catFilter !== 'all') params.set('category', catFilter);
      if (statusFilter !== 'all') params.set('status', statusFilter);
      params.set('sort', sortBy);
      const res = await api.get(`/documents?${params.toString()}`);
      setDocs(res.data.data || []);
    } finally {
      setLoading(false);
    }
  }, [search, catFilter, statusFilter, sortBy]);

  useEffect(() => {
    loadDocs();
  }, [loadDocs]);

  useEffect(() => {
    api.get('/forests').then((res) => setForests(res.data.data || [])).catch(() => {});
  }, []);

  const showNotice = (type, text) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4000);
  };

  const openCreate = () => {
    setEditingDoc(null);
    setForm(EMPTY_FORM);
    setSelectedFile(null);
    setFormError('');
    setShowModal(true);
  };

  const openEdit = (doc) => {
    setEditingDoc(doc);
    setForm({
      title: doc.title || '',
      category: doc.category || 'Survey Report',
      forest: doc.forest?._id || '',
      version: doc.version || '1.0',
      fileUrl: doc.fileUrl || '',
      summary: doc.summary || '',
      tags: Array.isArray(doc.tags) ? doc.tags.join(', ') : '',
      status: doc.status || 'Active'
    });
    setSelectedFile(null);
    setFormError('');
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!form.title.trim()) {
      setFormError('Document title is required');
      return;
    }

    const fd = new FormData();
    fd.append('title', form.title.trim());
    fd.append('category', form.category);
    fd.append('forest', form.forest || '');
    fd.append('version', form.version || '1.0');
    fd.append('fileUrl', form.fileUrl || '');
    fd.append('summary', form.summary || '');
    fd.append('tags', form.tags || '');
    fd.append('status', form.status);
    if (selectedFile) {
      fd.append('file', selectedFile);
    }

    setSaving(true);
    try {
      const config = { headers: { 'Content-Type': 'multipart/form-data' } };
      if (editingDoc) {
        await api.put(`/documents/${editingDoc._id}`, fd, config);
        showNotice('success', 'Document updated successfully.');
      } else {
        await api.post('/documents', fd, config);
        showNotice('success', 'Document saved successfully.');
      }
      setShowModal(false);
      loadDocs();
    } catch (err) {
      setFormError(err.response?.data?.message || 'Failed to save document');
    } finally {
      setSaving(false);
    }
  };

  const handleSecureDownload = async (doc) => {
    try {
      const res = await api.get(`/documents/${doc._id}/download`, { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = doc.originalFileName || `${doc.title}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      showNotice('danger', err.response?.data?.message || 'Download failed');
    }
  };

  const handlePreview = async (doc) => {
    try {
      const res = await api.get(`/documents/${doc._id}/download?inline=true`, { responseType: 'blob' });
      const blob = new Blob([res.data], { type: doc.mimeType || 'application/pdf' });
      const url = URL.createObjectURL(blob);
      setPreviewState({
        title: doc.title,
        fileName: doc.originalFileName,
        mimeType: doc.mimeType,
        url
      });
    } catch (err) {
      showNotice('danger', err.response?.data?.message || 'Preview failed');
    }
  };

  const closePreview = () => {
    if (previewState?.url) URL.revokeObjectURL(previewState.url);
    setPreviewState(null);
  };

  const confirmDelete = async () => {
    if (!confirmDeleteDoc) return;
    await api.delete(`/documents/${confirmDeleteDoc._id}`);
    setConfirmDeleteDoc(null);
    showNotice('success', 'Document and stored file deleted.');
    loadDocs();
  };

  return (
    <div>
      <PageHeader
        icon="bi-folder2-open"
        title="Document Management"
        subtitle="Upload PDF & image files (max 10 MB), preview inline, download securely, and manage metadata in MongoDB."
        actions={
          canWrite && (
            <button type="button" className="btn eco-btn-primary btn-sm" onClick={openCreate}>
              <i className="bi bi-cloud-upload me-1" /> Upload / Add Document
            </button>
          )
        }
      />

      {toast && (
        <div className={`alert alert-${toast.type} py-2 small d-flex justify-content-between align-items-center`}>
          <span>{toast.text}</span>
          <button type="button" className="btn-close btn-sm" onClick={() => setToast(null)} />
        </div>
      )}

      {/* Search, Filters & Sort */}
      <div className="eco-card p-3 mb-3">
        <div className="row g-2">
          <div className="col-12 col-md-4">
            <input
              type="text"
              className="form-control"
              placeholder="Search by title, filename, or version..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="col-6 col-md-3">
            <select className="form-select" value={catFilter} onChange={(e) => setCatFilter(e.target.value)}>
              <option value="all">All Categories</option>
              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div className="col-6 col-md-2">
            <select className="form-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="all">All Statuses</option>
              {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div className="col-12 col-md-3">
            <select className="form-select" value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
              <option value="newest">Sort: Newest Upload</option>
              <option value="oldest">Sort: Oldest Upload</option>
              <option value="title">Sort: Title (A-Z)</option>
              <option value="size">Sort: File Size</option>
            </select>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="eco-card overflow-hidden">
        <div className="table-responsive">
          <table className="table eco-table table-hover">
            <thead>
              <tr>
                <th>Title &amp; File</th>
                <th>Category</th>
                <th>Type / Size</th>
                <th>Uploaded</th>
                <th>Preview / Download</th>
                <th>Status</th>
                <th className="text-end">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                [0, 1, 2].map((r) => (
                  <tr key={r}>
                    <td colSpan="7"><div className="eco-skeleton" /></td>
                  </tr>
                ))
              ) : docs.length === 0 ? (
                <tr>
                  <td colSpan="7" className="text-center py-5 text-muted">
                    <i className="bi bi-folder-x fs-2 d-block mb-2 opacity-50" />
                    No documents found.
                  </td>
                </tr>
              ) : (
                docs.map((doc) => (
                  <tr key={doc._id}>
                    <td>
                      <div className="fw-semibold">{doc.title}</div>
                      <small className="text-muted">
                        v{doc.version} · {doc.forest?.name || 'All Reserves'}
                        {doc.originalFileName ? ` · ${doc.originalFileName}` : ''}
                      </small>
                    </td>
                    <td>{doc.category}</td>
                    <td className="small">
                      {doc.mimeType ? (
                        <>
                          <span className="badge text-bg-light border text-dark me-1">
                            {doc.mimeType === 'application/pdf' ? 'PDF' : doc.mimeType.replace('image/', '').toUpperCase()}
                          </span>
                          <span className="text-muted">{Math.max(1, Math.round((doc.fileSize || 0) / 1024))} KB</span>
                        </>
                      ) : (
                        <span className="text-muted">URL / Metadata</span>
                      )}
                    </td>
                    <td className="small text-muted text-nowrap">
                      {doc.createdAt ? new Date(doc.createdAt).toLocaleDateString() : '—'}
                    </td>
                    <td>
                      <div className="d-flex flex-wrap gap-1">
                        {doc.storedFileName && (
                          <>
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-primary"
                              onClick={() => handlePreview(doc)}
                              title="Preview File"
                            >
                              <i className="bi bi-eye me-1" /> Preview
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-success"
                              onClick={() => handleSecureDownload(doc)}
                              title="Secure Download"
                            >
                              <i className="bi bi-download" />
                            </button>
                          </>
                        )}
                        {doc.fileUrl && (
                          <a href={doc.fileUrl} target="_blank" rel="noreferrer" className="btn btn-sm btn-outline-secondary">
                            External
                          </a>
                        )}
                        {!doc.storedFileName && !doc.fileUrl && '—'}
                      </div>
                    </td>
                    <td><StatusBadge value={doc.status} /></td>
                    <td className="text-end text-nowrap">
                      {canWrite && (
                        <button type="button" className="btn btn-sm btn-outline-primary me-1" onClick={() => openEdit(doc)}>
                          <i className="bi bi-pencil" />
                        </button>
                      )}
                      {canDelete && (
                        <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => setConfirmDeleteDoc(doc)}>
                          <i className="bi bi-trash" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Upload / Edit Modal */}
      {showModal && (
        <div className="modal d-block" style={{ backgroundColor: 'rgba(0,0,0,0.55)' }}>
          <div className="modal-dialog modal-lg">
            <div className="modal-content">
              <form onSubmit={handleSubmit}>
                <div className="modal-header">
                  <h5 className="modal-title fw-bold">{editingDoc ? 'Edit Document' : 'Upload / Add Document'}</h5>
                  <button type="button" className="btn-close" onClick={() => setShowModal(false)} />
                </div>
                <div className="modal-body">
                  {formError && <div className="alert alert-danger py-2">{formError}</div>}
                  <div className="row g-3">
                    <div className="col-12">
                      <label className="form-label small fw-semibold">Document Title *</label>
                      <input
                        className="form-control"
                        value={form.title}
                        onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                        required
                      />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label small fw-semibold">Category</label>
                      <select
                        className="form-select"
                        value={form.category}
                        onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                      >
                        {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                      </select>
                    </div>
                    <div className="col-md-6">
                      <label className="form-label small fw-semibold">Forest Reserve</label>
                      <select
                        className="form-select"
                        value={form.forest}
                        onChange={(e) => setForm((p) => ({ ...p, forest: e.target.value }))}
                      >
                        <option value="">All / General</option>
                        {forests.map((f) => <option key={f._id} value={f._id}>{f.name}</option>)}
                      </select>
                    </div>
                    <div className="col-md-4">
                      <label className="form-label small fw-semibold">Version</label>
                      <input
                        className="form-control"
                        value={form.version}
                        onChange={(e) => setForm((p) => ({ ...p, version: e.target.value }))}
                      />
                    </div>
                    <div className="col-md-4">
                      <label className="form-label small fw-semibold">Status</label>
                      <select
                        className="form-select"
                        value={form.status}
                        onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
                      >
                        {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                      </select>
                    </div>
                    <div className="col-md-4">
                      <label className="form-label small fw-semibold">Tags (comma-separated)</label>
                      <input
                        className="form-control"
                        value={form.tags}
                        onChange={(e) => setForm((p) => ({ ...p, tags: e.target.value }))}
                      />
                    </div>
                    <div className="col-12">
                      <label className="form-label small fw-semibold">Upload PDF or Image File (Max 10 MB)</label>
                      <input
                        type="file"
                        className="form-control"
                        accept=".pdf,image/png,image/jpeg,image/webp,image/gif"
                        onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                      />
                      {editingDoc?.originalFileName && !selectedFile && (
                        <small className="text-muted">Current file: {editingDoc.originalFileName}</small>
                      )}
                    </div>
                    <div className="col-12">
                      <label className="form-label small fw-semibold">External URL (Optional)</label>
                      <input
                        className="form-control"
                        placeholder="https://..."
                        value={form.fileUrl}
                        onChange={(e) => setForm((p) => ({ ...p, fileUrl: e.target.value }))}
                      />
                    </div>
                    <div className="col-12">
                      <label className="form-label small fw-semibold">Summary</label>
                      <textarea
                        rows={2}
                        className="form-control"
                        value={form.summary}
                        onChange={(e) => setForm((p) => ({ ...p, summary: e.target.value }))}
                      />
                    </div>
                  </div>
                </div>
                <div className="modal-footer">
                  <button type="button" className="btn btn-outline-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                  <button type="submit" className="btn eco-btn-primary" disabled={saving}>
                    {saving ? 'Uploading...' : 'Save Document'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* PDF / Image Preview Modal */}
      {previewState && (
        <div className="modal d-block" style={{ backgroundColor: 'rgba(0,0,0,0.65)' }}>
          <div className="modal-dialog modal-xl modal-dialog-centered">
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title fw-bold">
                  Preview: {previewState.title} <small className="text-muted">({previewState.fileName})</small>
                </h5>
                <button type="button" className="btn-close" onClick={closePreview} />
              </div>
              <div className="modal-body p-2" style={{ minHeight: '70vh' }}>
                {previewState.mimeType?.startsWith('image/') ? (
                  <div className="text-center">
                    <img src={previewState.url} alt={previewState.title} className="img-fluid rounded" style={{ maxHeight: '70vh' }} />
                  </div>
                ) : (
                  <iframe
                    src={previewState.url}
                    title={previewState.title}
                    style={{ width: '100%', height: '72vh', border: 'none' }}
                  />
                )}
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={closePreview}>Close</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Delete Dialog */}
      {confirmDeleteDoc && (
        <div className="modal d-block" style={{ backgroundColor: 'rgba(0,0,0,0.55)' }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title fw-bold text-danger">Delete Document</h5>
                <button type="button" className="btn-close" onClick={() => setConfirmDeleteDoc(null)} />
              </div>
              <div className="modal-body small">
                Delete <strong>{confirmDeleteDoc.title}</strong> and remove its stored file from the server?
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setConfirmDeleteDoc(null)}>Cancel</button>
                <button type="button" className="btn btn-danger btn-sm" onClick={confirmDelete}>Delete</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
