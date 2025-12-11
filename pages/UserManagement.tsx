
import React, { useState, useEffect, useContext } from 'react';
import { createPortal } from 'react-dom';
import { db } from '../services/db';
import { User, UserRole, Permission } from '../types';
import { AuthContext } from '../services/AuthContext';
import { Toast } from '../components/Toast';

export const UserManagement: React.FC = () => {
  const { user: currentUser } = useContext(AuthContext);
  const [users, setUsers] = useState<User[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [toast, setToast] = useState<{ msg: string, type: 'success' | 'error' } | null>(null);

  // Form State
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [selectedRole, setSelectedRole] = useState<UserRole>('cashier');
  const [permissions, setPermissions] = useState<Permission[]>([]);

  useEffect(() => {
    setUsers(db.getUsers());
  }, [isModalOpen, toast]); // Refresh on toast (after delete)

  // Defaults based on role only if NOT editing
  useEffect(() => {
    if (editingUser) return; // Don't overwrite when editing
    
    if (selectedRole === 'owner') {
      setPermissions(['inventory_view', 'inventory_manage', 'pos_access', 'sales_view', 'analytics_view', 'users_manage']);
    } else if (selectedRole === 'manager') {
      setPermissions(['inventory_view', 'inventory_manage', 'pos_access', 'sales_view', 'analytics_view']);
    } else if (selectedRole === 'cashier') {
      setPermissions(['pos_access', 'inventory_view']);
    }
  }, [selectedRole, editingUser]);

  const handleOpenModal = (userToEdit?: User) => {
    if (userToEdit) {
      setEditingUser(userToEdit);
      setSelectedRole(userToEdit.role);
      setPermissions(userToEdit.permissions || []);
    } else {
      setEditingUser(null);
      setSelectedRole('cashier');
      setPermissions(['pos_access', 'inventory_view']); // Default for cashier
    }
    setIsModalOpen(true);
  };

  const handleSaveUser = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const email = formData.get('email') as string;
    const password = formData.get('password') as string;

    if (editingUser) {
        db.updateUser(editingUser.id, {
            email: email,
            role: selectedRole,
            permissions: permissions,
            // Only update password if provided
            ...(password ? { passwordHash: password } : {})
        });
        setToast({ msg: 'User updated successfully', type: 'success' });
    } else {
        db.createUser({
          email: email,
          // Only include passwordHash if a password was actually typed
          ...(password ? { passwordHash: password } : {}),
          role: selectedRole,
          permissions: permissions
        });
        setToast({ msg: 'User added successfully', type: 'success' });
    }
    setIsModalOpen(false);
  };

  const handleDeleteUser = (userToDelete: User) => {
      if (currentUser?.id === userToDelete.id) {
          setToast({ msg: "You cannot delete your own account.", type: 'error' });
          return;
      }
      if (confirm(`Are you sure you want to delete user ${userToDelete.email}?`)) {
          db.deleteUser(userToDelete.id);
          setToast({ msg: 'User deleted successfully', type: 'success' });
      }
  };

  const togglePermission = (perm: Permission) => {
    setPermissions(prev => 
      prev.includes(perm) 
        ? prev.filter(p => p !== perm)
        : [...prev, perm]
    );
  };

  const availablePermissions: { id: Permission, label: string, desc: string }[] = [
    { id: 'pos_access', label: 'POS Access', desc: 'Can process sales' },
    { id: 'inventory_view', label: 'View Inventory', desc: 'Can see stock levels' },
    { id: 'inventory_manage', label: 'Manage Inventory', desc: 'Can add/edit items' },
    { id: 'sales_view', label: 'View Sales', desc: 'Can see sales history' },
    { id: 'analytics_view', label: 'View Analytics', desc: 'Can see business reports' },
    { id: 'users_manage', label: 'Manage Users', desc: 'Can add/edit staff' },
  ];

  if (currentUser?.role !== 'owner') {
    return (
      <div className="p-8 text-center bg-red-50 rounded-xl text-red-800 border border-red-200 animate-pop">
        Access Denied. Only owners can manage users.
      </div>
    );
  }

  return (
    <div>
      {toast && <Toast message={toast.msg} type={toast.type || 'success'} onClose={() => setToast(null)} />}
      
      <div className="flex justify-between items-center mb-6 animate-pop">
        <div>
           <h2 className="text-2xl font-bold text-gray-900">User Management</h2>
           <p className="text-gray-500">Manage staff access and granular permissions</p>
        </div>
        <button 
          onClick={() => handleOpenModal()}
          className="btn-interactive bg-primary-600 text-white px-6 py-2 rounded-lg font-medium hover:bg-primary-700 transition shadow-sm"
        >
          + Add User
        </button>
      </div>

      {/* Add/Edit User Modal - Portal to Body to escape z-index stacking */}
      {isModalOpen && createPortal(
        <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-[70] p-4 animate-[fadeIn_0.2s_ease-out]">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg overflow-hidden animate-pop flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center bg-gray-50 flex-shrink-0">
              <h3 className="font-bold text-lg text-gray-800">{editingUser ? 'Edit User' : 'Add New User'}</h3>
              <button onClick={() => setIsModalOpen(false)} className="text-gray-400 hover:text-gray-600 btn-interactive text-2xl leading-none">&times;</button>
            </div>
            <form onSubmit={handleSaveUser} className="p-6 space-y-4 overflow-y-auto custom-scrollbar">
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-1">Email Address</label>
                <input 
                    name="email" 
                    type="email" 
                    required 
                    defaultValue={editingUser?.email}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2.5 focus:ring-2 focus:ring-primary-500 outline-none transition-all focus:scale-[1.01]" 
                    placeholder="user@example.com"
                />
              </div>
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-1">
                    Password {editingUser && <span className="text-gray-400 font-normal text-xs ml-1">(Leave blank to keep current)</span>}
                </label>
                <input 
                    name="password" 
                    type="password" 
                    required={!editingUser} 
                    className="w-full border border-gray-300 rounded-lg px-3 py-2.5 focus:ring-2 focus:ring-primary-500 outline-none transition-all focus:scale-[1.01]" 
                    placeholder="••••••••"
                />
              </div>
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-1">Role</label>
                <select 
                  name="role" 
                  value={selectedRole}
                  onChange={(e) => setSelectedRole(e.target.value as UserRole)}
                  required 
                  className="w-full border border-gray-300 rounded-lg px-3 py-2.5 outline-none cursor-pointer transition-all focus:scale-[1.01] bg-white"
                >
                  <option value="cashier">Cashier</option>
                  <option value="manager">Manager</option>
                  <option value="owner">Owner</option>
                </select>
              </div>

              <div className="border-t border-gray-100 pt-4 mt-4">
                <label className="block text-sm font-bold text-gray-900 mb-3">Permissions</label>
                <div className="space-y-3 bg-gray-50 p-3 rounded-lg border border-gray-100">
                  {availablePermissions.map(perm => (
                    <label key={perm.id} className="flex items-start p-2 rounded hover:bg-white cursor-pointer border border-transparent hover:border-gray-200 transition-colors">
                      <input 
                        type="checkbox" 
                        checked={permissions.includes(perm.id)}
                        onChange={() => togglePermission(perm.id)}
                        className="mt-1 rounded text-primary-600 focus:ring-primary-500 w-4 h-4 border-gray-300"
                      />
                      <div className="ml-3">
                        <div className="text-sm font-bold text-gray-800">{perm.label}</div>
                        <div className="text-xs text-gray-500">{perm.desc}</div>
                      </div>
                    </label>
                  ))}
                </div>
              </div>

              <div className="pt-4 flex gap-3 sticky bottom-0 bg-white pb-1">
                <button type="button" onClick={() => setIsModalOpen(false)} className="btn-interactive flex-1 py-3 border border-gray-300 rounded-xl text-gray-600 font-bold hover:bg-gray-50">Cancel</button>
                <button type="submit" className="btn-interactive flex-1 py-3 bg-primary-600 rounded-xl text-white font-bold hover:bg-primary-700 shadow-lg">
                    {editingUser ? 'Save Changes' : 'Create User'}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden card-interactive">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-gray-50 border-b border-gray-100">
              <tr>
                <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">Email</th>
                <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">Role</th>
                <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">Permissions</th>
                <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {users.map((u, idx) => (
                <tr 
                  key={u.id} 
                  className="row-interactive border-b border-gray-50 hover:bg-gray-50 animate-[slideUp_0.3s_ease-out]"
                  style={{ animationDelay: `${idx * 50}ms` }}
                >
                  <td className="px-6 py-4 font-medium text-gray-900 align-top">{u.email}</td>
                  <td className="px-6 py-4 align-top">
                    <span className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium capitalize
                      ${u.role === 'owner' ? 'bg-purple-100 text-purple-800' : 
                        u.role === 'manager' ? 'bg-blue-100 text-blue-800' : 
                        'bg-green-100 text-green-800'}`}>
                      {u.role}
                    </span>
                  </td>
                  <td className="px-6 py-4 align-top">
                    <div className="flex flex-wrap gap-1">
                      {(u.permissions || []).map(p => (
                        <span key={p} className="text-[10px] uppercase tracking-wide bg-gray-100 text-gray-600 px-2 py-0.5 rounded border border-gray-200">
                          {p.replace('_', ' ')}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="px-6 py-4 align-top text-right">
                     <button 
                        onClick={() => handleOpenModal(u)}
                        className="btn-interactive text-sm font-medium text-primary-600 hover:text-primary-800 bg-primary-50 px-3 py-1 rounded mr-2"
                     >
                        Edit
                     </button>
                     <button 
                        onClick={() => handleDeleteUser(u)}
                        className="btn-interactive text-sm font-medium text-red-600 hover:text-red-800 bg-red-50 px-3 py-1 rounded"
                     >
                        Delete
                     </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
