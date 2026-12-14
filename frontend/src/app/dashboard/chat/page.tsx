'use client';

import { useState, useEffect, useRef } from 'react';
import { api } from '@/lib/api';
import { Send, Bot, User, Loader2, Plus, Mic, MicOff, MessageSquare, Trash2, Download, Sparkles, Lightbulb } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import ConfirmModal from '@/components/ui/ConfirmModal'; // Naya Import

type Message = {
  role: 'user' | 'assistant';
  content: string;
  savedMemory?: boolean;
};

type Session = {
  id: string;
  title: string;
  created_at: string;
};

export default function ChatPage() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [sessions, setSessions] = useState<Session[]>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Voice Input States
  const [isListening, setIsListening] = useState(false);
  const [recognition, setRecognition] = useState<any>(null);

  // Suggestions State
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);

  // Delete Modal State
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [sessionToDelete, setSessionToDelete] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (SpeechRecognition) {
        const recog = new SpeechRecognition();
        recog.continuous = false;
        recog.interimResults = false;
        recog.lang = 'en-IN'; 

        recog.onresult = (event: any) => {
          const transcript = event.results[0][0].transcript;
          setIsListening(false);
          submitMessage(transcript);
        };
        recog.onerror = () => setIsListening(false);
        recog.onend = () => setIsListening(false);
        setRecognition(recog);
      }
    }
  }, []);

  const toggleListening = () => {
    if (!recognition) return alert('Browser does not support Speech Recognition.');
    if (isListening) {
      recognition.stop();
      setIsListening(false);
    } else {
      setInput('');
      recognition.start();
      setIsListening(true);
    }
  };

  const scrollToBottom = () => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  useEffect(() => { scrollToBottom(); }, [messages, loading]);
  
  useEffect(() => { 
    fetchSessions(); 
  }, []);

  useEffect(() => {
    const fetchSuggestions = async () => {
      setLoadingSuggestions(true);
      try {
        const res = await api.get('/api/chat/suggestions');
        setSuggestions(res.data.suggestions);
      } catch (error) {
        console.error('Failed to load suggestions', error);
      } finally {
        setLoadingSuggestions(false);
      }
    };
    fetchSuggestions();
  }, []);

  const fetchSessions = async () => {
    try {
      const res = await api.get('/api/chat/sessions');
      setSessions(res.data);
    } catch (error) { console.error(error); }
  };

  const loadSession = async (id: string) => {
    setLoading(true);
    try {
      const res = await api.get(`/api/chat/sessions/${id}`);
      setSessionId(res.data.id);
      setMessages(res.data.messages.map((m: any) => ({ role: m.role, content: m.content })));
    } catch (error) { console.error(error); } finally { setLoading(false); }
  };

  const startNewChat = () => {
    setSessionId(null);
    setMessages([]);
  };

  // Delete ke liye modal open karne ka function
  const openDeleteModal = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    setSessionToDelete(id);
    setDeleteModalOpen(true);
  };

  // Actual Delete function
  const confirmDelete = async () => {
    if (!sessionToDelete) return;
    try {
      await api.delete(`/api/chat/sessions/${sessionToDelete}`);
      setSessions(sessions.filter(s => s.id !== sessionToDelete));
      if (sessionId === sessionToDelete) startNewChat();
    } catch (error) { 
      alert('Failed to delete chat.'); 
    } finally {
      setDeleteModalOpen(false);
      setSessionToDelete(null);
    }
  };

  const exportChat = () => {
    if (messages.length === 0) return;
    let content = `Chat Export - ${new Date().toLocaleString()}\n=========================================\n\n`;
    messages.forEach((msg) => {
      content += `[${msg.role === 'user' ? 'YOU' : 'AI ASSISTANT'}]:\n${msg.content}\n\n`;
    });
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `chat-export-${new Date().toISOString().slice(0, 10)}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const submitMessage = async (userMessage: string) => {
    if (!userMessage.trim() || loading) return;
    setMessages((prev) => [...prev, { role: 'user', content: userMessage }]);
    setLoading(true);

    try {
      const res = await api.post('/api/chat', { message: userMessage, session_id: sessionId });
      if (!sessionId) { setSessionId(res.data.session_id); fetchSessions(); }
      setMessages((prev) => [...prev, { role: 'assistant', content: res.data.reply, savedMemory: !!res.data.saved_memory }]);
    } catch (error) {
      setMessages((prev) => [...prev, { role: 'assistant', content: 'Sorry, I encountered an error. Please try again.' }]);
    } finally { setLoading(false); }
  };

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    const userMessage = input.trim();
    setInput('');
    submitMessage(userMessage);
  };

  const handleSuggestionClick = (text: string) => {
    submitMessage(text);
  };

  return (
    <div 
      className="min-h-screen w-full bg-cover bg-center bg-fixed p-4 md:p-6 relative flex justify-center items-center"
      style={{ backgroundImage: "url('/bg-orange.jpg')" }}
    >
      <div className="absolute inset-0 bg-white/10 backdrop-blur-[2px]"></div>

      <div className="relative z-10 w-full max-w-7xl h-[calc(100vh-3rem)] flex bg-white/30 backdrop-blur-2xl rounded-[2rem] shadow-[0_8px_32px_0_rgba(255,140,0,0.15)] border border-white/60 overflow-hidden">
        
        {/* Inner Sidebar (Chat History) */}
        <div className="w-72 bg-white/20 border-r border-white/40 flex flex-col h-full hidden md:flex backdrop-blur-md">
          <div className="p-5 border-b border-white/40">
            <button onClick={startNewChat} className="w-full bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white py-3 rounded-xl font-bold transition-all shadow-md shadow-orange-500/20 flex items-center justify-center gap-2 group">
              <Plus size={18} className="group-hover:rotate-90 transition-transform" /> New Chat
            </button>
          </div>
          
          <div className="flex-1 overflow-y-auto p-4 space-y-2 custom-scrollbar">
            <p className="text-[11px] font-extrabold text-gray-600 uppercase tracking-widest mb-3 px-2">Recent Chats</p>
            {sessions.map((session) => (
              <div key={session.id} onClick={() => loadSession(session.id)}
                className={`w-full text-left px-4 py-3 rounded-xl text-sm transition-all flex items-center justify-between group cursor-pointer border ${
                  sessionId === session.id 
                    ? 'bg-white/70 border-white shadow-sm text-orange-600 font-bold' 
                    : 'text-gray-700 border-transparent hover:bg-white/40 hover:border-white/50 font-medium'
                }`}
              >
                <div className="flex items-center gap-3 truncate">
                  <MessageSquare size={16} className={sessionId === session.id ? 'text-orange-500' : 'text-gray-500'} />
                  <span className="truncate">{session.title || 'Untitled Chat'}</span>
                </div>
                {/* Yahan NAYA Modal trigger lagaya hai */}
                <button onClick={(e) => openDeleteModal(e, session.id)} className="text-gray-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity p-1">
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Main Chat Area */}
        <div className="flex-1 flex flex-col h-full bg-white/10 relative">
          
          {/* Header */}
          <div className="px-6 py-4 border-b border-white/40 flex justify-between items-center bg-white/20 backdrop-blur-sm z-10">
            <div>
              <h2 className="text-xl font-extrabold flex items-center gap-2 text-gray-800">
                <div className="p-1.5 bg-orange-100 rounded-lg">
                  <Bot className="text-orange-600" size={20} />
                </div>
                AI Assistant
              </h2>
              <p className="text-xs text-gray-600 font-medium mt-1 ml-1">Ask me anything about your memories or documents.</p>
            </div>
            
            {messages.length > 0 && (
              <button onClick={exportChat} className="flex items-center gap-2 px-4 py-2 text-sm font-bold text-gray-700 bg-white/50 border border-white/60 rounded-xl hover:bg-white/80 transition shadow-sm">
                <Download size={16} /> Export
              </button>
            )}
          </div>

          {/* Messages Area */}
          <div className="flex-1 p-6 overflow-y-auto space-y-6 custom-scrollbar relative">
            {messages.length === 0 && (
              <div className="h-full flex flex-col items-center justify-center mt-10">
                <div className="w-20 h-20 bg-white/50 backdrop-blur-md rounded-full flex items-center justify-center mb-6 shadow-sm border border-white/60">
                  <Sparkles size={36} className="text-orange-500 opacity-80" />
                </div>
                <p className="text-gray-800 font-extrabold text-2xl tracking-tight">How can I help you today?</p>
                
                {/* SUGGESTIONS UI */}
                <div className="mt-8 w-full max-w-2xl">
                  <p className="text-sm font-bold text-gray-600 mb-4 flex items-center justify-center gap-2">
                    <Lightbulb size={16} className="text-orange-500" /> Try asking these:
                  </p>
                  {loadingSuggestions ? (
                    <div className="flex justify-center"><Loader2 className="animate-spin text-orange-500" size={24} /></div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      {suggestions.map((suggestion, idx) => (
                        <button
                          key={idx}
                          onClick={() => handleSuggestionClick(suggestion)}
                          className="bg-white/50 backdrop-blur-md border border-white/70 hover:bg-white/80 p-4 rounded-2xl text-sm font-medium text-gray-800 text-left transition-all hover:-translate-y-1 shadow-sm hover:shadow-md"
                        >
                          "{suggestion}"
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {messages.map((msg, idx) => (
              <div key={idx} className={`flex gap-4 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                {msg.role === 'assistant' && (
                  <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-orange-500 to-amber-400 flex items-center justify-center flex-shrink-0 shadow-md mt-1">
                    <Bot size={18} className="text-white" />
                  </div>
                )}

                <div className={`max-w-[75%] p-4 rounded-2xl shadow-sm ${
                    msg.role === 'user'
                      ? 'bg-gradient-to-r from-orange-500 to-amber-500 text-white rounded-tr-sm shadow-orange-500/20'
                      : 'bg-white/70 backdrop-blur-md border border-white/80 text-gray-800 rounded-tl-sm'
                  }`}
                >
                  {msg.role === 'user' ? (
                    <div className="whitespace-pre-wrap text-[15px] font-medium leading-relaxed">{msg.content}</div>
                  ) : (
                    <div>
                      <div className="prose prose-sm max-w-none prose-p:leading-relaxed prose-pre:bg-gray-800 prose-pre:text-white">
                        <ReactMarkdown>{msg.content}</ReactMarkdown>
                      </div>
                      {msg.savedMemory && (
                        <div className="mt-3 text-xs text-orange-700 bg-orange-100 border border-orange-200 px-3 py-1.5 rounded-lg inline-flex items-center gap-1.5 font-bold">
                          <span>🧠 Auto-saved to Memory</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {msg.role === 'user' && (
                  <div className="w-9 h-9 rounded-full bg-white/60 border border-white/80 flex items-center justify-center flex-shrink-0 shadow-sm mt-1">
                    <User size={18} className="text-gray-600" />
                  </div>
                )}
              </div>
            ))}
            
            {loading && (
              <div className="flex gap-4 justify-start">
                <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-orange-500 to-amber-400 flex items-center justify-center shadow-md mt-1">
                  <Bot size={18} className="text-white" />
                </div>
                <div className="bg-white/70 backdrop-blur-md border border-white/80 p-4 rounded-2xl rounded-tl-sm shadow-sm flex items-center gap-3">
                  <Loader2 className="animate-spin text-orange-500" size={18} />
                  <span className="text-sm font-bold text-gray-600">Thinking...</span>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input Area */}
          <div className="p-5 bg-white/20 backdrop-blur-md border-t border-white/40">
            <form onSubmit={handleSend} className="flex gap-3 items-end max-w-4xl mx-auto">
              <button type="button" onClick={toggleListening}
                className={`p-3.5 rounded-xl transition flex-shrink-0 border shadow-sm ${
                  isListening 
                    ? 'bg-red-500 border-red-600 text-white animate-pulse' 
                    : 'bg-white/60 border-white/80 text-gray-600 hover:bg-white/90'
                }`}
                title={isListening ? "Stop listening" : "Start voice input"}
              >
                {isListening ? <MicOff size={20} /> : <Mic size={20} />}
              </button>

              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(e); } }}
                placeholder={isListening ? "Listening..." : "Type a message..."}
                className="flex-1 px-5 py-3.5 bg-white/60 border border-white/80 rounded-xl focus:ring-2 focus:ring-orange-500 focus:bg-white outline-none resize-none h-[52px] max-h-32 text-[15px] font-medium text-gray-800 placeholder-gray-500 transition-colors shadow-sm"
                rows={1}
              />
              
              <button type="submit" disabled={loading || !input.trim()}
                className="bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white p-3.5 rounded-xl shadow-lg shadow-orange-500/30 transition disabled:opacity-50 disabled:bg-gray-300 flex-shrink-0 group"
              >
                <Send size={20} className="group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
              </button>
            </form>
          </div>

        </div>
      </div>

      {/* NAYA: Confirm Delete Modal */}
      <ConfirmModal
        isOpen={deleteModalOpen}
        title="Delete Chat History?"
        message="This conversation will be permanently deleted. You won't be able to recover it."
        confirmText="Yes, Delete Chat"
        onConfirm={confirmDelete}
        onCancel={() => setDeleteModalOpen(false)}
      />
    </div>
  );
}