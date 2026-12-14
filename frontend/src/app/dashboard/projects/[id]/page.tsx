'use client';

import { useState, useEffect, useRef, Suspense } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { ArrowLeft, FolderKanban, Loader2, FileText, BrainCircuit, Send, Bot, User } from 'lucide-react';
import ReactMarkdown from 'react-markdown';

// Main Component
function ProjectDetailContent() {
  const params = useParams();
  const router = useRouter();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Chat State
  const [messages, setMessages] = useState<{role: 'user'|'assistant', content: string}[]>([]);
  const [input, setInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fetchDetails = async () => {
      try {
        const res = await api.get(`/api/projects/${params.id}/details`);
        setData(res.data);
      } catch (error) {
        console.error(error);
        router.push('/dashboard/projects');
      } finally {
        setLoading(false);
      }
    };
    fetchDetails();
  }, [params.id, router]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, chatLoading]);

  const handleChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || chatLoading) return;

    const userMsg = input.trim();
    setInput('');
    setMessages(prev => [...prev, { role: 'user', content: userMsg }]);
    setChatLoading(true);

    try {
      const res = await api.post('/api/chat/project', {
        project_id: params.id,
        message: userMsg
      });
      setMessages(prev => [...prev, { role: 'assistant', content: res.data.reply }]);
    } catch (error) {
      console.error(error);
      setMessages(prev => [...prev, { role: 'assistant', content: 'Sorry, I could not process that request.' }]);
    } finally {
      setChatLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-cover bg-center" style={{ backgroundImage: "url('/bg-orange.jpg')" }}>
        <Loader2 className="animate-spin text-orange-600" size={40} />
      </div>
    );
  }

  if (!data) return null;

  return (
    <div className="min-h-screen w-full bg-cover bg-center bg-fixed p-4 md:p-8 relative" style={{ backgroundImage: "url('/bg-orange.jpg')" }}>
      <div className="absolute inset-0 bg-white/10 backdrop-blur-[2px]"></div>
      
      <div className="max-w-6xl mx-auto relative z-10">
        <button onClick={() => router.push('/dashboard/projects')} className="mb-6 flex items-center gap-2 text-gray-700 hover:text-orange-600 font-bold bg-white/50 px-4 py-2 rounded-xl backdrop-blur-md transition shadow-sm">
          <ArrowLeft size={18} /> Back to Projects
        </button>

        {/* Project Header */}
        <div className="bg-white/40 backdrop-blur-lg border border-white/60 p-8 rounded-3xl shadow-[0_8px_32px_0_rgba(255,140,0,0.1)] mb-6">
          <div className="flex items-center gap-4 mb-2">
            <div className="w-16 h-16 bg-orange-100 rounded-2xl flex items-center justify-center text-orange-600 shadow-inner">
              <FolderKanban size={32} />
            </div>
            <div>
              <h1 className="text-3xl font-extrabold text-gray-800">{data.project.name}</h1>
              <p className="text-gray-600 font-medium mt-1">{data.project.description || "No description"}</p>
            </div>
          </div>
        </div>
        
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          {/* Documents Section */}
          <div className="bg-white/40 backdrop-blur-xl p-6 rounded-3xl border border-white/60 shadow-sm">
            <h2 className="text-lg font-extrabold text-gray-800 flex items-center gap-2 mb-4">
               <FileText size={20} className="text-orange-500" /> Linked Documents
            </h2>
            {data.documents.length === 0 ? (
               <p className="text-gray-500 text-sm font-medium">No documents linked yet.</p>
            ) : (
               <div className="space-y-3 max-h-40 overflow-y-auto custom-scrollbar pr-2">
                 {data.documents.map((doc: any) => (
                   <div key={doc.id} className="bg-white/50 p-3 rounded-xl border border-white/50 flex items-center gap-3">
                     <FileText size={16} className="text-orange-500 flex-shrink-0" />
                     <span className="text-sm font-bold text-gray-800 truncate">{doc.filename}</span>
                   </div>
                 ))}
               </div>
            )}
          </div>

          {/* Memories Section */}
          <div className="bg-white/40 backdrop-blur-xl p-6 rounded-3xl border border-white/60 shadow-sm">
            <h2 className="text-lg font-extrabold text-gray-800 flex items-center gap-2 mb-4">
               <BrainCircuit size={20} className="text-orange-500" /> Linked Memories
            </h2>
            {data.memories.length === 0 ? (
               <p className="text-gray-500 text-sm font-medium">No memories linked yet.</p>
            ) : (
               <div className="space-y-3 max-h-40 overflow-y-auto custom-scrollbar pr-2">
                 {data.memories.map((mem: any) => (
                   <div key={mem.id} className="bg-white/50 p-3 rounded-xl border border-white/50 flex items-start gap-3">
                     <BrainCircuit size={16} className="text-orange-500 mt-1 flex-shrink-0" />
                     <span className="text-sm font-medium text-gray-800 line-clamp-2">{mem.content}</span>
                   </div>
                 ))}
               </div>
            )}
          </div>
        </div>

        {/* Project Chat Section */}
        <div className="bg-white/40 backdrop-blur-xl p-6 rounded-3xl border border-white/60 shadow-sm h-[500px] flex flex-col">
          <h2 className="text-lg font-extrabold text-gray-800 flex items-center gap-2 mb-4 flex-shrink-0">
            <Bot size={20} className="text-orange-500" /> Chat with this Project
          </h2>
          
          <div className="flex-1 overflow-y-auto custom-scrollbar space-y-4 mb-4 pr-2">
            {messages.length === 0 && (
              <div className="text-center text-gray-500 mt-10">
                <p className="text-sm font-medium">Ask anything based on the documents and memories linked to this project.</p>
                <p className="text-xs mt-2 opacity-70">AI will strictly use this project's data to answer.</p>
              </div>
            )}
            
            {messages.map((msg, idx) => (
              <div key={idx} className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                {msg.role === 'assistant' && (
                  <div className="w-8 h-8 rounded-full bg-orange-500 flex items-center justify-center flex-shrink-0 shadow-sm mt-0.5">
                    <Bot size={16} className="text-white" />
                  </div>
                )}
                <div className={`max-w-[80%] p-3 rounded-xl text-sm ${
                    msg.role === 'user'
                      ? 'bg-gray-800 text-white rounded-tr-sm'
                      : 'bg-white border border-gray-200 text-gray-800 rounded-tl-sm shadow-sm'
                  }`}
                >
                  {msg.role === 'user' ? (
                    <div>{msg.content}</div>
                  ) : (
                    <div className="prose prose-sm max-w-none prose-p:leading-relaxed">
                      <ReactMarkdown>{msg.content}</ReactMarkdown>
                    </div>
                  )}
                </div>
                {msg.role === 'user' && (
                  <div className="w-8 h-8 rounded-full bg-white/60 border border-white/80 flex items-center justify-center flex-shrink-0 shadow-sm mt-0.5">
                    <User size={16} className="text-gray-600" />
                  </div>
                )}
              </div>
            ))}
            {chatLoading && (
              <div className="flex gap-3 justify-start">
                <div className="w-8 h-8 rounded-full bg-orange-500 flex items-center justify-center flex-shrink-0 shadow-sm mt-0.5">
                  <Bot size={16} className="text-white" />
                </div>
                <div className="bg-white border border-gray-200 p-3 rounded-xl rounded-tl-sm shadow-sm flex items-center gap-2">
                  <Loader2 className="animate-spin text-orange-500" size={16} />
                  <span className="text-xs text-gray-500 font-medium">Searching project data...</span>
                </div>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          <form onSubmit={handleChat} className="flex gap-2 flex-shrink-0">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about this project..."
              className="flex-1 px-4 py-3 bg-white/70 border border-white/80 rounded-xl focus:ring-2 focus:ring-orange-500 outline-none text-sm font-medium shadow-sm"
            />
            <button
              type="submit"
              disabled={chatLoading || !input.trim()}
              className="bg-orange-500 hover:bg-orange-600 text-white p-3 rounded-xl shadow-md transition disabled:opacity-50 flex-shrink-0"
            >
              <Send size={18} />
            </button>
          </form>
        </div>

      </div>
    </div>
  );
}

// Wrapper with Suspense
export default function ProjectDetailPage() {
  return (
    <Suspense fallback={
      <div className="flex h-screen items-center justify-center bg-cover bg-center" style={{ backgroundImage: "url('/bg-orange.jpg')" }}>
        <Loader2 className="animate-spin text-orange-600" size={40} />
      </div>
    }>
      <ProjectDetailContent />
    </Suspense>
  );
}