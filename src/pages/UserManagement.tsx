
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
    const loadUsers = () => {
        if (currentUser) {
            setUsers(db.getUsers(currentUser.id));
        }
    };

    loadUsers();
    // Subscribe to DB changes to ensure UI updates on delete/add/edit
    const unsubscribe = db.subscribe(loadUsers);
    return unsubscribe;
  }, [currentUser]);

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
    if (!currentUser) return;

    const formData = new FormData(e.currentTarget);
    const email = formData.get('email') as string;
    const password = formData.get('password') as string;

    // Validation: Check for duplicate email across the system
    if (!editingUser) {
        const allUsers = db.getUsers(); // Get all to ensure global uniqueness
        const existing = allUsers.find(u => u.email.toLowerCase() === email.toLowerCase());
        if (existing) {
            setToast({ msg: 'A user with this email address already exists.', type: 'error' });
            return;
        }
        if (!password) {
            setToast({ msg: 'Password is required for new users.', type: 'error' });
            return;
        }
    }

    if (editingUser) {
        db.updateUser(editingUser.id, {
            email: email,
            role: selectedRole,
            permissions: permissions,
            // Only update password if provided
            ...(password ? { passwordHash: password } : {})
        });
        setToast({ msg: 'User updated successfully', type: 'success' });
        setIsModalOpen(false);
    } else {
        // Create user linked to current Owner
        // CTO: Await the creation to ensure it's queued/written before closing modal
        db.createUser({
          email: email,
          // Explicitly passing passwordHash which is needed for the DB login fallback
          passwordHash: password,
          role: selectedRole,
          permissions: permissions
        }, currentUser.id).then(() => {
            setToast({ msg: 'User added successfully', type: 'success' });
            setIsModalOpen(false);
        }).catch(err => {
            console.error("User creation failed:", err);
            // CTO: Show the actual error message from the server to help debugging
            setToast({ msg: `Failed to create user: ${err.message}`, type: 'error' });
        });
    }
  };

  const handleDeleteUser = (userToDelete: User) => {
      if (currentUser?.id === userToDelete.id) {
          setToast({ msg: "You cannot delete your own account.", type: 'error' });
          return;
      }
      if (confirm(`Are you sure you want to delete user ${userToDelete.email}?`)) {
          db.deleteUser(userToDelete.id);
          setToast({ msg: 'User deleted successfully', type: 'success' });
          if (isModalOpen) setIsModalOpen(false);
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
    { id: 'pos_access', label: 'POS Access', desc: 'Can process sales and take payments' },
    { id: 'inventory_view', label: 'View Inventory', desc: 'Can see stock levels and prices' },
    { id: 'inventory_manage', label: 'Manage Inventory', desc: 'Can add, edit, and delete items' },
    { id: 'sales_view', label: 'View Sales History', desc: 'Can see past transaction records' },
    { id: 'analytics_view', label: 'View Analytics', desc: 'Can see revenue and profit reports' },
    { id: 'users_manage', label: 'Manage Users', desc: 'Can add or remove staff members' },
  ];

  if (currentUser?.role !== 'owner') {
    return (
      <div className="p-8 text-center bg-red-50 rounded-xl text-red-800 border border-red-200 animate-pop">
        <i className="fas fa-lock text-3xl mb-3"></i>
        <h3 className="font-bold text-lg">Access Denied</h3>
        <p>Only business owners can manage users.</p>
      </div>
    );
  }

  return (
    <div>
      {toast && <Toast message={toast.msg} type={toast.type || 'success'} onClose={() => setToast(null)} />}
      
      <div className="flex justify-between items-center mb-6 animate-pop">
        <div>
           <h2 className="text-2xl font-bold text-gray-900">User Management</h2>
           <p className="text-gray-500">Manage staff access and granular permissions for your business.</p>
        </div>
        <button 
          onClick={() => handleOpenModal()}
          className="btn-interactive bg-primary-600 text-white px-6 py-2 rounded-lg font-medium hover:bg-primary-700 transition shadow-sm flex items-center gap-2"
        >
          <i className="fas fa-user-plus"></i> Add User
        </button>
      </div>

      {/* Add/Edit User Modal - Portal to Body to escape z-index stacking */}
      {isModalOpen && createPortal(
        <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-[70] p-4 animate-[fadeIn_0.2s_ease-out]">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg overflow-hidden animate-pop flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center bg-gray-50 flex-shrink-0">
              <div>
                  <h3 className="font-bold text-lg text-gray-800">{editingUser ? 'Edit User' : 'Add New User'}</h3>
                  <p className="text-xs text-gray-500">Create a login for your staff member.</p>
              </div>
              <button onClick={() => setIsModalOpen(false)} className="text-gray-400 hover:text-gray-600 btn-interactive text-2xl leading-none">&times;</button>
            </div>
            
            <form onSubmit={handleSaveUser} className="p-6 space-y-4 overflow-y-auto custom-scrollbar">
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-1">Email Address (Login)</label>
                <input 
                    name="email" 
                    type="email" 
                    required 
                    defaultValue={editingUser?.email}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2.5 focus:ring-2 focus:ring-primary-500 outline-none transition-all focus:scale-[1.01]" 
                    placeholder="staff@yourbusiness.com"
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
              
              <div className="bg-blue-50 p-3 rounded-lg border border-blue-100">
                <label className="block text-sm font-bold text-blue-900 mb-1">Select Role</label>
                <select 
                  name="role" 
                  value={selectedRole}
                  onChange={(e) => setSelectedRole(e.target.value as UserRole)}
                  required 
                  className="w-full border border-blue-200 rounded-lg px-3 py-2.5 outline-none cursor-pointer bg-white text-blue-900 font-medium"
                >
                  <option value="cashier">Cashier (Standard Access)</option>
                  <option value="manager">Manager (Elevated Access)</option>
                </select>
                <p className="text-xs text-blue-700 mt-2">
                    {selectedRole === 'cashier' ? 'Cashiers primarily process sales. Default permissions are set below.' : 'Managers help run the business. Default permissions are set below.'}
                </p>
              </div>

              <div className="border-t border-gray-100 pt-4">
                <label className="block text-sm font-bold text-gray-900 mb-3">Feature Restrictions</label>
                <div className="space-y-2 max-h-48 overflow-y-auto custom-scrollbar pr-1">
                  {availablePermissions.map(perm => {
                    const isChecked = permissions.includes(perm.id);
                    return (
                        <label key={perm.id} className={`flex items-start p-2 rounded cursor-pointer border transition-colors ${isChecked ? 'bg-primary-50 border-primary-200' : 'bg-gray-50 border-transparent hover:bg-gray-100'}`}>
                        <div className="flex h-5 items-center">
                            <input 
                                type="checkbox" 
                                checked={isChecked}
                                onChange={() => togglePermission(perm.id)}
                                className="w-4 h-4 text-primary-600 border-gray-300 rounded focus:ring-primary-500"
                            />
                        </div>
                        <div className="ml-3 text-sm">
                            <label className={`font-bold ${isChecked ? 'text-primary-900' : 'text-gray-700'}`}>{perm.label}</label>
                            <p className="text-xs text-gray-500">{perm.desc}</p>
                        </div>
                        </label>
                    );
                  })}
                </div>
              </div>

              <div className="pt-4 flex gap-3 sticky bottom-0 bg-white pb-1 border-t border-gray-100 mt-2">
                {editingUser && (
                  <button 
                    type="button" 
                    onClick={() => handleDeleteUser(editingUser)}
                    className="btn-interactive px-4 py-3 bg-red-50 text-red-600 rounded-xl font-bold hover:bg-red-100 border border-red-100 transition-colors"
                    title="Delete User"
                  >
                    <i className="fas fa-trash-alt"></i>
                  </button>
                )}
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

      {/* Users List Table */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden card-interactive">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-gray-50 border-b border-gray-100">
              <tr>
                <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">Email</th>
                <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">Role</th>
                <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">Active Permissions</th>
                <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {users.map((u, idx) => (
                <tr 
                  key={`${u.id}-${idx}`} 
                  className="row-interactive border-b border-gray-50 hover:bg-gray-50 animate-[slideUp_0.3s_ease-out]"
                  style={{ animationDelay: `${idx * 50}ms` }}
                >
                  <td className="px-6 py-4">
                      <div className="font-bold text-gray-900">{u.email}</div>
                      {u.id === currentUser.id && <span className="text-[10px] bg-gray-200 text-gray-600 px-1.5 rounded uppercase font-bold">You</span>}
                  </td>
                  <td className="px-6 py-4 align-top">
                    <span className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wide
                      ${u.role === 'owner' ? 'bg-purple-100 text-purple-800' : 
                        u.role === 'manager' ? 'bg-blue-100 text-blue-800' : 
                        'bg-green-100 text-green-800'}`}>
                      {u.role}
                    </span>
                  </td>
                  <td className="px-6 py-4 align-top">
                    <div className="flex flex-wrap gap-1">
                      {(u.permissions || []).map(p => (
                        <span key={p} className="text-[10px] uppercase tracking-wide bg-gray-50 text-gray-500 px-2 py-1 rounded border border-gray-200 font-medium">
                          {p.replace('_', ' ')}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="px-6 py-4 align-top text-right whitespace-nowrap">
                     {u.role !== 'owner' ? (
                         <>
                            <button 
                                onClick={() => handleOpenModal(u)}
                                className="btn-interactive text-xs font-bold text-primary-600 hover:text-primary-800 bg-primary-50 px-3 py-1.5 rounded mr-2"
                            >
                                <i className="fas fa-edit mr-1"></i> Edit
                            </button>
                            <button 
                                onClick={(e) => { e.stopPropagation(); handleDeleteUser(u); }}
                                className="btn-interactive text-xs font-bold text-red-600 hover:text-red-800 bg-red-50 px-3 py-1.5 rounded"
                            >
                                <i className="fas fa-trash-alt mr-1"></i> Delete
                            </button>
                         </>
                     ) : (
                         <span className="text-xs text-gray-400 italic pr-2">Owner Account</span>
                     )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {users.length === 0 && (
              <div className="p-8 text-center text-gray-500">
                  No users found.
              </div>
          )}
        </div>
      </div>
    </div>
  );
};
