import { useEffect, useMemo, useState } from 'react';
import UserCard from '../components/UserCard.jsx';
import UserForm from '../components/UserForm.jsx';
import { getUsers, createUser, updateUser, deleteUser } from '../services/userService.js';

function UsersPage() {
  const [users, setUsers] = useState([]);
  const [filter, setFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const loadUsers = async () => {
    try { const response = await getUsers(); setUsers(response.data); }
    catch { setNotice('Unable to load users. Check the backend and MongoDB connection.'); }
    finally { setLoading(false); }
  };
  useEffect(() => { loadUsers(); }, []);
  const counts = useMemo(() => ({ all: users.length, admin: users.filter(user => user.role === 'admin').length, member: users.filter(user => user.role === 'member').length }), [users]);
  const visibleUsers = users.filter(user => (filter === 'All' || user.role === filter.toLowerCase()) && `${user.name} ${user.email}`.toLowerCase().includes(search.toLowerCase()));
  const saveUser = async data => {
    setSaving(true); setNotice('');
    try {
      if (editingUser) await updateUser(editingUser._id, data); else await createUser(data);
      setShowForm(false); setEditingUser(null); await loadUsers(); setNotice(editingUser ? 'User updated successfully.' : 'User created successfully.');
    } catch (error) { setNotice(error.response?.data?.message || 'Unable to save user.'); }
    finally { setSaving(false); }
  };
  const removeUser = async id => {
    if (!window.confirm('Are you sure you want to delete this user?')) return;
    try { await deleteUser(id); await loadUsers(); setNotice('User deleted successfully.'); }
    catch (error) { setNotice(error.response?.data?.message || 'Unable to delete user.'); }
  };
  return <>{showForm && <UserForm user={editingUser} onSave={saveUser} onCancel={() => setShowForm(false)} saving={saving} />}<section className="page-content">
    <div className="page-heading"><div><h1>Users</h1><p>Manage workspace users and access roles.</p></div><button className="primary-btn" onClick={() => { setEditingUser(null); setShowForm(true); }}>+ New User</button></div>
    <div className="stats-grid"><div className="stat-card"><span>Total users</span><strong>{counts.all}</strong></div><div className="stat-card"><span>Admins</span><strong>{counts.admin}</strong></div><div className="stat-card"><span>Members</span><strong>{counts.member}</strong></div><div className="stat-card"><span>Roles</span><strong>2</strong></div></div>
    {notice && <div className="notice" role="status">{notice}<button onClick={() => setNotice('')}>×</button></div>}
    <div className="task-toolbar"><div className="filter-tabs">{['All', 'Admin', 'Member'].map(item => <button key={item} className={filter === item ? 'filter-tab selected' : 'filter-tab'} onClick={() => setFilter(item)}>{item}<span>{item === 'All' ? counts.all : item === 'Admin' ? counts.admin : counts.member}</span></button>)}</div><input className="search-input" value={search} onChange={event => setSearch(event.target.value)} placeholder="Search users..." /></div>
    {loading ? <div className="empty-state">Loading users...</div> : visibleUsers.length ? <div className="task-grid">{visibleUsers.map(user => <UserCard key={user._id} user={user} onEdit={item => { setEditingUser(item); setShowForm(true); }} onDelete={removeUser} />)}</div> : <div className="empty-state"><h3>{search || filter !== 'All' ? 'No matching users' : 'No users yet'}</h3><p>{search || filter !== 'All' ? 'Try changing your search or filter.' : 'Add your first workspace user to get started.'}</p></div>}
  </section></>;
}
export default UsersPage;
