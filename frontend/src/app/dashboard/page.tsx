'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { BrainCircuit, FileText, Bell, MessageSquare, ArrowRight, Loader2, Sparkles } from 'lucide-react';

export default function DashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [stats, setStats] = useState({ memories: 0, documents: 0, reminders: 0, chats: 0 });
  const [recentChats, setRecentChats] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const userData = localStorage.getItem('user');
    if (userData) setUser(JSON.parse(userData));

    const fetchDashboardData = async () => {
      try {
        const [memRes, docRes, remRes, chatRes] = await Promise.all([
          api.get('/api/memories'),
          api.get('/api/documents'),
          api.get('/api/reminders'),
          api.get('/api/chat/sessions')
        ]);

        const pendingReminders = remRes.data.filter((r: any) => !r.is_completed && new Date(r.remind_at) > new Date());

        setStats({
          memories: memRes.data.length,
          documents: docRes.data.length,
          reminders: pendingReminders.length,
          chats: chatRes.data.length
        });

        setRecentChats(chatRes.data.slice(0, 5));
      } catch (error) {
        console.error('Failed to load dashboard data', error);
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, []);

  if (loading) {
    return (
      <div 
        className="flex h-screen items-center justify-center bg-cover bg-center"
        style={{ backgroundImage: "url('/bg-orange.jpg')" }}
      >
        <div className="bg-white/30 backdrop-blur-xl p-8 rounded-3xl shadow-xl border border-white/50">
          <Loader2 className="animate-spin text-orange-600" size={40} />
        </div>
      </div>
    );
  }

  return (
    <div 
      className="min-h-screen w-full bg-cover bg-center bg-fixed p-4 md:p-8 relative"
      style={{ backgroundImage: "url('/bg-orange.jpg')" }}
    >
      {/* Background Overlay to make glass pop */}
      <div className="absolute inset-0 bg-white/10 backdrop-blur-[2px]"></div>

      <div className="max-w-6xl mx-auto relative z-10">
        {/* Welcome Header */}
        <div className="mb-8 bg-white/40 backdrop-blur-lg border border-white/60 p-6 rounded-3xl shadow-[0_8px_32px_0_rgba(255,140,0,0.1)] flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-extrabold text-gray-800 tracking-tight flex items-center gap-2">
              Welcome back, {user?.full_name?.split(' ')[0] || 'User'}! <span className="text-3xl">👋</span>
            </h1>
            <p className="text-gray-700 mt-1 font-medium">Here is a quick overview of your personal AI workspace.</p>
          </div>
          <div className="w-14 h-14 rounded-full bg-gradient-to-tr from-orange-500 to-amber-400 flex items-center justify-center text-white font-bold text-2xl shadow-lg shadow-orange-500/40">
            {user?.full_name?.charAt(0) || 'U'}
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 mb-8">
          <StatCard 
            title="Memories Saved" 
            count={stats.memories} 
            icon={<BrainCircuit size={24} className="text-orange-600" />} 
            bgColor="bg-orange-100"
            onClick={() => router.push('/dashboard/memories')}
          />
          <StatCard 
            title="Documents" 
            count={stats.documents} 
            icon={<FileText size={24} className="text-amber-600" />} 
            bgColor="bg-amber-100"
            onClick={() => router.push('/dashboard/documents')}
          />
          <StatCard 
            title="Pending Reminders" 
            count={stats.reminders} 
            icon={<Bell size={24} className="text-red-500" />} 
            bgColor="bg-red-100"
            onClick={() => router.push('/dashboard/chat')} 
          />
          <StatCard 
            title="Total Chats" 
            count={stats.chats} 
            icon={<MessageSquare size={24} className="text-yellow-600" />} 
            bgColor="bg-yellow-100"
            onClick={() => router.push('/dashboard/chat')}
          />
        </div>

        {/* Bottom Section */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Recent Chats */}
          <div className="bg-white/40 backdrop-blur-xl rounded-3xl shadow-[0_8px_32px_0_rgba(255,140,0,0.1)] border border-white/60 p-6">
            <div className="flex justify-between items-center mb-5">
              <h2 className="text-xl font-bold text-gray-800">Recent Conversations</h2>
              <button onClick={() => router.push('/dashboard/chat')} className="text-sm text-orange-600 font-bold hover:text-orange-700 hover:underline flex items-center gap-1 transition-colors">
                View All <ArrowRight size={16} />
              </button>
            </div>
            <div className="space-y-3">
              {recentChats.length === 0 ? (
                <p className="text-gray-600 font-medium text-sm p-4 text-center">No chats yet. Start a conversation!</p>
              ) : (
                recentChats.map(chat => (
                  <div 
                    key={chat.id} 
                    onClick={() => router.push('/dashboard/chat')}
                    className="p-4 bg-white/50 hover:bg-white/80 rounded-2xl cursor-pointer transition-all border border-white/60 shadow-sm hover:shadow-md group"
                  >
                    <div className="flex justify-between items-center">
                      <p className="font-bold text-gray-800 text-sm truncate pr-4 group-hover:text-orange-600 transition-colors">
                        {chat.title || 'Untitled Chat'}
                      </p>
                      <ArrowRight size={16} className="text-gray-400 group-hover:text-orange-500 group-hover:translate-x-1 transition-all" />
                    </div>
                    <p className="text-xs text-gray-500 mt-1 font-medium">{new Date(chat.created_at).toLocaleString()}</p>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Quick Actions / Tip (Solid Orange Gradient for contrast) */}
          <div className="bg-gradient-to-br from-orange-500 to-amber-500 rounded-3xl shadow-lg shadow-orange-500/30 p-8 text-white relative overflow-hidden flex flex-col justify-between">
            <div className="relative z-10">
              <div className="w-12 h-12 bg-white/20 rounded-2xl flex items-center justify-center mb-4 backdrop-blur-sm">
                <Sparkles size={24} className="text-white" />
              </div>
              <h2 className="text-2xl font-bold mb-2">Pro Tip 💡</h2>
              <p className="text-orange-50 text-sm mb-6 leading-relaxed font-medium">
                Did you know you can just say <strong>"Remember this..."</strong> in the chat, and I will automatically save it to your permanent memory?
              </p>
            </div>
            <button 
              onClick={() => router.push('/dashboard/chat')}
              className="relative z-10 bg-white text-orange-600 px-6 py-3 rounded-xl font-bold text-sm hover:bg-orange-50 transition-colors shadow-lg w-fit"
            >
              Try it Now
            </button>
            {/* Decorative elements */}
            <div className="absolute -bottom-10 -right-10 w-48 h-48 bg-white opacity-20 rounded-full blur-2xl"></div>
            <div className="absolute top-0 right-0 w-24 h-24 bg-white opacity-10 rounded-full blur-xl"></div>
          </div>
        </div>
      </div>
    </div>
  );
}

// Reusable Stat Card Component with Glassmorphism
function StatCard({ title, count, icon, bgColor, onClick }: { title: string, count: number, icon: any, bgColor: string, onClick: () => void }) {
  return (
    <div 
      onClick={onClick}
      className="bg-white/40 backdrop-blur-xl p-6 rounded-3xl shadow-[0_8px_32px_0_rgba(255,140,0,0.1)] border border-white/60 cursor-pointer hover:bg-white/60 hover:-translate-y-1 transition-all duration-300 group"
    >
      <div className="flex items-center justify-between mb-4">
        <div className={`w-14 h-14 rounded-2xl ${bgColor} flex items-center justify-center group-hover:scale-110 transition-transform duration-300 shadow-inner`}>
          {icon}
        </div>
        <h3 className="text-4xl font-extrabold text-gray-800">{count}</h3>
      </div>
      <p className="text-sm font-bold text-gray-600 uppercase tracking-wide">{title}</p>
    </div>
  );
}