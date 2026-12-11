function UserCard({ user, onEdit, onDelete }) {
  const name = user.name || 'Name not set';
  const email = user.email || 'Email not set';
  const role = user.role || 'member';
  return <article className="task-card user-card">
    <div className="task-card-top"><span className="task-dot" /></div>
    <h3>{name}</h3>
    <p className="task-description">{email}</p>
    <div className="task-tags"><span className={`status-tag ${role === 'admin' ? 'doing' : 'to-do'}`}>{role}</span></div>
    <div className="task-card-bottom"><span>Workspace user</span><div><button onClick={() => onEdit(user)}>Edit</button><button className="delete-link" onClick={() => onDelete(user._id)}>Delete</button></div></div>
  </article>;
}
export default UserCard;
