import React, { useState } from 'react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import PageHeader from '../components/PageHeader';

export default function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const [profile, setProfile] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
    department: user?.department || '',
    assignedZone: user?.assignedZone || ''
  });
  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [profileMsg, setProfileMsg] = useState('');
  const [pwMsg, setPwMsg] = useState({ type: '', text: '' });

  const handleProfileSave = async (e) => {
    e.preventDefault();
    setProfileMsg('');
    const res = await api.put('/auth/profile', profile);
    refreshUser(res.data.user);
    setProfileMsg('Profile updated successfully.');
  };

  const handlePasswordSave = async (e) => {
    e.preventDefault();
    setPwMsg({ type: '', text: '' });
    if (passwords.newPassword !== passwords.confirmPassword) {
      setPwMsg({ type: 'danger', text: 'New passwords do not match.' });
      return;
    }
    try {
      await api.put('/auth/password', {
        currentPassword: passwords.currentPassword,
        newPassword: passwords.newPassword
      });
      setPwMsg({ type: 'success', text: 'Password updated successfully.' });
      setPasswords({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      setPwMsg({ type: 'danger', text: err.response?.data?.message || 'Could not update password' });
    }
  };

  return (
    <div className="container-fluid px-0" style={{ maxWidth: 960 }}>
      <PageHeader
        icon="bi-person-circle"
        title="User Profile"
        subtitle="Manage your personal account details and security credentials."
      />

      <div className="row g-3">
        <div className="col-12 col-md-6">
          <div className="eco-card p-4 h-100">
            <h6 className="fw-bold mb-3">Account Information</h6>
            {profileMsg && <div className="alert alert-success py-2 small">{profileMsg}</div>}
            <form onSubmit={handleProfileSave}>
              <div className="mb-2">
                <label className="form-label small fw-semibold">Full Name</label>
                <input
                  className="form-control"
                  value={profile.name}
                  onChange={(e) => setProfile((p) => ({ ...p, name: e.target.value }))}
                  required
                />
              </div>
              <div className="mb-2">
                <label className="form-label small fw-semibold">Email (read-only)</label>
                <input className="form-control" value={user?.email || ''} disabled />
              </div>
              <div className="mb-2">
                <label className="form-label small fw-semibold">Phone</label>
                <input
                  className="form-control"
                  value={profile.phone}
                  onChange={(e) => setProfile((p) => ({ ...p, phone: e.target.value }))}
                />
              </div>
              <div className="mb-2">
                <label className="form-label small fw-semibold">Department</label>
                <input
                  className="form-control"
                  value={profile.department}
                  onChange={(e) => setProfile((p) => ({ ...p, department: e.target.value }))}
                />
              </div>
              <div className="mb-3">
                <label className="form-label small fw-semibold">Assigned Zone</label>
                <input
                  className="form-control"
                  value={profile.assignedZone}
                  onChange={(e) => setProfile((p) => ({ ...p, assignedZone: e.target.value }))}
                />
              </div>
              <button type="submit" className="btn eco-btn-primary">Save Profile</button>
            </form>
          </div>
        </div>

        <div className="col-12 col-md-6">
          <div className="eco-card p-4 h-100">
            <h6 className="fw-bold mb-3">Change Password</h6>
            {pwMsg.text && <div className={`alert alert-${pwMsg.type} py-2 small`}>{pwMsg.text}</div>}
            <form onSubmit={handlePasswordSave}>
              <div className="mb-2">
                <label className="form-label small fw-semibold">Current Password</label>
                <input
                  type="password"
                  className="form-control"
                  value={passwords.currentPassword}
                  onChange={(e) => setPasswords((p) => ({ ...p, currentPassword: e.target.value }))}
                  required
                />
              </div>
              <div className="mb-2">
                <label className="form-label small fw-semibold">New Password</label>
                <input
                  type="password"
                  className="form-control"
                  value={passwords.newPassword}
                  onChange={(e) => setPasswords((p) => ({ ...p, newPassword: e.target.value }))}
                  required
                />
              </div>
              <div className="mb-3">
                <label className="form-label small fw-semibold">Confirm New Password</label>
                <input
                  type="password"
                  className="form-control"
                  value={passwords.confirmPassword}
                  onChange={(e) => setPasswords((p) => ({ ...p, confirmPassword: e.target.value }))}
                  required
                />
              </div>
              <button type="submit" className="btn btn-outline-primary">Update Password</button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
