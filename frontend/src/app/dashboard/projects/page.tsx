'use client';

import { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import { FolderKanban, Plus, Trash2, Loader2, ArrowRight } from 'lucide-react';
import { useRouter } from 'next/navigation';

type Project = {
  id: string;
  name: string;
  description: string | null;
  created_at: string;
};

export default function ProjectsPage() {
  const router = useRouter();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');

  useEffect(() => {
    fetchProjects();
  }, []);

  const fetchProjects = async () => {
    setLoading(true);
    try {
      const res = await api.get('/api/projects');
      setProjects(res.data);
    } catch (error) {
      console.error('Failed to fetch projects', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;

    setCreating(true);
    try {
      const res = await api.post('/api/projects', {
        name: newName,
        description: newDesc,
      });
      setProjects([res.data, ...projects]);
      setNewName('');
      setNewDesc('');
    } catch (error) {
      console.error('Failed to create project', error);
      alert('Failed to create project.');
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (!confirm('Delete this project? All linked items will be unlinked.')) return;
    try {
      await api.delete(`/api/projects/${id}`);
      setProjects(projects.filter(p => p.id !== id));
    } catch (error) {
      console.error('Failed to delete', error);
    }
  };

  return (
    <div 
      className="min-h-screen w-full bg-cover bg-center bg-fixed p-4 md:p-8 relative"
      style={{ backgroundImage: "url('/bg-orange.jpg')" }}
    >
      <div className="absolute inset-0 bg-white/10 backdrop-blur-[2px]"></div>

      <div className="max-w-6xl mx-auto relative z-10">
        
        {/* Header */}
        <div className="mb-8 bg-white/40 backdrop-blur-lg border border-white/60 p-6 rounded-3xl shadow-[0_8px_32px_0_rgba(255,140,0,0.1)] flex items-center gap-4">
          <div className="w-14 h-14 bg-gradient-to-tr from-orange-500 to-amber-400 rounded-2xl flex items-center justify-center shadow-md shadow-orange-500/30 flex-shrink-0">
            <FolderKanban className="text-white" size={28} />
          </div>
          <div>
            <h1 className="text-3xl font-extrabold text-gray-800 tracking-tight">My Projects</h1>
            <p className="text-gray-700 mt-1 font-medium">Organize your memories, documents, and chats into specific workspaces.</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* Left: Create Project */}
          <div className="lg:col-span-1">
            <div className="bg-white/40 backdrop-blur-xl p-6 rounded-3xl shadow-[0_8px_32px_0_rgba(255,140,0,0.1)] border border-white/60 sticky top-6">
              <h2 className="text-lg font-extrabold mb-4 text-gray-800 flex items-center gap-2">
                <Plus size={18} className="text-orange-500" /> New Project
              </h2>
              <form onSubmit={handleCreate} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-gray-600 uppercase tracking-wider mb-1 ml-1">Project Name</label>
                  <input
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="E.g., SSC CGL Prep"
                    className="w-full px-4 py-3 bg-white/50 border border-white/80 rounded-xl focus:ring-2 focus:ring-orange-500 focus:bg-white/80 outline-none text-sm font-medium transition-all"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-600 uppercase tracking-wider mb-1 ml-1">Description (Optional)</label>
                  <textarea
                    value={newDesc}
                    onChange={(e) => setNewDesc(e.target.value)}
                    placeholder="What is this project about?"
                    className="w-full h-24 px-4 py-3 bg-white/50 border border-white/80 rounded-xl focus:ring-2 focus:ring-orange-500 focus:bg-white/80 outline-none resize-none text-sm font-medium transition-all"
                  />
                </div>
                <button
                  type="submit"
                  disabled={creating || !newName.trim()}
                  className="w-full bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white font-bold py-3 rounded-xl flex justify-center items-center gap-2 transition-all shadow-lg shadow-orange-500/30 disabled:opacity-50"
                >
                  {creating ? <Loader2 className="animate-spin" size={18} /> : <Plus size={18} />}
                  {creating ? 'Creating...' : 'Create Project'}
                </button>
              </form>
            </div>
          </div>

          {/* Right: List Projects */}
          <div className="lg:col-span-2">
            {loading ? (
              <div className="flex justify-center p-12 bg-white/30 backdrop-blur-md rounded-3xl border border-white/50">
                <Loader2 className="animate-spin text-orange-600" size={32} />
              </div>
            ) : projects.length === 0 ? (
              <div className="text-center p-12 bg-white/30 backdrop-blur-md rounded-3xl border border-dashed border-white/60 text-gray-700 font-medium">
                No projects yet. Create one to organize your AI workspace!
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {projects.map((project) => (
                  <div 
                    key={project.id}
                    onClick={() => router.push(`/dashboard/projects/${project.id}`)}
                    className="bg-white/40 backdrop-blur-md p-6 rounded-2xl shadow-sm border border-white/60 flex flex-col justify-between group hover:bg-white/60 hover:border-white hover:-translate-y-1 transition-all duration-300 cursor-pointer h-full"
                  >
                    <div>
                      <div className="flex justify-between items-start mb-3">
                        <div className="w-10 h-10 bg-orange-100 text-orange-600 rounded-xl flex items-center justify-center flex-shrink-0">
                          <FolderKanban size={20} />
                        </div>
                        <button
                          onClick={(e) => handleDelete(e, project.id)}
                          className="text-gray-400 hover:text-red-500 p-1.5 opacity-0 group-hover:opacity-100 transition-opacity bg-white/50 rounded-lg hover:bg-white"
                          title="Delete Project"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                      <h3 className="text-lg font-bold text-gray-800 line-clamp-1">{project.name}</h3>
                      <p className="text-sm text-gray-600 mt-1 line-clamp-2 min-h-[40px]">
                        {project.description || "No description provided."}
                      </p>
                    </div>
                    <div className="mt-4 flex items-center justify-between text-xs font-bold text-orange-600">
                      <span>Open Workspace</span>
                      <ArrowRight size={16} className="group-hover:translate-x-1 transition-transform" />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

        </div>
      </div>
    </div>
  );
}