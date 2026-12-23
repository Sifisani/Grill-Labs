
import React, { useState, useEffect, useContext } from 'react';
import { createPortal } from 'react-dom';
import { db } from '@infra/db';
import { User, UserRole, Permission } from '@core/domain/types';
import { useAuthStore } from '@infra/store/authStore';
import { Toast } from '../components/Toast';

export const UserManagement: React.FC = () => {
  const { user: currentUser } = useAuthStore();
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
    const unsubscribe = db.subscribe(loadUsers);
    return unsubscribe;
  }, [currentUser]);

  // Defaults based on role only if NOT editing
  useEffect(() => {
    if (editingUser) return;
    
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
      setPermissions(['pos_access', 'inventory_view']);
    }
    setIsModalOpen(true);
  };

  const handleSaveUser = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!currentUser) return;

    const formData = new FormData(e.currentTarget);
    const email = formData.get('email') as string;
    const password = formData.get('password') as string;
    const firstName = formData.get('firstName') as string;
    const lastName = formData.get('lastName') as string;

    if (!editingUser) {
        const allUsers = db.getUsers();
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
            firstName,
            lastName,
            role: selectedRole,
            permissions: permissions
        });
        db.logActivity('all', 'USER_UPDATE', `Updated team member ${editingUser.email} (${selectedRole})`, currentUser).catch(() => {});
        if (password) {
            db.setUserPassword(editingUser.id, password).then(() => {
                db.logActivity('all', 'USER_PASSWORD', `Changed the password for ${editingUser.email}`, currentUser).catch(() => {});
                setToast({ msg: 'User updated and password changed', type: 'success' });
                setIsModalOpen(false);
            }).catch(err => {
                setToast({ msg: `Password not changed: ${err.message}`, type: 'error' });
            });
        } else {
            setToast({ msg: 'User updated successfully', type: 'success' });
            setIsModalOpen(false);
        }
    } else {
        db.createUser({
          email,
          firstName,
          lastName,
          password,
          role: selectedRole,
          permissions: permissions
        }, currentUser.id).then(() => {
            db.logActivity('all', 'USER_CREATE', `Added team member ${email} as ${selectedRole}`, currentUser).catch(() => {});
            setToast({ msg: 'User added successfully', type: 'success' });
            setIsModalOpen(false);
        }).catch(err => {
            console.error("User creation failed:", err);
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
          db.deleteUser(userToDelete.id).then(() => {
              db.logActivity('all', 'USER_DELETE', `Removed team member ${userToDelete.email}`, currentUser as User).catch(() => {});
              setToast({ msg: 'User deleted successfully', type: 'success' });
              if (isModalOpen) setIsModalOpen(false);
          }).catch(err => {
              setToast({ msg: `Failed to delete user: ${err.message}`, type: 'error' });
          });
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
      <div className="h-[calc(100vh-140px)] flex flex-col items-center justify-center bg-white rounded-[3.5rem] shadow-premium border border-slate-100 animate-slide-up">
          <div className="w-24 h-24 bg-red-50 rounded-full flex items-center justify-center text-red-400 text-4xl mb-6">
              <i className="fas fa-lock"></i>
          </div>
          <h2 className="text-2xl font-black text-slate-900">Access Restricted</h2>
          <p className="text-slate-500 font-medium mt-2 mb-8">Only business owners can manage team members.</p>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto pb-20">
      {toast && <Toast message={toast.msg} type={toast.type || 'success'} onClose={() => setToast(null)} />}
      
      <div className="flex justify-between items-end mb-10 animate-slide-up">
        <div>
           <h2 className="text-4xl font-black text-slate-900 tracking-tight mb-2">Team Management</h2>
           <p className="text-slate-500 font-medium text-lg">Manage staff access, roles, and security permissions.</p>
        </div>
        <button 
          onClick={() => handleOpenModal()}
          className="bg-slate-950 text-white px-8 py-4 rounded-[2rem] font-black uppercase text-xs tracking-widest shadow-premium hover:bg-primary-600 hover:-translate-y-1 transition-all flex items-center gap-3"
        >
          <i className="fas fa-user-plus"></i> Add Team Member
        </button>
      </div>

      {/* Users List Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 animate-slide-up">
          {users.map((u, idx) => (
              <div 
                  key={u.id} 
                  onClick={() => handleOpenModal(u)}
                  className="bg-white rounded-[2.5rem] p-8 shadow-sm border border-slate-100 hover:shadow-xl hover:border-primary-100 transition-all cursor-pointer group relative overflow-hidden"
                  style={{ animationDelay: `${idx * 50}ms` }}
              >
                  <div className="absolute top-0 right-0 p-6 opacity-0 group-hover:opacity-100 transition-opacity">
                      <i className="fas fa-pen text-slate-300"></i>
                  </div>

                  <div className="flex items-center gap-6 mb-6">
                      <div className={`w-16 h-16 rounded-3xl flex items-center justify-center text-2xl font-black shadow-inner ${
                          u.role === 'owner' ? 'bg-purple-100 text-purple-600' : 
                          u.role === 'manager' ? 'bg-blue-100 text-blue-600' : 
                          'bg-emerald-100 text-emerald-600'
                      }`}>
                          {u.firstName ? u.firstName.charAt(0) : u.email.charAt(0).toUpperCase()}
                      </div>
                      <div>
                          <h3 className="font-black text-slate-900 text-lg leading-tight mb-1">
                              {u.firstName ? `${u.firstName} ${u.lastName || ''}` : u.email.split('@')[0]}
                          </h3>
                          <span className={`inline-block px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-widest ${
                              u.role === 'owner' ? 'bg-purple-50 text-purple-600' : 
                              u.role === 'manager' ? 'bg-blue-50 text-blue-600' : 
                              'bg-emerald-50 text-emerald-600'
                          }`}>
                              {u.role}
                          </span>
                      </div>
                  </div>

                  <div className="space-y-4">
                      <div className="flex items-center gap-3 text-slate-500 text-sm font-medium">
                          <i className="fas fa-envelope w-5 text-center opacity-50"></i>
                          {u.email}
                      </div>
                      <div className="flex items-center gap-3 text-slate-500 text-sm font-medium">
                          <i className="fas fa-shield-alt w-5 text-center opacity-50"></i>
                          {u.permissions?.length || 0} Permissions Active
                      </div>
                  </div>

                  {u.id === currentUser.id && (
                      <div className="mt-6 pt-6 border-t border-slate-50 flex justify-center">
                          <span className="text-[10px] font-black text-slate-300 uppercase tracking-widest">Current Session</span>
                      </div>
                  )}
              </div>
          ))}
          
          {/* Add New Card */}
          <button 
              onClick={() => handleOpenModal()}
              className="bg-slate-50 rounded-[2.5rem] p-8 border-2 border-dashed border-slate-200 hover:border-primary-300 hover:bg-primary-50 transition-all flex flex-col items-center justify-center text-slate-400 hover:text-primary-600 gap-4 min-h-[240px]"
          >
              <div className="w-16 h-16 rounded-full bg-white shadow-sm flex items-center justify-center text-2xl">
                  <i className="fas fa-plus"></i>
              </div>
              <span className="font-black uppercase text-xs tracking-widest">Register New Staff</span>
          </button>
      </div>

      {/* Modal Portal */}
      {isModalOpen && createPortal(
        <div className="fixed inset-0 z-[150] bg-slate-950/90 backdrop-blur-xl flex items-center justify-center p-4 animate-[fadeIn_0.3s]">
          <div className="bg-white rounded-[3rem] w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] animate-pop">
            
            {/* Header */}
            <div className="bg-slate-900 p-8 flex justify-between items-center shrink-0">
                <div>
                    <h3 className="text-2xl font-black text-white tracking-tight">{editingUser ? 'Edit Team Member' : 'Onboard New Staff'}</h3>
                    <p className="text-slate-400 font-bold text-xs uppercase tracking-widest mt-1">
                        {editingUser ? 'Update access credentials' : 'Create secure login'}
                    </p>
                </div>
                <button onClick={() => setIsModalOpen(false)} className="w-10 h-10 rounded-full bg-white/10 text-white hover:bg-white/20 flex items-center justify-center transition-colors">
                    <i className="fas fa-times"></i>
                </button>
            </div>
            
            <form onSubmit={handleSaveUser} className="flex-1 overflow-y-auto p-8 bg-slate-50">
              <div className="space-y-8">
                  {/* Personal Info */}
                  <div className="bg-white p-8 rounded-[2rem] shadow-sm border border-slate-100 space-y-6">
                      <h4 className="text-xs font-black text-slate-400 uppercase tracking-widest mb-4">Identity</h4>
                      <div className="grid grid-cols-2 gap-6">
                          <div>
                              <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">First Name</label>
                              <input name="firstName" defaultValue={editingUser?.firstName} className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 font-bold text-slate-900 outline-none focus:ring-2 focus:ring-primary-500" placeholder="e.g. John" />
                          </div>
                          <div>
                              <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">Last Name</label>
                              <input name="lastName" defaultValue={editingUser?.lastName} className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 font-bold text-slate-900 outline-none focus:ring-2 focus:ring-primary-500" placeholder="e.g. Doe" />
                          </div>
                      </div>
                      <div>
                          <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">Email (Login ID)</label>
                          <input name="email" type="email" required defaultValue={editingUser?.email} className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 font-bold text-slate-900 outline-none focus:ring-2 focus:ring-primary-500" placeholder="staff@grilllabs.co.za" />
                      </div>
                      <div>
                          <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">
                              Password {editingUser && <span className="text-slate-300 font-normal ml-1">(Leave blank to keep current)</span>}
                          </label>
                          <input name="password" type="password" required={!editingUser} className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 font-bold text-slate-900 outline-none focus:ring-2 focus:ring-primary-500" placeholder="••••••••" />
                      </div>
                  </div>

                  {/* Role Selection */}
                  <div className="bg-white p-8 rounded-[2rem] shadow-sm border border-slate-100">
                      <h4 className="text-xs font-black text-slate-400 uppercase tracking-widest mb-6">Access Level</h4>
                      <div className="grid grid-cols-2 gap-4">
                          <button 
                              type="button"
                              onClick={() => setSelectedRole('cashier')}
                              className={`p-6 rounded-2xl border-2 text-left transition-all ${selectedRole === 'cashier' ? 'border-emerald-500 bg-emerald-50' : 'border-slate-100 hover:border-slate-200'}`}
                          >
                              <div className={`w-10 h-10 rounded-xl flex items-center justify-center mb-3 ${selectedRole === 'cashier' ? 'bg-emerald-500 text-white' : 'bg-slate-100 text-slate-400'}`}>
                                  <i className="fas fa-cash-register"></i>
                              </div>
                              <p className={`font-black text-sm ${selectedRole === 'cashier' ? 'text-emerald-900' : 'text-slate-900'}`}>Cashier</p>
                              <p className="text-[10px] text-slate-400 mt-1 font-medium">Standard POS access. Can process sales.</p>
                          </button>

                          <button 
                              type="button"
                              onClick={() => setSelectedRole('manager')}
                              className={`p-6 rounded-2xl border-2 text-left transition-all ${selectedRole === 'manager' ? 'border-blue-500 bg-blue-50' : 'border-slate-100 hover:border-slate-200'}`}
                          >
                              <div className={`w-10 h-10 rounded-xl flex items-center justify-center mb-3 ${selectedRole === 'manager' ? 'bg-blue-500 text-white' : 'bg-slate-100 text-slate-400'}`}>
                                  <i className="fas fa-user-tie"></i>
                              </div>
                              <p className={`font-black text-sm ${selectedRole === 'manager' ? 'text-blue-900' : 'text-slate-900'}`}>Manager</p>
                              <p className="text-[10px] text-slate-400 mt-1 font-medium">Elevated access. Can manage inventory.</p>
                          </button>
                      </div>
                  </div>

                  {/* Permissions */}
                  <div className="bg-white p-8 rounded-[2rem] shadow-sm border border-slate-100">
                      <h4 className="text-xs font-black text-slate-400 uppercase tracking-widest mb-6">Granular Permissions</h4>
                      <div className="space-y-3">
                          {availablePermissions.map(perm => {
                              const isChecked = permissions.includes(perm.id);
                              return (
                                  <label key={perm.id} className={`flex items-center p-4 rounded-2xl border cursor-pointer transition-all ${isChecked ? 'bg-slate-900 border-slate-900 text-white' : 'bg-white border-slate-100 text-slate-500 hover:border-slate-200'}`}>
                                      <div className={`w-6 h-6 rounded-lg flex items-center justify-center border mr-4 ${isChecked ? 'bg-primary-500 border-primary-500 text-white' : 'bg-slate-100 border-slate-200'}`}>
                                          {isChecked && <i className="fas fa-check text-[10px]"></i>}
                                      </div>
                                      <input type="checkbox" className="hidden" checked={isChecked} onChange={() => togglePermission(perm.id)} />
                                      <div>
                                          <p className={`font-black text-xs uppercase tracking-widest ${isChecked ? 'text-white' : 'text-slate-900'}`}>{perm.label}</p>
                                          <p className={`text-[10px] ${isChecked ? 'text-slate-400' : 'text-slate-400'}`}>{perm.desc}</p>
                                      </div>
                                  </label>
                              );
                          })}
                      </div>
                  </div>
              </div>

              <div className="mt-10 flex gap-4">
                  {editingUser && (
                      <button 
                          type="button" 
                          onClick={() => handleDeleteUser(editingUser)}
                          className="px-8 py-5 bg-red-50 text-red-500 rounded-[2rem] font-black uppercase text-xs tracking-widest hover:bg-red-100 transition-colors"
                      >
                          <i className="fas fa-trash-alt mr-2"></i> Delete
                      </button>
                  )}
                  <div className="flex-1 flex gap-4 justify-end">
                      <button type="button" onClick={() => setIsModalOpen(false)} className="px-8 py-5 font-black text-slate-400 uppercase text-xs tracking-widest hover:text-slate-900 transition-colors">Cancel</button>
                      <button type="submit" className="bg-slate-950 text-white px-10 py-5 rounded-[2rem] font-black shadow-premium hover:bg-primary-600 transition-all uppercase tracking-widest text-xs flex items-center gap-3">
                          <i className="fas fa-check-circle"></i>
                          {editingUser ? 'Save Changes' : 'Create Account'}
                      </button>
                  </div>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};
