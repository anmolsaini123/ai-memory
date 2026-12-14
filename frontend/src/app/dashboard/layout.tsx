'use client';

import { useState, Suspense } from 'react';
import Sidebar from '@/components/layout/Sidebar';
import { Menu } from 'lucide-react';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[#F3F4F6] flex relative">
      
      {/* Mobile Overlay (Background Dark) */}
      {isSidebarOpen && (
        <div 
          className="fixed inset-0 bg-black/40 backdrop-blur-sm z-40 md:hidden transition-opacity"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      {/* Sidebar Wrapper */}
      <div className={`
        fixed inset-y-0 left-0 z-50 transform transition-transform duration-300 ease-in-out md:relative md:translate-x-0
        ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'}
      `}>
        <Suspense fallback={<div className="w-64 bg-gray-900 h-screen" />}>
          <Sidebar onClose={() => setIsSidebarOpen(false)} />
        </Suspense>
      </div>
      
      {/* Main Content Area */}
      <main className="flex-1 h-screen overflow-y-auto w-full md:ml-0 relative">
        
        {/* Mobile Header (Hamburger + Logo) */}
        <div className="md:hidden flex items-center justify-between p-4 bg-white/40 backdrop-blur-md border-b border-white/50 sticky top-0 z-30">
          <div className="flex items-center gap-2">
             <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-orange-500 to-amber-400 flex items-center justify-center text-white font-bold shadow-sm">A</div>
             <span className="font-bold text-gray-800">AI Memory</span>
          </div>
          <button 
            onClick={() => setIsSidebarOpen(true)}
            className="p-2 bg-white/50 rounded-lg text-gray-700 hover:bg-white transition shadow-sm border border-white/60"
          >
            <Menu size={24} />
          </button>
        </div>

        {/* Page Content */}
        <div className="w-full h-[calc(100vh-60px)] md:h-screen">
          {children}
        </div>
      </main>
    </div>
  );
}