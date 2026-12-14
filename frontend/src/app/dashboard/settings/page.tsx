'use client';

import { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import { User, Lock, Loader2, Save, Mail, Calendar, ShieldCheck } from 'lucide-react';

export default function SettingsPage() {
  const [user, setUser] = useState<any>(null);
  
  // Password state
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState({ text: '', type: '' });

  useEffect(() => {
    // Local storage se user ka data nikaalo
    const userData = localStorage.getItem('user');
    if (userData) {
      setUser(JSON.parse(userData));
    }
  }, []);

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage({ text: '', type: '' });

    try {
      await api.put('/api/auth/update-password', {
        old_password: oldPassword,
        new_password: newPassword,
      });
      setMessage({ text: 'Password updated successfully!', type: 'success' });
      setOldPassword('');
      setNewPassword('');
    } catch (error: any) {
      setMessage({ 
        text: error.response?.data?.detail || 'Failed to update password', 
        type: 'error' 
      });
    } finally {
      setLoading(false);
    }
  };

  if (!user) return null;

  return (
    <div 
      className="min-h-screen w-full bg-cover bg-center bg-fixed p-4 md:p-8 relative flex items-center justify-center"
      style={{ backgroundImage: "url('/bg-orange.jpg')" }}
    >
      {/* Background Overlay */}
      <div className="absolute inset-0 bg-white/10 backdrop-blur-[2px]"></div>

      <div className="w-full max-w-4xl relative z-10">
        
        {/* Header */}
        <div className="mb-8 bg-white/40 backdrop-blur-lg border border-white/60 p-6 rounded-3xl shadow-[0_8px_32px_0_rgba(255,140,0,0.1)] flex items-center gap-4">
          <div className="w-14 h-14 bg-gradient-to-tr from-orange-500 to-amber-400 rounded-2xl flex items-center justify-center shadow-md shadow-orange-500/30 flex-shrink-0">
            <User className="text-white" size={28} />
          </div>
          <div>
            <h1 className="text-3xl font-extrabold text-gray-800 tracking-tight">Profile Settings</h1>
            <p className="text-gray-700 mt-1 font-medium">Manage your account details and security.</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          
          {/* Profile Info Card (Glass) */}
          <div className="bg-white/40 backdrop-blur-xl p-8 rounded-3xl shadow-[0_8px_32px_0_rgba(255,140,0,0.1)] border border-white/60">
            <h2 className="text-lg font-extrabold mb-6 text-gray-800 flex items-center gap-2">
              <div className="p-2 bg-orange-100 rounded-lg">
                <User className="text-orange-600" size={20} />
              </div>
              Account Details
            </h2>
            
            <div className="space-y-5">
              <div>
                <label className="text-xs font-extrabold text-gray-500 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  Full Name
                </label>
                <div className="px-5 py-3 bg-white/50 border border-white/80 rounded-xl text-gray-800 font-bold shadow-sm">
                  {user.full_name || 'Not provided'}
                </div>
              </div>
              <div>
                <label className="text-xs font-extrabold text-gray-500 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <Mail size={14} /> Email Address
                </label>
                <div className="px-5 py-3 bg-white/50 border border-white/80 rounded-xl text-gray-800 font-bold shadow-sm">
                  {user.email}
                </div>
              </div>
              <div>
                <label className="text-xs font-extrabold text-gray-500 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <Calendar size={14} /> Account Created
                </label>
                <div className="px-5 py-3 bg-white/50 border border-white/80 rounded-xl text-gray-800 font-bold shadow-sm">
                  {new Date(user.created_at || Date.now()).toLocaleDateString('en-IN', { dateStyle: 'long' })}
                </div>
              </div>
            </div>
          </div>

          {/* Change Password Card (Glass) */}
          <div className="bg-white/40 backdrop-blur-xl p-8 rounded-3xl shadow-[0_8px_32px_0_rgba(255,140,0,0.1)] border border-white/60">
            <h2 className="text-lg font-extrabold mb-6 text-gray-800 flex items-center gap-2">
              <div className="p-2 bg-orange-100 rounded-lg">
                <ShieldCheck className="text-orange-600" size={20} />
              </div>
              Change Password
            </h2>

            {message.text && (
              <div className={`p-3 rounded-xl mb-5 text-sm font-bold border backdrop-blur-md ${
                message.type === 'success' 
                  ? 'bg-green-500/10 text-green-700 border-green-500/20' 
                  : 'bg-red-500/10 text-red-700 border-red-500/20'
              }`}>
                {message.text}
              </div>
            )}

            <form onSubmit={handlePasswordChange} className="space-y-5">
              <div>
                <label className="block text-xs font-extrabold text-gray-500 uppercase tracking-wider mb-2">Current Password</label>
                <div className="relative">
                  <Lock className="absolute left-4 top-3.5 text-gray-500" size={18} />
                  <input
                    type="password"
                    value={oldPassword}
                    onChange={(e) => setOldPassword(e.target.value)}
                    className="w-full pl-11 pr-4 py-3 bg-white/50 border border-white/80 rounded-xl focus:ring-2 focus:ring-orange-500 focus:bg-white/90 outline-none text-gray-800 font-medium transition-all"
                    placeholder="••••••••"
                    required
                  />
                </div>
              </div>
              
              <div>
                <label className="block text-xs font-extrabold text-gray-500 uppercase tracking-wider mb-2">New Password</label>
                <div className="relative">
                  <Lock className="absolute left-4 top-3.5 text-gray-500" size={18} />
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full pl-11 pr-4 py-3 bg-white/50 border border-white/80 rounded-xl focus:ring-2 focus:ring-orange-500 focus:bg-white/90 outline-none text-gray-800 font-medium transition-all"
                    placeholder="Min 8 characters"
                    required
                    minLength={8}
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || !oldPassword || !newPassword}
                className="w-full bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white font-bold py-3.5 rounded-xl flex justify-center items-center gap-2 transition-all shadow-lg shadow-orange-500/30 disabled:opacity-50 mt-2"
              >
                {loading ? <Loader2 className="animate-spin" size={20} /> : <Save size={20} />}
                {loading ? 'Updating...' : 'Update Password'}
              </button>
            </form>
          </div>

        </div>
      </div>
    </div>
  );
}