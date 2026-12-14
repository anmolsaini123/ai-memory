'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { MessageSquare, BrainCircuit, FileText, LogOut, Settings, User, Bell, LayoutDashboard, Trash2, FolderKanban, X } from 'lucide-react';
import { useState, useEffect } from 'react';
import { api } from '@/lib/api';

// Prop mein onClose add kiya hai
export default function Sidebar({ onClose }: { onClose?: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [reminders, setReminders] = useState<any[]>([]);
  const [showPanel, setShowPanel] = useState(false);

  useEffect(() => {
    const userData = localStorage.getItem('user');
    if (userData) {
      setUser(JSON.parse(userData));
    }
  }, []);

  const speakReminder = (task: string) => {
    if ('speechSynthesis' in window) {
      const utterance = new SpeechSynthesisUtterance(`Reminder: ${task}`);
      utterance.lang = 'en-IN';
      utterance.rate = 0.9;
      window.speechSynthesis.speak(utterance);
    }
  };

  const fetchReminders = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) return;

      const allRes = await api.get('/api/reminders');
      const upcoming = allRes.data.filter((r: any) => new Date(r.remind_at) > new Date() && !r.is_completed);
      setReminders(upcoming);

      const dueRes = await api.get('/api/reminders/due');
      if (dueRes.data.length > 0) {
        dueRes.data.forEach(async (rem: any) => {
          speakReminder(rem.task);
          await api.put(`/api/reminders/${rem.id}/complete`);
        });
        fetchReminders(); 
      }
    } catch (error) {
      console.error('Failed to check reminders', error);
    }
  };

  useEffect(() => {
    fetchReminders();
    const interval = setInterval(fetchReminders, 30000);
    return () => clearInterval(interval);
  }, []);

  const handleDeleteReminder = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (!confirm('Delete this reminder?')) return;
    try {
      await api.delete(`/api/reminders/${id}`);
      setReminders(reminders.filter(r => r.id !== id));
    } catch (error) {
      console.error('Failed to delete reminder', error);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    router.push('/login');
  };

  const navItems = [
    { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
    { name: 'Chat Assistant', href: '/dashboard/chat', icon: MessageSquare },
    { name: 'Projects', href: '/dashboard/projects', icon: FolderKanban },
    { name: 'My Memories', href: '/dashboard/memories', icon: BrainCircuit },
    { name: 'Documents', href: '/dashboard/documents', icon: FileText },
    { name: 'Settings', href: '/dashboard/settings', icon: Settings },
  ];

  // Jab kisi link par click ho toh mobile menu band ho jaye
  const handleLinkClick = () => {
    if (onClose) onClose();
  };

  return (
    <div className="w-64 bg-white/80 backdrop-blur-2xl text-gray-800 flex flex-col h-screen border-r border-white/50 shadow-2xl relative">
      
      {/* Close Button for Mobile */}
      <button 
        onClick={onClose}
        className="md:hidden absolute top-4 right-4 p-2 bg-gray-100 rounded-full text-gray-600 hover:bg-gray-200"
      >
        <X size={20} />
      </button>

      {/* Brand Logo */}
      <div className="p-6 border-b border-white/40">
        <h1 className="text-2xl font-extrabold tracking-tight text-gray-900 flex items-center gap-2">
          <span className="w-8 h-8 rounded-lg bg-gradient-to-tr from-orange-500 to-amber-400 flex items-center justify-center text-white shadow-md shadow-orange-500/30">
            A
          </span>
          AI Memory
        </h1>
        <p className="text-xs text-gray-600 font-medium mt-1 ml-10">Personal Assistant</p>
      </div>

      {/* Nav Links */}
      <nav className="flex-1 p-4 space-y-1.5 overflow-y-auto custom-scrollbar">
        {navItems.map((item) => {
          const isActive = item.href === '/dashboard' 
            ? pathname === '/dashboard' 
            : pathname.startsWith(item.href);
            
          const Icon = item.icon;
          return (
            <Link
              key={item.name}
              href={item.href}
              onClick={handleLinkClick} // Link click par close
              className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-300 ${
                isActive 
                  ? 'bg-gradient-to-r from-orange-500 to-amber-500 text-white shadow-md shadow-orange-500/20 font-bold translate-x-1' 
                  : 'text-gray-700 hover:bg-white/60 hover:text-orange-600 font-medium'
              }`}
            >
              <Icon size={20} className={isActive ? 'text-white' : 'text-gray-500'} />
              <span>{item.name}</span>
            </Link>
          );
        })}

        {/* Reminders */}
        <div className="pt-2">
          <button 
            onClick={() => setShowPanel(!showPanel)}
            className={`relative w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-300 font-medium ${
              showPanel ? 'bg-white/60 text-orange-600' : 'text-gray-700 hover:bg-white/50 hover:text-orange-600'
            }`}
          >
            <Bell size={20} className={showPanel ? 'text-orange-500' : 'text-gray-500'} />
            <span>Reminders</span>
            {reminders.length > 0 && (
              <span className="absolute right-4 bg-red-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full shadow-sm">
                {reminders.length}
              </span>
            )}
          </button>
          
          {showPanel && (
            <div className="mt-2 bg-white/60 backdrop-blur-md rounded-xl p-2.5 space-y-2 border border-white/60 shadow-inner">
              {reminders.length === 0 ? (
                <p className="text-xs text-gray-500 p-2 font-medium text-center">No upcoming reminders.</p>
              ) : (
                reminders.map((r: any) => (
                  <div key={r.id} className="text-xs text-gray-800 bg-white/80 p-3 rounded-lg border-l-4 border-orange-500 flex justify-between items-start shadow-sm group">
                    <div className="pr-2">
                      <p className="font-bold truncate">{r.title || r.task}</p>
                      <p className="text-gray-500 font-medium mt-0.5">{new Date(r.remind_at).toLocaleString()}</p>
                    </div>
                    <button 
                      onClick={(e) => handleDeleteReminder(e, r.id)}
                      className="text-gray-400 hover:text-red-500 p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </nav>

      {/* User Profile & Logout */}
      <div className="p-4 border-t border-white/40 bg-white/20 space-y-2">
        {user && (
          <div className="flex items-center gap-3 px-2 py-2 mb-2 bg-white/50 rounded-xl border border-white/50">
            <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-orange-400 to-amber-300 flex items-center justify-center flex-shrink-0 shadow-sm">
              <User size={18} className="text-white" />
            </div>
            <div className="truncate">
              <p className="text-sm font-bold text-gray-800 truncate">{user.full_name || 'User'}</p>
              <p className="text-xs text-gray-600 truncate">{user.email}</p>
            </div>
          </div>
        )}
        
        <button
          onClick={handleLogout}
          className="flex items-center gap-3 px-4 py-3 w-full text-left text-red-600 font-bold hover:bg-red-50 rounded-xl transition-colors border border-transparent hover:border-red-100"
        >
          <LogOut size={20} />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );
}