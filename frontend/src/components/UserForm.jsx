import { useEffect, useState } from 'react';

function UserForm({ user, onSave, onCancel, saving }) {
  const [form, setForm] = useState({ name: '', email: '', role: 'member', password: '' });
  const [error, setError] = useState('');
  useEffect(() => {
    setForm({ name: user?.name || '', email: user?.email || '', role: user?.role || 'member', password: '' });
    setError('');
  }, [user]);
  const change = (event) => setForm({ ...form, [event.target.name]: event.target.value });
  const submit = (event) => {
    event.preventDefault();
    if (form.name.trim().length < 2) return setError('Name must contain at least 2 characters.');
    if (!user && form.password.length < 8) return setError('Password must contain at least 8 characters.');
    if (user && form.password && form.password.length < 8) return setError('Password must contain at least 8 characters.');
    onSave({ name: form.name.trim(), email: form.email.trim(), role: form.role, ...(form.password ? { password: form.password } : {}) });
  };
  return <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onCancel()}><form className="task-form" onSubmit={submit}>
    <div className="form-heading"><div><span className="eyebrow">USER MANAGEMENT</span><h2>{user ? 'Edit User' : 'New User'}</h2></div><button type="button" className="icon-close" onClick={onCancel}>×</button></div>
    <label>Full name<input name="name" value={form.name} onChange={change} placeholder="Enter full name" autoFocus required /></label>
    <label>Email address<input type="email" name="email" value={form.email} onChange={change} placeholder="name@example.com" required /></label>
    <div className="form-row"><label>Role<select name="role" value={form.role} onChange={change}><option value="member">Member</option><option value="admin">Admin</option></select></label><label>{user ? 'New password (optional)' : 'Password'}<input type="password" name="password" value={form.password} onChange={change} placeholder="At least 8 characters" minLength="8" required={!user} autoComplete="new-password" /></label></div>
    {error && <p className="field-error">{error}</p>}
    <div className="form-actions"><button type="button" className="cancel-btn" onClick={onCancel}>Cancel</button><button className="primary-btn" disabled={saving}>{saving ? 'Saving...' : 'Save user'}</button></div>
  </form></div>;
}
export default UserForm;
