'use client';

import { useState, useEffect, useRef } from 'react';
import { api } from '@/lib/api';
import { UploadCloud, FileText, Trash2, Loader2, File, X, Calendar, Layers, MessageSquare, Send, FolderKanban, Upload, Network, AlignLeft } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import ConfirmModal from '@/components/ui/ConfirmModal';
import DocumentTreeGraph from '@/components/ui/DocumentTreeGraph'; // Naya Import

type Document = {
  id: string;
  filename: string;
  file_type: string;
  summary: string | null;
  created_at: string;
  chunks_count?: number;
  project_id?: string | null;
};

type Project = {
  id: string;
  name: string;
};

export default function DocumentsPage() {
  const [documents, setDocuments] = useState<Document[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  
  // Upload State
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [selectedProjectId, setSelectedProjectId] = useState<string>('');

  // Modal State
  const [selectedDoc, setSelectedDoc] = useState<Document | null>(null);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [activeTab, setActiveTab] = useState<'details' | 'graph'>('details'); // Tab State
  
  // Chat State
  const [docChatInput, setDocChatInput] = useState('');
  const [docMessages, setDocMessages] = useState<{role: 'user'|'assistant', content: string}[]>([]);
  const [docChatLoading, setDocChatLoading] = useState(false);
  const docChatEndRef = useRef<HTMLDivElement>(null);

  // Delete Modal State
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [docToDelete, setDocToDelete] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const emptyStateInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    docChatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [docMessages, docChatLoading]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [docRes, projRes] = await Promise.all([
        api.get('/api/documents'),
        api.get('/api/projects')
      ]);
      setDocuments(docRes.data);
      setProjects(projRes.data);
    } catch (error) {
      console.error('Failed to fetch data', error);
    } finally {
      setLoading(false);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    const ext = file.name.split('.').pop()?.toLowerCase();
    if (!['pdf', 'docx', 'txt'].includes(ext || '')) {
      setUploadError('Only PDF, DOCX, and TXT files are supported.');
      return;
    }

    setUploadError('');
    setSelectedFile(file);
  };

  const handleUploadSubmit = async () => {
    if (!selectedFile) return;

    setUploading(true);
    const formData = new FormData();
    formData.append('file', selectedFile);
    
    if (selectedProjectId) {
      formData.append('project_id', selectedProjectId);
    }

    try {
      const res = await api.post('/api/documents/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setDocuments([res.data, ...documents]);
      
      setSelectedFile(null);
      setSelectedProjectId('');
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch (error: any) {
      console.error('Upload failed', error);
      setUploadError(error.response?.data?.detail || 'Upload failed. Please try again.');
    } finally {
      setUploading(false);
    }
  };

  const openDeleteModal = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    setDocToDelete(id);
    setDeleteModalOpen(true);
  };

  const confirmDelete = async () => {
    if (!docToDelete) return;
    try {
      await api.delete(`/api/documents/${docToDelete}`);
      setDocuments(documents.filter((d) => d.id !== docToDelete));
      if (selectedDoc?.id === docToDelete) setSelectedDoc(null);
    } catch (error) {
      console.error('Failed to delete', error);
      alert('Failed to delete document.');
    } finally {
      setDeleteModalOpen(false);
      setDocToDelete(null);
    }
  };

  const openDocumentDetails = async (id: string) => {
    setLoadingDetails(true);
    setDocMessages([]);
    setActiveTab('details'); // Default tab details par set karo
    try {
      const res = await api.get(`/api/documents/${id}`);
      setSelectedDoc(res.data);
    } catch (error) {
      console.error('Failed to load details', error);
      alert('Could not load document details.');
    } finally {
      setLoadingDetails(false);
    }
  };

  const handleDocChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docChatInput.trim() || !selectedDoc || docChatLoading) return;

    const userMsg = docChatInput.trim();
    setDocChatInput('');
    setDocMessages(prev => [...prev, { role: 'user', content: userMsg }]);
    setDocChatLoading(true);

    try {
      const res = await api.post('/api/chat/document', {
        document_id: selectedDoc.id,
        message: userMsg
      });
      setDocMessages(prev => [...prev, { role: 'assistant', content: res.data.reply }]);
    } catch (error) {
      console.error(error);
      setDocMessages(prev => [...prev, { role: 'assistant', content: 'Sorry, I could not process that request.' }]);
    } finally {
      setDocChatLoading(false);
    }
  };

  const getProjectName = (projId?: string | null) => {
    if (!projId) return null;
    return projects.find(p => p.id === projId)?.name;
  };

  return (
    <div 
      className="min-h-screen w-full bg-cover bg-center bg-fixed p-4 md:p-8 relative"
      style={{ backgroundImage: "url('/bg-orange.jpg')" }}
    >
      <div className="absolute inset-0 bg-white/10 backdrop-blur-[2px]"></div>

      <div className="max-w-6xl mx-auto relative z-10">
        
        <div className="mb-8 bg-white/40 backdrop-blur-lg border border-white/60 p-6 rounded-3xl shadow-[0_8px_32px_0_rgba(255,140,0,0.1)] flex items-center gap-4">
          <div className="w-14 h-14 bg-gradient-to-tr from-orange-500 to-amber-400 rounded-2xl flex items-center justify-center shadow-md shadow-orange-500/30 flex-shrink-0">
            <FileText className="text-white" size={28} />
          </div>
          <div>
            <h1 className="text-3xl font-extrabold text-gray-800 tracking-tight">My Documents</h1>
            <p className="text-gray-700 mt-1 font-medium">Upload files and let the AI read, summarize, and remember them.</p>
          </div>
        </div>

        <div className="bg-white/30 backdrop-blur-xl p-8 rounded-3xl border border-white/60 shadow-[0_8px_32px_0_rgba(255,140,0,0.05)] mb-8">
          {!selectedFile ? (
            <div 
              className="border-2 border-dashed border-white/70 hover:border-orange-400 hover:bg-white/40 transition-all text-center cursor-pointer p-8 rounded-2xl group"
              onClick={() => fileInputRef.current?.click()}
            >
              <input type="file" ref={fileInputRef} onChange={handleFileSelect} accept=".pdf,.docx,.txt" className="hidden" />
              <div className="w-16 h-16 bg-orange-100/80 rounded-full flex items-center justify-center mb-4 mx-auto group-hover:scale-110 transition-transform shadow-inner border border-white">
                <UploadCloud className="text-orange-600" size={32} />
              </div>
              <p className="text-gray-800 font-extrabold text-lg">Click to select a document</p>
              <p className="text-gray-600 mt-1 font-medium text-sm">PDF, DOCX, or TXT (Max 20MB)</p>
            </div>
          ) : (
            <div className="flex flex-col md:flex-row items-center justify-between gap-6 bg-white/50 p-6 rounded-2xl border border-white/80">
              <div className="flex items-center gap-4 w-full md:w-auto">
                <div className="w-12 h-12 bg-orange-100 rounded-xl flex items-center justify-center text-orange-600 flex-shrink-0">
                  <File size={24} />
                </div>
                <div className="truncate">
                  <p className="font-bold text-gray-800 truncate">{selectedFile.name}</p>
                  <p className="text-xs text-gray-500 font-medium">{(selectedFile.size / 1024 / 1024).toFixed(2)} MB</p>
                </div>
              </div>

              <div className="flex flex-col md:flex-row items-center gap-4 w-full md:w-auto">
                <select 
                  value={selectedProjectId} 
                  onChange={(e) => setSelectedProjectId(e.target.value)}
                  className="w-full md:w-48 px-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-orange-500 outline-none"
                >
                  <option value="">No Project</option>
                  {projects.map(p => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
                
                <div className="flex gap-2 w-full md:w-auto">
                  <button 
                    onClick={() => { setSelectedFile(null); if (fileInputRef.current) fileInputRef.current.value = ''; }}
                    className="px-4 py-2.5 bg-gray-200 hover:bg-gray-300 text-gray-800 font-bold rounded-xl transition text-sm flex-1 md:flex-none"
                  >
                    Cancel
                  </button>
                  <button 
                    onClick={handleUploadSubmit}
                    disabled={uploading}
                    className="px-6 py-2.5 bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white font-bold rounded-xl shadow-md transition disabled:opacity-50 text-sm flex items-center justify-center gap-2 flex-1 md:flex-none"
                  >
                    {uploading ? <Loader2 className="animate-spin" size={16} /> : <UploadCloud size={16} />}
                    {uploading ? 'Uploading...' : 'Upload'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {uploadError && (
          <div className="bg-red-500/10 text-red-700 p-4 rounded-xl mb-6 border border-red-500/20 font-bold backdrop-blur-md">
            {uploadError}
          </div>
        )}

        <h2 className="text-2xl font-extrabold text-gray-800 mb-5 ml-2">Recent Uploads</h2>
        
        {loading ? (
          <div className="flex justify-center p-12 bg-white/30 backdrop-blur-md rounded-3xl border border-white/50">
            <Loader2 className="animate-spin text-orange-600" size={32} />
          </div>
        ) : documents.length === 0 ? (
          
          <div className="text-center p-12 bg-white/30 backdrop-blur-xl rounded-3xl border border-dashed border-white/60 shadow-sm flex flex-col items-center justify-center min-h-[400px]">
            <div className="w-24 h-24 bg-white/60 rounded-full flex items-center justify-center mb-6 shadow-inner border border-white">
              <FileText size={48} className="text-orange-400 opacity-80" />
            </div>
            <h3 className="text-2xl font-extrabold text-gray-800 mb-2">No Documents Uploaded</h3>
            <p className="text-gray-600 font-medium mb-8 max-w-sm">
              Your AI is ready to learn from your files. Upload a PDF, DOCX, or TXT to get started.
            </p>
            <button 
              onClick={() => emptyStateInputRef.current?.click()}
              className="bg-white text-orange-600 font-bold px-6 py-3 rounded-xl shadow-md hover:bg-orange-50 transition-colors flex items-center gap-2"
            >
              <Upload size={18} /> Upload Your First Document
            </button>
            <input type="file" ref={emptyStateInputRef} onChange={handleFileSelect} accept=".pdf,.docx,.txt" className="hidden" />
          </div>

        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {documents.map((doc) => {
              const projName = getProjectName(doc.project_id);
              return (
              <div 
                key={doc.id} 
                onClick={() => openDocumentDetails(doc.id)}
                className="bg-white/40 backdrop-blur-xl p-6 rounded-3xl shadow-[0_8px_32px_0_rgba(255,140,0,0.1)] border border-white/60 group hover:bg-white/60 hover:-translate-y-1 transition-all duration-300 cursor-pointer flex flex-col h-full"
              >
                <div className="flex justify-between items-start mb-4 gap-2">
                  <div className="flex items-center gap-3 w-full overflow-hidden">
                    <div className="w-12 h-12 bg-orange-100/80 rounded-xl flex items-center justify-center flex-shrink-0 text-orange-600 shadow-inner border border-white/50">
                      <File size={22} />
                    </div>
                    <div className="overflow-hidden w-full">
                      <h3 className="font-bold text-gray-800 text-sm break-words line-clamp-2" title={doc.filename}>
                        {doc.filename}
                      </h3>
                      <span className="text-[10px] text-gray-600 uppercase font-extrabold tracking-wider">{doc.file_type}</span>
                    </div>
                  </div>
                  <button
                    onClick={(e) => openDeleteModal(e, doc.id)}
                    className="text-gray-400 hover:text-red-500 p-1.5 opacity-0 group-hover:opacity-100 transition-opacity bg-white/50 rounded-lg hover:bg-white flex-shrink-0"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>

                {projName && (
                  <div className="mb-3 inline-flex items-center gap-1.5 px-2 py-1 bg-orange-100 text-orange-700 text-[10px] font-bold rounded-md border border-orange-200 w-fit">
                    <FolderKanban size={12} /> {projName}
                  </div>
                )}

                <div className="flex-1 bg-white/50 p-4 rounded-xl border border-white/60 overflow-hidden">
                  <p className="text-[11px] font-extrabold text-orange-600/80 uppercase tracking-wider mb-2">AI Summary</p>
                  <p className="text-xs text-gray-700 line-clamp-3 leading-relaxed font-medium break-words">
                    {doc.summary || "Summary generating or unavailable."}
                  </p>
                </div>
                <div className="mt-4 text-xs text-orange-600 font-bold text-right group-hover:text-orange-700 transition-colors">View details & Chat →</div>
              </div>
            )})}
          </div>
        )}

        {/* Details & Chat Modal (Glass) */}
        {selectedDoc && (
          <div className="fixed inset-0 bg-gray-900/40 backdrop-blur-sm flex items-center justify-center p-4 z-50">
            <div className="bg-white/80 backdrop-blur-2xl rounded-3xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden border border-white animate-in fade-in zoom-in duration-200">
              
              <div className="flex justify-between items-start p-6 border-b border-white/50 bg-white/40 flex-shrink-0">
                <div className="flex items-center gap-4 w-full overflow-hidden pr-4">
                  <div className="w-12 h-12 bg-gradient-to-tr from-orange-500 to-amber-400 rounded-xl flex items-center justify-center shadow-md flex-shrink-0">
                    <File className="text-white" size={24} />
                  </div>
                  <div className="overflow-hidden w-full">
                    <h2 className="text-xl font-extrabold text-gray-800 break-words" title={selectedDoc.filename}>{selectedDoc.filename}</h2>
                    <p className="text-xs text-orange-600 uppercase font-bold tracking-wider mt-1">{selectedDoc.file_type} Document</p>
                  </div>
                </div>
                <button onClick={() => setSelectedDoc(null)} className="text-gray-500 hover:text-gray-800 p-2 rounded-full hover:bg-white/60 transition flex-shrink-0">
                  <X size={24} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto custom-scrollbar flex flex-col">
                
                {/* NAYA: TABS HEADER */}
                <div className="flex border-b border-white/50 bg-white/20 px-6 pt-4 gap-6">
                  <button 
                    onClick={() => setActiveTab('details')}
                    className={`pb-3 font-bold text-sm flex items-center gap-2 transition-colors border-b-2 ${activeTab === 'details' ? 'border-orange-500 text-orange-600' : 'border-transparent text-gray-500 hover:text-gray-800'}`}
                  >
                    <AlignLeft size={16} /> Summary & Chat
                  </button>
                  <button 
                    onClick={() => setActiveTab('graph')}
                    className={`pb-3 font-bold text-sm flex items-center gap-2 transition-colors border-b-2 ${activeTab === 'graph' ? 'border-orange-500 text-orange-600' : 'border-transparent text-gray-500 hover:text-gray-800'}`}
                  >
                    <Network size={16} /> Knowledge Graph
                  </button>
                </div>

                {/* TAB CONTENT: Details & Chat */}
                {activeTab === 'details' && (
                  <>
                    <div className="p-6 space-y-4 border-b border-white/50 bg-white/20">
                      <div className="flex gap-4">
                        <div className="flex items-center gap-2 text-gray-700 bg-white/60 px-3 py-1.5 rounded-lg border border-white/80 text-xs font-bold shadow-sm">
                          <Calendar size={14} className="text-orange-500" />
                          <span>{new Date(selectedDoc.created_at).toLocaleDateString('en-IN', { dateStyle: 'medium' })}</span>
                        </div>
                        <div className="flex items-center gap-2 text-gray-700 bg-white/60 px-3 py-1.5 rounded-lg border border-white/80 text-xs font-bold shadow-sm">
                          <Layers size={14} className="text-orange-500" />
                          <span>{selectedDoc.chunks_count || 0} Chunks</span>
                        </div>
                      </div>

                      <div>
                        <h3 className="text-xs font-extrabold text-gray-600 uppercase tracking-wider mb-2">Full AI Summary</h3>
                        <div className="bg-orange-50/60 border border-orange-100 p-4 rounded-xl max-h-40 overflow-y-auto custom-scrollbar">
                          <p className="text-gray-800 whitespace-pre-wrap leading-relaxed text-xs font-medium">
                            {selectedDoc.summary || "No summary generated."}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="flex-1 p-6 flex flex-col bg-white/30 min-h-[300px]">
                      <h3 className="text-sm font-extrabold text-gray-800 mb-4 flex items-center gap-2">
                        <MessageSquare size={18} className="text-orange-500" /> Ask this document
                      </h3>
                      
                      <div className="flex-1 overflow-y-auto space-y-4 mb-4 custom-scrollbar">
                        {docMessages.length === 0 && (
                          <div className="text-center text-gray-500 text-xs mt-8 font-medium">
                            Ask a question based on this file's content.
                          </div>
                        )}
                        
                        {docMessages.map((msg, idx) => (
                          <div key={idx} className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                            {msg.role === 'assistant' && (
                              <div className="w-7 h-7 rounded-full bg-orange-500 flex items-center justify-center flex-shrink-0 shadow-sm mt-0.5">
                                <FileText size={14} className="text-white" />
                              </div>
                            )}
                            <div className={`max-w-[85%] p-3 rounded-xl text-sm ${
                                msg.role === 'user' ? 'bg-gray-800 text-white rounded-tr-sm' : 'bg-white border border-gray-200 text-gray-800 rounded-tl-sm shadow-sm'
                              }`}
                            >
                              {msg.role === 'user' ? (
                                <div>{msg.content}</div>
                              ) : (
                                <div className="prose prose-xs max-w-none prose-p:leading-relaxed">
                                  <ReactMarkdown>{msg.content}</ReactMarkdown>
                                </div>
                              )}
                            </div>
                          </div>
                        ))}
                        {docChatLoading && (
                          <div className="flex gap-3 justify-start">
                            <div className="w-7 h-7 rounded-full bg-orange-500 flex items-center justify-center flex-shrink-0 shadow-sm mt-0.5">
                              <FileText size={14} className="text-white" />
                            </div>
                            <div className="bg-white border border-gray-200 p-3 rounded-xl rounded-tl-sm shadow-sm flex items-center gap-2">
                              <Loader2 className="animate-spin text-orange-500" size={16} />
                              <span className="text-xs text-gray-500 font-medium">Reading...</span>
                            </div>
                          </div>
                        )}
                        <div ref={docChatEndRef} />
                      </div>

                      <form onSubmit={handleDocChat} className="flex gap-2">
                        <input
                          type="text"
                          value={docChatInput}
                          onChange={(e) => setDocChatInput(e.target.value)}
                          placeholder="Ask something..."
                          className="flex-1 px-4 py-2.5 bg-white border border-white/80 rounded-xl focus:ring-2 focus:ring-orange-500 outline-none text-sm font-medium shadow-sm"
                        />
                        <button type="submit" disabled={docChatLoading || !docChatInput.trim()} className="bg-orange-500 hover:bg-orange-600 text-white p-2.5 rounded-xl shadow-md transition disabled:opacity-50 flex-shrink-0">
                          <Send size={18} />
                        </button>
                      </form>
                    </div>
                  </>
                )}

                {/* TAB CONTENT: Knowledge Graph */}
                {activeTab === 'graph' && (
                  <div className="flex-1 p-6 bg-white/30 min-h-[500px]">
                     <DocumentTreeGraph documentId={selectedDoc.id} />
                  </div>
                )}

              </div>

              <div className="p-4 border-t border-white/50 bg-white/40 flex justify-end flex-shrink-0">
                <button onClick={() => setSelectedDoc(null)} className="px-6 py-2 bg-gray-900 hover:bg-gray-800 text-white font-bold rounded-xl transition shadow-md text-sm">
                  Close
                </button>
              </div>
            </div>
          </div>
        )}

        <ConfirmModal
          isOpen={deleteModalOpen}
          title="Delete Document?"
          message="This document will be permanently deleted. The AI will no longer be able to answer questions from this file."
          confirmText="Yes, Delete"
          onConfirm={confirmDelete}
          onCancel={() => setDeleteModalOpen(false)}
        />
      </div>
    </div>
  );
}