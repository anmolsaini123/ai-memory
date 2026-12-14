'use client';

import { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import { Search, Plus, Trash2, Loader2, BrainCircuit, Sparkles, Tag, X, Brain } from 'lucide-react';
import ConfirmModal from '@/components/ui/ConfirmModal';

type Memory = {
  id: string;
  content: string;
  tags: string[] | null;
  source: string | null;
  created_at: string;
  distance?: number;
};

export default function MemoriesPage() {
  const [memories, setMemories] = useState<Memory[]>([]);
  const [loading, setLoading] = useState(true);
  
  const [newContent, setNewContent] = useState('');
  const [creating, setCreating] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [isSearchMode, setIsSearchMode] = useState(false);
  const [selectedTag, setSelectedTag] = useState<string | null>(null);

  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [memoryToDelete, setMemoryToDelete] = useState<string | null>(null);

  useEffect(() => { fetchMemories(); }, [selectedTag]);

  const fetchMemories = async () => {
    setLoading(true);
    try {
      const url = selectedTag ? `/api/memories?tag=${encodeURIComponent(selectedTag)}` : '/api/memories';
      const res = await api.get(url);
      setMemories(res.data);
      setIsSearchMode(false);
    } catch (error) {
      console.error('Failed to fetch memories', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newContent.trim()) return;

    setCreating(true);
    try {
      const res = await api.post('/api/memories', { content: newContent });
      setMemories([res.data, ...memories]);
      setNewContent('');
      if (selectedTag) setSelectedTag(null);
    } catch (error) {
      console.error('Failed to create memory', error);
      alert('Failed to save memory. Check console.');
    } finally {
      setCreating(false);
    }
  };

  const openDeleteModal = (id: string) => {
    setMemoryToDelete(id);
    setDeleteModalOpen(true);
  };

  const confirmDelete = async () => {
    if (!memoryToDelete) return;
    try {
      await api.delete(`/api/memories/${memoryToDelete}`);
      setMemories(memories.filter((m) => m.id !== memoryToDelete));
    } catch (error) {
      console.error('Failed to delete', error);
    } finally {
      setDeleteModalOpen(false);
      setMemoryToDelete(null);
    }
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) {
      fetchMemories();
      return;
    }

    setSearching(true);
    setIsSearchMode(true);
    setSelectedTag(null);
    try {
      const res = await api.get(`/api/memories/search?q=${encodeURIComponent(searchQuery)}&top_k=10`);
      setMemories(res.data.results);
    } catch (error) {
      console.error('Search failed', error);
    } finally {
      setSearching(false);
    }
  };

  return (
    <div 
      className="min-h-screen w-full bg-cover bg-center bg-fixed p-4 md:p-8 relative"
      style={{ backgroundImage: "url('/bg-orange.jpg')" }}
    >
      <div className="absolute inset-0 bg-white/10 backdrop-blur-[2px]"></div>

      <div className="max-w-6xl mx-auto relative z-10">
        
        <div className="mb-8 bg-white/40 backdrop-blur-lg border border-white/60 p-6 rounded-3xl shadow-[0_8px_32px_0_rgba(255,140,0,0.1)] flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 bg-gradient-to-tr from-orange-500 to-amber-400 rounded-2xl flex items-center justify-center shadow-md shadow-orange-500/30">
              <BrainCircuit className="text-white" size={28} />
            </div>
            <div>
              <h1 className="text-3xl font-extrabold text-gray-800 tracking-tight">My Memories</h1>
              <p className="text-gray-700 mt-1 font-medium">Facts and information your AI remembers about you.</p>
            </div>
          </div>
          
          {selectedTag && (
            <div className="bg-orange-100 border border-orange-200 text-orange-700 px-4 py-2 rounded-xl flex items-center gap-2 font-bold shadow-sm animate-in fade-in">
              <Tag size={16} />
              Filtering by: {selectedTag}
              <button onClick={() => setSelectedTag(null)} className="hover:bg-orange-200 p-1 rounded-md transition">
                <X size={14} />
              </button>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          <div className="lg:col-span-1">
            <div className="bg-white/40 backdrop-blur-xl p-6 rounded-3xl shadow-[0_8px_32px_0_rgba(255,140,0,0.1)] border border-white/60 sticky top-6">
              <h2 className="text-lg font-extrabold mb-4 text-gray-800 flex items-center gap-2">
                <Sparkles size={18} className="text-orange-500" /> Add a Memory
              </h2>
              <form onSubmit={handleCreate}>
                <textarea
                  value={newContent}
                  onChange={(e) => setNewContent(e.target.value)}
                  placeholder="E.g., I prefer my coffee black without sugar..."
                  className="w-full h-32 p-4 bg-white/50 border border-white/80 rounded-2xl focus:ring-2 focus:ring-orange-500 focus:bg-white/80 outline-none resize-none text-sm font-medium text-gray-800 placeholder-gray-500 mb-4 transition-all"
                  required
                />
                <button
                  type="submit"
                  disabled={creating || !newContent.trim()}
                  className="w-full bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white font-bold py-3 rounded-xl flex justify-center items-center gap-2 transition-all shadow-lg shadow-orange-500/30 disabled:opacity-50"
                >
                  {creating ? <Loader2 className="animate-spin" size={18} /> : <Plus size={18} />}
                  {creating ? 'Saving & Tagging...' : 'Save Memory'}
                </button>
              </form>
            </div>
          </div>

          <div className="lg:col-span-2 space-y-5">
            
            <form onSubmit={handleSearch} className="flex gap-3">
              <div className="relative flex-1">
                <Search className="absolute left-4 top-3.5 text-gray-500" size={20} />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Semantic search your memories..."
                  className="w-full pl-12 pr-4 py-3 bg-white/50 backdrop-blur-md border border-white/80 rounded-xl focus:ring-2 focus:ring-orange-500 focus:bg-white/90 outline-none text-gray-800 font-medium placeholder-gray-500 transition-all shadow-sm"
                />
              </div>
              <button
                type="submit"
                disabled={searching}
                className="bg-gray-900 hover:bg-gray-800 text-white px-6 py-3 rounded-xl font-bold transition flex items-center gap-2 shadow-md"
              >
                {searching ? <Loader2 className="animate-spin" size={18} /> : 'Search'}
              </button>
              {isSearchMode && (
                <button
                  type="button"
                  onClick={() => { setSearchQuery(''); fetchMemories(); }}
                  className="bg-white/50 hover:bg-white/80 border border-white/80 text-gray-800 px-5 py-3 rounded-xl font-bold transition shadow-sm"
                >
                  Clear
                </button>
              )}
            </form>

            {isSearchMode && (
              <div className="text-sm text-orange-700 font-bold px-2 bg-orange-100/50 p-3 rounded-lg border border-orange-200/50 backdrop-blur-sm inline-block">
                Showing results for "{searchQuery}" based on semantic meaning.
              </div>
            )}

            {loading ? (
              <div className="flex justify-center p-12 bg-white/30 backdrop-blur-md rounded-3xl border border-white/50">
                <Loader2 className="animate-spin text-orange-600" size={32} />
              </div>
            ) : memories.length === 0 ? (
              
              // NAYA: PROFESSIONAL EMPTY STATE
              <div className="text-center p-12 bg-white/30 backdrop-blur-xl rounded-3xl border border-dashed border-white/60 shadow-sm flex flex-col items-center justify-center min-h-[400px]">
                <div className="w-24 h-24 bg-white/60 rounded-full flex items-center justify-center mb-6 shadow-inner border border-white">
                  <Brain size={48} className="text-orange-400 opacity-80" />
                </div>
                <h3 className="text-2xl font-extrabold text-gray-800 mb-2">No Memories Yet</h3>
                <p className="text-gray-600 font-medium mb-8 max-w-sm">
                  Your AI hasn't learned anything about you yet. Start by adding a fact, preference, or detail on the left.
                </p>
                <button 
                  onClick={() => document.querySelector('textarea')?.focus()}
                  className="bg-white text-orange-600 font-bold px-6 py-3 rounded-xl shadow-md hover:bg-orange-50 transition-colors flex items-center gap-2"
                >
                  <Plus size={18} /> Add Your First Memory
                </button>
              </div>

            ) : (
              <div className="space-y-4">
                {memories.map((memory) => (
                  <div key={memory.id} className="bg-white/40 backdrop-blur-md p-5 rounded-2xl shadow-sm border border-white/60 flex justify-between items-start group hover:bg-white/60 hover:border-white transition-all duration-300">
                    <div className="flex-1">
                      <p className="text-gray-800 font-medium whitespace-pre-wrap leading-relaxed mb-4">{memory.content}</p>
                      
                      <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                        {memory.tags && memory.tags.map(tag => (
                          <button 
                            key={tag} 
                            onClick={() => setSelectedTag(tag)}
                            className="bg-orange-100 hover:bg-orange-200 text-orange-700 px-2.5 py-1 rounded-md border border-orange-200/50 flex items-center gap-1 transition-colors"
                          >
                            #{tag}
                          </button>
                        ))}
                        
                        <span className="text-gray-500 bg-white/50 px-2.5 py-1 rounded-md border border-white/50">{new Date(memory.created_at).toLocaleDateString()}</span>
                        {memory.source && (
                          <span className="bg-gray-100 text-gray-600 px-2.5 py-1 rounded-md capitalize border border-gray-200">{memory.source}</span>
                        )}
                        {memory.distance !== undefined && (
                          <span className="bg-green-100 text-green-700 px-2.5 py-1 rounded-md border border-green-200/50">
                            Match: {(1 - memory.distance).toFixed(2)}
                          </span>
                        )}
                      </div>
                    </div>
                    <button
                      onClick={() => openDeleteModal(memory.id)}
                      className="text-gray-400 hover:text-red-500 p-2 opacity-0 group-hover:opacity-100 transition-opacity bg-white/50 rounded-lg hover:bg-white flex-shrink-0"
                      title="Delete memory"
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <ConfirmModal
        isOpen={deleteModalOpen}
        title="Delete Memory?"
        message="This memory will be permanently removed. The AI will forget this fact."
        confirmText="Yes, Delete"
        onConfirm={confirmDelete}
        onCancel={() => setDeleteModalOpen(false)}
      />
    </div>
  );
}