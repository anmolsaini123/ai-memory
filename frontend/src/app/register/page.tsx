'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import Link from 'next/link';
import { Mail, Lock, User, Loader2, ArrowRight } from 'lucide-react';

export default function RegisterPage() {
    const router = useRouter();
    const [fullName, setFullName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const handleRegister = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setLoading(true);

        try {
            const res = await api.post('/api/auth/register', {
                full_name: fullName,
                email: email,
                password: password,
            });

            // Naya token save karne se pehle purana saaf karo
            localStorage.removeItem('token');
            localStorage.removeItem('user');

            localStorage.setItem('token', res.data.access_token);
            localStorage.setItem('user', JSON.stringify(res.data.user));

            router.push('/dashboard');
        } catch (err: any) {
            setError(err.response?.data?.detail || 'Registration failed. Try a different email.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div 
            className="min-h-screen w-full flex items-center justify-center bg-cover bg-center bg-no-repeat relative p-4"
            style={{ backgroundImage: "url('/bg-orange.jpg')" }}
        >
            {/* Background Overlay */}
            <div className="absolute inset-0 bg-white/10 backdrop-blur-[2px]"></div>

            {/* Glassmorphism Register Card */}
            <div className="relative z-10 w-full max-w-[420px] p-8 md:p-10 rounded-[2rem] bg-white/30 backdrop-blur-xl border border-white/60 shadow-[0_8px_32px_0_rgba(255,140,0,0.15)]">
                
                <div className="text-center mb-8">
                    <div className="w-14 h-14 bg-gradient-to-tr from-orange-500 to-amber-400 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg shadow-orange-500/30">
                        <User className="text-white" size={28} />
                    </div>
                    <h1 className="text-3xl font-extrabold text-gray-800 tracking-tight">Create Account</h1>
                    <p className="text-gray-600 mt-2 font-medium text-sm">Join to start your AI Memory.</p>
                </div>

                {error && (
                    <div className="bg-red-500/10 text-red-700 p-3 rounded-xl mb-6 text-sm font-semibold border border-red-500/20 text-center backdrop-blur-md">
                        {error}
                    </div>
                )}

                <form onSubmit={handleRegister} className="space-y-5">
                    <div>
                        <label className="block text-sm font-bold text-gray-700 mb-2 ml-1">Full Name</label>
                        <div className="relative">
                            <User className="absolute left-4 top-3.5 text-gray-500" size={20} />
                            <input
                                type="text"
                                value={fullName}
                                onChange={(e) => setFullName(e.target.value)}
                                className="w-full pl-12 pr-4 py-3 bg-white/50 border border-white/80 rounded-xl focus:ring-2 focus:ring-orange-500 focus:bg-white/80 outline-none transition-all text-gray-800 font-medium placeholder-gray-500"
                                placeholder="John Doe"
                                required
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block text-sm font-bold text-gray-700 mb-2 ml-1">Email Address</label>
                        <div className="relative">
                            <Mail className="absolute left-4 top-3.5 text-gray-500" size={20} />
                            <input
                                type="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                className="w-full pl-12 pr-4 py-3 bg-white/50 border border-white/80 rounded-xl focus:ring-2 focus:ring-orange-500 focus:bg-white/80 outline-none transition-all text-gray-800 font-medium placeholder-gray-500"
                                placeholder="you@example.com"
                                required
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block text-sm font-bold text-gray-700 mb-2 ml-1">Password</label>
                        <div className="relative">
                            <Lock className="absolute left-4 top-3.5 text-gray-500" size={20} />
                            <input
                                type="password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                className="w-full pl-12 pr-4 py-3 bg-white/50 border border-white/80 rounded-xl focus:ring-2 focus:ring-orange-500 focus:bg-white/80 outline-none transition-all text-gray-800 font-medium placeholder-gray-500"
                                placeholder="Min 8 characters"
                                required
                                minLength={8}
                            />
                        </div>
                    </div>

                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white font-bold py-3.5 rounded-xl transition-all shadow-lg shadow-orange-500/30 disabled:opacity-70 flex justify-center items-center gap-2 mt-4 group"
                    >
                        {loading ? <Loader2 className="animate-spin" size={20} /> : (
                            <>
                                Sign Up <ArrowRight size={18} className="group-hover:translate-x-1 transition-transform" />
                            </>
                        )}
                    </button>
                </form>

                <p className="text-center text-sm text-gray-700 mt-8 font-medium">
                    Already have an account? <Link href="/login" className="text-orange-600 font-bold hover:text-orange-700 hover:underline transition-colors">Login</Link>
                </p>
            </div>
        </div>
    );
}