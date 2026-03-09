import React, { useState, useRef, useEffect } from 'react';
import { GoogleGenAI, Type } from "@google/genai";
import { 
  Sparkles, 
  BookOpen, 
  Gamepad2, 
  Palette, 
  Search, 
  Copy, 
  Check, 
  Loader2, 
  Download,
  BrainCircuit,
  Rocket,
  Lightbulb,
  History,
  Trash2,
  FileText,
  Languages,
  ShieldCheck,
  CreditCard,
  X,
  Image as ImageIcon,
  ExternalLink,
  Globe,
  Info
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useReactToPrint } from 'react-to-print';

interface ContentPackage {
  id: string;
  theme: string;
  language: string;
  title: string;
  educationalContent: string;
  activities: string[];
  designInstructions: string;
  seoTags: string[];
  timestamp: number;
  visualPrompt?: string;
  generatedImageUrl?: string;
}

interface User {
  id: number;
  email: string;
  full_name: string;
  plan: 'free' | 'pro';
  generations_today: number;
}

const LANGUAGES = [
  { code: 'en', name: 'English', flag: '🇺🇸' },
  { code: 'bs', name: 'Bosanski', flag: '🇧🇦' },
  { code: 'de', name: 'Deutsch', flag: '🇩🇪' },
  { code: 'fr', name: 'Français', flag: '🇫🇷' },
  { code: 'es', name: 'Español', flag: '🇪🇸' },
];

// Separate component for printing to ensure clean PDF layout
const PrintableContent = React.forwardRef<HTMLDivElement, { content: ContentPackage }>((props, ref) => {
  const { content } = props;
  return (
    <div ref={ref} className="p-12 bg-white text-black font-serif print:p-8 hidden print:block">
      <div className="max-w-4xl mx-auto border-4 border-black p-8">
        <div className="text-center mb-12 border-b-4 border-black pb-8">
          <h1 className="text-4xl font-black uppercase tracking-tighter mb-2">{content.title}</h1>
          <p className="text-sm font-bold tracking-widest uppercase opacity-60">STEM & AI Learning Guide • Ages 8-12</p>
        </div>

        {content.generatedImageUrl && (
          <div className="mb-12 flex justify-center">
            <img 
              src={content.generatedImageUrl} 
              alt="Visual Guide" 
              className="max-w-full h-auto border-2 border-black rounded-lg shadow-lg"
              referrerPolicy="no-referrer"
            />
          </div>
        )}

        <div className="mb-12">
          <h2 className="text-2xl font-bold uppercase mb-4 flex items-center gap-2">
            <BookOpen className="w-6 h-6" /> The Big Idea
          </h2>
          <div className="text-lg leading-relaxed text-justify whitespace-pre-wrap border-l-4 border-gray-200 pl-6 italic">
            {content.educationalContent}
          </div>
        </div>

        <div className="mb-12">
          <h2 className="text-2xl font-bold uppercase mb-6 flex items-center gap-2">
            <Gamepad2 className="w-6 h-6" /> Mission Briefing: Activities
          </h2>
          <div className="grid grid-cols-1 gap-6">
            {content.activities.map((activity, idx) => (
              <div key={idx} className="border-2 border-black p-6 rounded-lg">
                <span className="font-black text-xl mr-2">#{idx + 1}</span>
                <span className="text-lg font-medium">{activity}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-20 pt-8 border-t-2 border-dashed border-gray-300 flex justify-between items-end">
          <div>
            <p className="text-xs font-bold uppercase text-gray-400">Created with STEM & AI Kid-Content Creator</p>
            <p className="text-xs text-gray-300">Topic: {content.theme} • Language: {content.language}</p>
            <p className="text-[10px] text-gray-400 mt-1">Owned by HaliTrend</p>
          </div>
          <div className="w-24 h-24 border-2 border-black flex items-center justify-center text-[8px] font-bold text-center p-2 uppercase">
            Teacher Approved
          </div>
        </div>
      </div>
    </div>
  );
});

const Modal = ({ isOpen, onClose, title, children }: { isOpen: boolean, onClose: () => void, title: string, children: React.ReactNode }) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-white rounded-3xl w-full max-w-2xl max-h-[80vh] overflow-hidden flex flex-col shadow-2xl"
      >
        <div className="p-6 border-b flex justify-between items-center bg-gray-50">
          <h3 className="text-xl font-black uppercase tracking-tight">{title}</h3>
          <button onClick={onClose} className="p-2 hover:bg-gray-200 rounded-full transition-colors">
            <X className="w-6 h-6" />
          </button>
        </div>
        <div className="p-8 overflow-y-auto text-gray-600 leading-relaxed">
          {children}
        </div>
      </motion.div>
    </div>
  );
};

export default function App() {
  const [theme, setTheme] = useState('');
  const [language, setLanguage] = useState('en');
  const [loading, setLoading] = useState(false);
  const [imageLoading, setImageLoading] = useState(false);
  const [result, setResult] = useState<ContentPackage | null>(null);
  const [history, setHistory] = useState<ContentPackage[]>([]);
  const [copiedSection, setCopiedSection] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  
  // Auth & User State
  const [user, setUser] = useState<User | null>(null);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [authData, setAuthData] = useState({ email: '', password: '', fullName: '', agree: false });
  const [generationsLeft, setGenerationsLeft] = useState(3);

  // Admin State
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminUsers, setAdminUsers] = useState<any[]>([]);

  // Newsletter State
  const [newsletter, setNewsletter] = useState<string | null>(null);

  // Modal States
  const [activeModal, setActiveModal] = useState<'sub' | 'privacy' | 'terms' | 'auth' | 'admin' | 'newsletter' | 'payment' | null>(null);
  const [showLegalInAuth, setShowLegalInAuth] = useState<'terms' | 'privacy' | null>(null);
  const [userPlan, setUserPlan] = useState<'free' | 'pro'>('free');
  const [paymentMethod, setPaymentMethod] = useState<'card' | 'paypal' | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const componentRef = useRef<HTMLDivElement>(null);

  // Helper to get AI instance safely
  const getAI = () => {
    const key = process.env.GEMINI_API_KEY;
    if (!key || key === 'MY_GEMINI_API_KEY' || key.trim() === '') {
      throw new Error("API Key is missing. Please set GEMINI_API_KEY in the Secrets panel (Settings > Secrets).");
    }
    return new GoogleGenAI({ apiKey: key });
  };

  useEffect(() => {
    // Load user from session (mock)
    const savedUser = localStorage.getItem('stem_ai_user');
    if (savedUser) {
      const u = JSON.parse(savedUser);
      setUser(u);
      setUserPlan(u.plan);
    }

    // Load last result for "New Tab" sync
    const lastResult = localStorage.getItem('stem_ai_last_result');
    if (lastResult) {
      setResult(JSON.parse(lastResult));
    }
  }, []);

  useEffect(() => {
    if (result) {
      localStorage.setItem('stem_ai_last_result', JSON.stringify(result));
    }
  }, [result]);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    console.log("Auth attempt:", { mode: authMode, email: authData.email });
    if (authMode === 'register' && !authData.agree) {
      alert("Please agree to the Terms and Privacy Policy");
      return;
    }

    setAuthLoading(true);
    const endpoint = authMode === 'login' ? '/api/auth/login' : '/api/auth/register';
    try {
      console.log("Fetching:", endpoint);
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(authData)
      });
      const data = await res.json();
      console.log("Auth response:", res.status, data);
      if (res.ok) {
        setUser(data);
        setUserPlan(data.plan);
        localStorage.setItem('stem_ai_user', JSON.stringify(data));
        setActiveModal(null);
        setAuthData({ email: '', password: '', fullName: '', agree: false });
      } else {
        alert(data.error || "Authentication failed");
      }
    } catch (e) {
      console.error("Auth fetch error:", e);
      alert("Connection error. Please try again.");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = () => {
    setUser(null);
    localStorage.removeItem('stem_ai_user');
  };

  const handleSelectPlan = async (plan: 'free' | 'pro') => {
    if (!user) {
      setAuthMode('register');
      setActiveModal('auth');
      return;
    }

    if (plan === 'pro') {
      setActiveModal('payment');
    } else {
      setUserPlan('free');
      setActiveModal(null);
    }
  };

  const handlePayment = async (method: 'card' | 'paypal') => {
    if (!user) return;
    
    setPaymentMethod(method);
    const msg = method === 'paypal' 
      ? "Redirecting to PayPal (pupalovicahmed@gmail.com)..." 
      : "Processing card payment...";
    
    alert(msg);
    
    // Mock successful payment
    setTimeout(async () => {
      const res = await fetch('/api/user/upgrade', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id })
      });
      if (res.ok) {
        setUserPlan('pro');
        setUser({ ...user, plan: 'pro' });
        localStorage.setItem('stem_ai_user', JSON.stringify({ ...user, plan: 'pro' }));
        setActiveModal(null);
        setPaymentMethod(null);
        alert("Welcome to Creator Pro! Your payment was successful.");
      }
    }, 1500);
  };

  const fetchAdminData = async () => {
    const res = await fetch('/api/admin/users');
    const data = await res.json();
    setAdminUsers(data);
    setActiveModal('admin');
  };

  const fetchNewsletter = async () => {
    if (!user) return;
    const res = await fetch(`/api/user/${user.id}/newsletter`);
    const data = await res.json();
    setNewsletter(data.content);
    setActiveModal('newsletter');
  };

  const watchAd = () => {
    alert("Watching ad... (30 seconds later)");
    setGenerationsLeft(prev => prev + 5);
    alert("You received 5 extra generations!");
  };

  const handleCanvaDesign = () => {
    if (userPlan !== 'pro') {
      setActiveModal('sub');
      return;
    }
    
    if (!result) return;

    // @ts-ignore
    if (window.Canva && window.Canva.DesignButton) {
      // @ts-ignore
      window.Canva.DesignButton.initialize({
        apiKey: "YOUR_CANVA_API_KEY", 
        type: "Poster",
        onDesignPublish: (exportUrl: string) => {
          window.open(exportUrl, '_blank');
        }
      });
    } else {
      // Fallback: Open Canva with a search for the theme
      window.open(`https://www.canva.com/search?q=${encodeURIComponent(result.theme)}`, '_blank');
    }
  };

  const handlePrint = useReactToPrint({
    contentRef: componentRef,
    documentTitle: result?.title || 'STEM-AI-Guide',
    onAfterPrint: () => console.log('Print finished'),
    onPrintError: (error) => {
      console.error('Print error:', error);
      if (confirm("Printing is restricted in this preview window. Would you like to open the app in a new tab to export your PDF?")) {
        window.open(window.location.href, '_blank');
      }
    }
  });

  useEffect(() => {
    const saved = localStorage.getItem('stem_ai_history');
    if (saved) {
      try {
        setHistory(JSON.parse(saved));
      } catch (e) {
        console.error("Failed to parse history");
      }
    }
  }, []);

  const saveToHistory = (pkg: ContentPackage) => {
    const updated = [pkg, ...history.filter(h => h.id !== pkg.id)].slice(0, 20);
    setHistory(updated);
    localStorage.setItem('stem_ai_history', JSON.stringify(updated));
  };

  const deleteFromHistory = (id: string) => {
    const updated = history.filter(item => item.id !== id);
    setHistory(updated);
    localStorage.setItem('stem_ai_history', JSON.stringify(updated));
  };

  const generateContent = async () => {
    if (!theme.trim()) return;
    
    if (userPlan === 'free' && generationsLeft <= 0) {
      alert("You have reached your daily limit. Watch an ad or upgrade to Pro!");
      return;
    }

    setLoading(true);
    setResult(null);

    const langName = LANGUAGES.find(l => l.code === language)?.name || 'English';

    try {
      const ai = getAI();
      const response = await ai.models.generateContent({
        model: "gemini-3.1-pro-preview",
        contents: `You are an expert Instructional Designer and Content Creator for Teachers Pay Teachers (TpT) and Etsy, specialized in STEM education and AI literacy for children (ages 8-12).

Your goal is to generate high-quality, visually descriptive, and educationally useful digital products that parents and teachers can immediately print and use.

Theme: "${theme}"
Language: ${langName}

Create the following package in ${langName}:
1. PRODUCT TITLE: Attractive and SEO optimized for the US market (keep SEO context in mind even if translated).
2. EDUCATIONAL CONTENT: Child-friendly text using metaphors (e.g., brain as a network of lights).
3. ACTIVITY LIST: 3 concrete tasks/exercises (e.g., "Connect the dots", "Logic maze", "Fill in the blanks").
4. DESIGN INSTRUCTIONS: Detailed description of how each sheet should look in Canva (which icons to use, where to put text, what colors).
5. SEO TAGS: 10 keywords for ranking on Etsy/TpT.
6. VISUAL PROMPT: A detailed image generation prompt (in English) for an educational illustration representing this topic.

TONE: Inspiring, clear, fun, and educational.
RULE: Every concept must be explained through play, without heavy theory.`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              educationalContent: { type: Type.STRING },
              activities: { 
                type: Type.ARRAY, 
                items: { type: Type.STRING } 
              },
              designInstructions: { type: Type.STRING },
              seoTags: { 
                type: Type.ARRAY, 
                items: { type: Type.STRING } 
              },
              visualPrompt: { type: Type.STRING },
            },
            required: ["title", "educationalContent", "activities", "designInstructions", "seoTags", "visualPrompt"]
          }
        }
      });

      const data = JSON.parse(response.text || '{}');
      const newPkg: ContentPackage = {
        ...data,
        id: Math.random().toString(36).substr(2, 9),
        theme,
        language: langName,
        timestamp: Date.now()
      };
      setResult(newPkg);
      saveToHistory(newPkg);

      // Track search on server
      if (user) {
        fetch('/api/user/track-search', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId: user.id, theme, language: langName })
        });
      }
      
      if (userPlan === 'free') {
        setGenerationsLeft(prev => prev - 1);
      }
    } catch (error: any) {
      console.error("Error generating content:", error);
      const msg = error.message || "Failed to generate content. Please try again.";
      alert(msg);
    } finally {
      setLoading(false);
    }
  };

  const generateVisual = async () => {
    if (!result || !result.visualPrompt) return;
    setImageLoading(true);

    try {
      const ai = getAI();
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: {
          parts: [{ text: `Educational illustration for children: ${result.visualPrompt}. Style: Clean, colorful, vector-like, professional educational material.` }],
        },
        config: {
          imageConfig: {
            aspectRatio: "1:1",
          }
        }
      });

      let imageUrl = '';
      for (const part of response.candidates[0].content.parts) {
        if (part.inlineData) {
          imageUrl = `data:image/png;base64,${part.inlineData.data}`;
          break;
        }
      }

      if (imageUrl) {
        const updatedResult = { ...result, generatedImageUrl: imageUrl };
        setResult(updatedResult);
        saveToHistory(updatedResult);
      }
    } catch (error: any) {
      console.error("Error generating image:", error);
      const msg = error.message || "Failed to generate visual asset. Please try again.";
      alert(msg);
    } finally {
      setImageLoading(false);
    }
  };

  const copyToClipboard = (text: string, section: string) => {
    navigator.clipboard.writeText(text);
    setCopiedSection(section);
    setTimeout(() => setCopiedSection(null), 2000);
  };

  const today = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });

  return (
    <div className="min-h-screen bg-[#FDFCFB] text-[#1A1A1A] font-sans selection:bg-emerald-100 flex">
      {/* Sidebar History */}
      <AnimatePresence>
        {showHistory && (
          <motion.aside 
            initial={{ x: -300, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: -300, opacity: 0 }}
            className="w-80 bg-white border-r border-black/5 h-screen sticky top-0 z-20 overflow-y-auto p-6"
          >
            <div className="flex items-center justify-between mb-8">
              <h2 className="font-black uppercase tracking-tighter flex items-center gap-2">
                <History className="w-5 h-5" /> Recent Work
              </h2>
              <button 
                onClick={() => {
                  if(confirm("Clear all history?")) {
                    setHistory([]);
                    localStorage.removeItem('stem_ai_history');
                  }
                }}
                className="text-gray-400 hover:text-red-500 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
            
            <div className="space-y-4">
              {history.length === 0 && <p className="text-gray-400 text-sm italic">No history yet...</p>}
              {history.map((item) => (
                <div 
                  key={item.id} 
                  onClick={() => setResult(item)}
                  className={`p-4 rounded-2xl border cursor-pointer transition-all group ${result?.id === item.id ? 'bg-emerald-50 border-emerald-200' : 'bg-gray-50 border-transparent hover:border-gray-200'}`}
                >
                  <div className="flex justify-between items-start mb-1">
                    <p className="text-[10px] font-bold text-gray-400 uppercase">{new Date(item.timestamp).toLocaleDateString()}</p>
                    <button 
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteFromHistory(item.id);
                      }}
                      className="opacity-0 group-hover:opacity-100 text-red-400 hover:text-red-600 transition-opacity"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                  <h4 className="font-bold text-sm line-clamp-2 leading-tight">{item.title}</h4>
                  <p className="text-xs text-gray-500 mt-2 flex items-center gap-1">
                    <Globe className="w-3 h-3" /> {item.language}
                  </p>
                </div>
              ))}
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      <div className="flex-1 flex flex-col min-h-screen">
        {/* Header */}
        <header className="border-b border-black/5 bg-white/80 backdrop-blur-md sticky top-0 z-30">
          <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <button 
                onClick={() => setShowHistory(!showHistory)}
                className="p-2 hover:bg-gray-100 rounded-xl transition-colors mr-2"
                title="View History"
              >
                <History className="w-5 h-5 text-gray-500" />
              </button>
              <div className="bg-emerald-500 p-2 rounded-xl shadow-lg shadow-emerald-500/20">
                <BrainCircuit className="text-white w-6 h-6" />
              </div>
              <h1 className="text-xl font-black tracking-tighter uppercase">STEM & AI <span className="text-emerald-600">Creator</span></h1>
            </div>

            {(!process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEY === 'MY_GEMINI_API_KEY') && (
              <div className="hidden md:flex items-center gap-2 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-lg">
                <Info className="w-4 h-4 text-amber-600" />
                <p className="text-[10px] font-bold text-amber-700 uppercase">API Key Missing</p>
              </div>
            )}

            <div className="flex items-center gap-6">
              <div className="hidden lg:flex items-center gap-4 text-xs font-black uppercase tracking-widest text-gray-400">
                {user?.email === 'reddemption19@gmail.com' && (
                  <button onClick={fetchAdminData} className="hover:text-red-600 transition-colors flex items-center gap-1">
                    <ShieldCheck className="w-3 h-3" /> Admin
                  </button>
                )}
                {user && (
                  <button onClick={fetchNewsletter} className="hover:text-blue-600 transition-colors flex items-center gap-1">
                    <FileText className="w-3 h-3" /> Newsletter
                  </button>
                )}
                <button onClick={() => setActiveModal('sub')} className="hover:text-emerald-600 transition-colors flex items-center gap-1">
                  <CreditCard className="w-3 h-3" /> Subscribe
                </button>
              </div>
              
              <div className="h-6 w-px bg-gray-200" />

              {user ? (
                <div className="flex items-center gap-3">
                  <div className="text-right hidden sm:block">
                    <p className="text-[10px] font-black uppercase text-gray-400 leading-none">{user.plan} Plan</p>
                    <p className="text-xs font-bold text-black">{user.full_name}</p>
                  </div>
                  <button onClick={handleLogout} className="p-2 hover:bg-red-50 text-red-500 rounded-xl transition-colors">
                    <X className="w-5 h-5" />
                  </button>
                </div>
              ) : (
                <button 
                  onClick={() => { setAuthMode('login'); setActiveModal('auth'); }}
                  className="bg-black text-white px-6 py-2 rounded-xl text-xs font-black uppercase tracking-widest hover:scale-105 transition-all"
                >
                  Login
                </button>
              )}
            </div>
          </div>
        </header>

        <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12 flex-1 w-full">
          {/* Input Section */}
          <section className="mb-12 sm:mb-16">
            <div className="max-w-2xl mx-auto text-center mb-8 sm:mb-10">
              <motion.div 
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="inline-block bg-emerald-100 text-emerald-700 text-[10px] font-black uppercase tracking-[0.2em] px-3 py-1 rounded-full mb-4"
              >
                Next-Gen Educational Content
              </motion.div>
              <h2 className="text-3xl sm:text-5xl font-black mb-4 tracking-tighter uppercase leading-tight">Design Your Future <br/><span className="text-emerald-600">Learning Assets</span></h2>
              <p className="text-gray-500 text-base sm:text-lg font-medium px-4">Professional STEM & AI guides for Etsy and TpT, generated in seconds.</p>
            </div>
            
            <div className="max-w-2xl mx-auto relative group px-2">
              <div className="absolute inset-0 bg-emerald-500/5 blur-3xl group-hover:bg-emerald-500/10 transition-all duration-500 rounded-full" />
              <div className="relative flex flex-col sm:flex-row gap-3 p-2 sm:p-3 bg-white border-2 border-black/5 rounded-3xl sm:rounded-[2rem] shadow-2xl shadow-black/5">
                <div className="flex-1 flex items-center px-4 gap-3">
                  <Search className="w-5 h-5 text-gray-400 shrink-0" />
                  <input 
                    type="text" 
                    value={theme}
                    onChange={(e) => setTheme(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && generateContent()}
                    placeholder="e.g., How Neural Networks Work..."
                    className="w-full py-3 bg-transparent outline-none text-base sm:text-lg font-bold placeholder:text-gray-300"
                  />
                </div>
                <button 
                  onClick={generateContent}
                  disabled={loading || !theme.trim()}
                  className="bg-emerald-600 hover:bg-emerald-700 disabled:bg-gray-200 text-white px-8 py-4 rounded-2xl font-black uppercase tracking-tighter transition-all flex items-center justify-center gap-2 active:scale-95 shadow-lg shadow-emerald-600/20"
                >
                  {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Sparkles className="w-5 h-5" />}
                  {loading ? 'Thinking...' : 'Generate'}
                </button>
              </div>
              
              {userPlan === 'free' && (
                <div className="mt-4 flex flex-col sm:flex-row items-center justify-between gap-4 px-4">
                  <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">
                    Generations left: <span className="text-emerald-600">{generationsLeft}</span>
                  </p>
                  <button 
                    onClick={watchAd}
                    className="text-[10px] font-black uppercase tracking-widest text-emerald-600 hover:text-emerald-700 flex items-center gap-1 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-100"
                  >
                    <Rocket className="w-3 h-3" /> Watch Ad for +5 Generations
                  </button>
                </div>
              )}
            </div>
          </section>

          {/* Results Section */}
          <AnimatePresence mode="wait">
            {result ? (
              <motion.div 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="grid grid-cols-1 lg:grid-cols-12 gap-10"
              >
                {/* Left Column: Visuals & SEO (4 cols) */}
                <div className="lg:col-span-4 space-y-8 order-2 lg:order-1">
                  {/* Visual Asset Generator */}
                  <div className="bg-white border-2 border-black/5 rounded-[2.5rem] p-8 shadow-sm">
                    <div className="flex items-center gap-2 text-purple-600 font-black text-[10px] uppercase tracking-widest mb-6">
                      <ImageIcon className="w-4 h-4" /> Visual Asset
                    </div>
                    
                    <div className="aspect-square bg-gray-50 rounded-3xl border-2 border-dashed border-gray-200 flex flex-col items-center justify-center overflow-hidden relative group mb-6">
                      {result.generatedImageUrl ? (
                        <>
                          <img 
                            src={result.generatedImageUrl} 
                            alt="Generated Asset" 
                            className="w-full h-full object-cover"
                            referrerPolicy="no-referrer"
                          />
                          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-3">
                            <button 
                              onClick={() => {
                                const link = document.createElement('a');
                                link.href = result.generatedImageUrl!;
                                link.download = `${result.theme}-asset.png`;
                                link.click();
                              }}
                              className="p-3 bg-white rounded-2xl hover:scale-110 transition-transform"
                            >
                              <Download className="w-5 h-5 text-black" />
                            </button>
                          </div>
                        </>
                      ) : (
                        <div className="text-center p-6">
                          {imageLoading ? (
                            <Loader2 className="w-10 h-10 animate-spin text-purple-500 mx-auto mb-4" />
                          ) : (
                            <ImageIcon className="w-10 h-10 text-gray-300 mx-auto mb-4" />
                          )}
                          <p className="text-xs font-bold text-gray-400 uppercase tracking-tight">
                            {imageLoading ? 'Painting your guide...' : 'No visual generated yet'}
                          </p>
                        </div>
                      )}
                    </div>

                    <button 
                      onClick={generateVisual}
                      disabled={imageLoading || userPlan !== 'pro'}
                      className={`w-full py-4 rounded-2xl font-black uppercase tracking-tighter transition-all flex items-center justify-center gap-2 shadow-lg ${userPlan === 'pro' ? 'bg-purple-600 hover:bg-purple-700 text-white shadow-purple-600/20' : 'bg-gray-100 text-gray-400 cursor-not-allowed'}`}
                    >
                      {imageLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                      {userPlan === 'pro' ? 'Generate Visual' : 'Pro Feature: Visuals'}
                    </button>
                    {userPlan !== 'pro' && (
                      <p className="text-[10px] text-purple-600 mt-2 text-center font-bold uppercase cursor-pointer hover:underline" onClick={() => setActiveModal('sub')}>
                        Upgrade to Pro for AI Visuals
                      </p>
                    )}
                    <p className="text-[10px] text-gray-400 mt-4 text-center font-bold uppercase tracking-widest">Powered by Gemini Vision</p>
                  </div>

                  {/* SEO Tags */}
                  <div className="bg-white border-2 border-black/5 rounded-[2.5rem] p-8 shadow-sm">
                    <div className="flex items-center gap-2 text-emerald-600 font-black text-[10px] uppercase tracking-widest mb-6">
                      <Search className="w-4 h-4" /> SEO Strategy
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {result.seoTags.map((tag, idx) => (
                        <span key={idx} className="bg-emerald-50 text-emerald-700 text-[10px] font-black px-3 py-1.5 rounded-xl border border-emerald-100 uppercase">
                          {tag}
                        </span>
                      ))}
                    </div>
                    <button 
                      onClick={() => copyToClipboard(result.seoTags.join(', '), 'tags')}
                      className="w-full mt-6 py-3 border-2 border-emerald-100 rounded-2xl text-emerald-700 text-xs font-black uppercase tracking-tighter hover:bg-emerald-50 transition-colors flex items-center justify-center gap-2"
                    >
                      {copiedSection === 'tags' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                      Copy Tags
                    </button>
                  </div>
                </div>

                {/* Right Column: Main Content (8 cols) */}
                <div className="lg:col-span-8 space-y-10 order-1 lg:order-2">
                  {/* Title & Actions */}
                  <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 bg-white border-2 border-black/5 rounded-3xl sm:rounded-[2.5rem] p-6 sm:p-8 shadow-sm">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 text-emerald-600 font-black text-[10px] uppercase tracking-widest mb-2">
                        <Rocket className="w-4 h-4" /> Product Title
                      </div>
                      <h3 className="text-2xl sm:text-4xl font-black leading-tight sm:leading-none tracking-tighter uppercase">{result.title}</h3>
                    </div>
                    <div className="flex flex-wrap md:flex-nowrap gap-3 w-full md:w-auto">
                      <button 
                        onClick={handleCanvaDesign}
                        className={`flex-1 md:flex-none px-6 py-4 rounded-2xl font-black uppercase tracking-tighter flex items-center justify-center gap-2 transition-all shadow-lg ${userPlan === 'pro' ? 'bg-blue-600 hover:bg-blue-700 text-white shadow-blue-600/20' : 'bg-gray-100 text-gray-400'}`}
                      >
                        <Palette className="w-5 h-5" /> {userPlan === 'pro' ? 'Edit in Canva' : 'Canva Pro'}
                      </button>
                      <button 
                        onClick={() => copyToClipboard(result.title, 'title')}
                        className="p-4 bg-gray-100 hover:bg-gray-200 rounded-2xl transition-colors flex items-center justify-center"
                        title="Copy Title"
                      >
                        {copiedSection === 'title' ? <Check className="w-5 h-5" /> : <Copy className="w-5 h-5" />}
                      </button>
                      <button 
                        onClick={() => handlePrint()}
                        className="flex-1 md:flex-none bg-black text-white px-8 py-4 rounded-2xl font-black uppercase tracking-tighter flex items-center justify-center gap-2 hover:scale-105 transition-all shadow-xl shadow-black/20"
                      >
                        <Download className="w-5 h-5" /> <span className="hidden sm:inline">Export PDF</span><span className="sm:hidden">PDF</span>
                      </button>
                    </div>
                  </div>

                  {/* Educational Content */}
                  <div className="bg-white border-2 border-black/5 rounded-[2.5rem] p-10 shadow-sm relative group">
                    <div className="flex justify-between items-start mb-8">
                      <div className="flex items-center gap-2 text-blue-600 font-black text-[10px] uppercase tracking-widest">
                        <BookOpen className="w-4 h-4" /> Educational Core
                      </div>
                      <button 
                        onClick={() => copyToClipboard(result.educationalContent, 'content')}
                        className="p-3 hover:bg-gray-100 rounded-2xl transition-colors text-gray-400 hover:text-blue-600"
                      >
                        {copiedSection === 'content' ? <Check className="w-5 h-5" /> : <Copy className="w-5 h-5" />}
                      </button>
                    </div>
                    <div className="prose prose-slate max-w-none text-gray-700 leading-relaxed text-xl whitespace-pre-wrap text-justify font-medium">
                      {result.educationalContent}
                    </div>
                  </div>

                  {/* Activities */}
                  <div className="bg-white border-2 border-black/5 rounded-[2.5rem] p-10 shadow-sm">
                    <div className="flex items-center gap-2 text-orange-600 font-black text-[10px] uppercase tracking-widest mb-10">
                      <Gamepad2 className="w-4 h-4" /> Interactive Missions
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                      {result.activities.map((activity, idx) => (
                        <div key={idx} className="bg-orange-50/50 border-2 border-orange-100 rounded-[2rem] p-8 relative overflow-hidden group">
                          <div className="absolute -right-6 -bottom-6 text-orange-200/30 group-hover:scale-125 transition-transform duration-700">
                            <Gamepad2 className="w-32 h-32" />
                          </div>
                          <div className="relative">
                            <span className="inline-block bg-orange-500 text-white text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-lg mb-6">Mission 0{idx + 1}</span>
                            <p className="font-black text-gray-900 leading-tight text-lg uppercase tracking-tighter">{activity}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Design Instructions */}
                  <div className="bg-white border-2 border-black/5 rounded-[2.5rem] p-10 shadow-sm">
                    <div className="flex justify-between items-start mb-8">
                      <div className="flex items-center gap-2 text-purple-600 font-black text-[10px] uppercase tracking-widest">
                        <Palette className="w-4 h-4" /> Canva Design Blueprint
                      </div>
                      <button 
                        onClick={() => copyToClipboard(result.designInstructions, 'design')}
                        className="p-3 hover:bg-gray-100 rounded-2xl transition-colors text-gray-400 hover:text-purple-600"
                      >
                        {copiedSection === 'design' ? <Check className="w-5 h-5" /> : <Copy className="w-5 h-5" />}
                      </button>
                    </div>
                    <div className="text-gray-600 text-lg leading-relaxed whitespace-pre-wrap bg-purple-50/30 p-8 rounded-[2rem] border-2 border-purple-100 text-justify font-medium italic">
                      {result.designInstructions}
                    </div>
                  </div>
                </div>
              </motion.div>
            ) : !loading && (
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="flex flex-col items-center justify-center py-32 text-center"
              >
                <div className="bg-emerald-50 p-10 rounded-[3rem] mb-8 shadow-inner">
                  <Lightbulb className="w-16 h-16 text-emerald-500" />
                </div>
                <h3 className="text-3xl font-black uppercase tracking-tighter">Ignite Curiosity</h3>
                <p className="text-gray-400 max-w-sm mt-4 font-medium">Select a language and enter a topic to start building your educational empire.</p>
                <div className="mt-10 flex gap-4">
                  {['AI Basics', 'Space Travel', 'Ocean Life'].map(suggestion => (
                    <button 
                      key={suggestion}
                      onClick={() => setTheme(suggestion)}
                      className="px-6 py-3 bg-white border-2 border-black/5 rounded-2xl text-sm font-black uppercase tracking-tighter hover:border-emerald-500 hover:text-emerald-600 transition-all"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </main>

        {/* Footer */}
        <footer className="border-t border-black/5 py-16 bg-white mt-20">
          <div className="max-w-6xl mx-auto px-6">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-12 mb-12">
              <div className="col-span-1 md:col-span-2">
                <div className="flex items-center gap-2 mb-6">
                  <div className="bg-emerald-500 p-2 rounded-xl">
                    <BrainCircuit className="text-white w-5 h-5" />
                  </div>
                  <h4 className="text-lg font-black uppercase tracking-tighter">STEM & AI <span className="text-emerald-600">Creator</span></h4>
                </div>
                <p className="text-gray-400 text-sm max-w-sm font-medium leading-relaxed">
                  Empowering educators and creators to build the next generation of STEM learning materials. Owned and operated by <span className="text-black font-bold">HaliTrend</span>.
                </p>
              </div>
              
              <div>
                <h5 className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-300 mb-6">Legal</h5>
                <ul className="space-y-4 text-sm font-bold uppercase tracking-tight text-gray-500">
                  <li><button onClick={() => setActiveModal('privacy')} className="hover:text-black transition-colors">Privacy Policy</button></li>
                  <li><button onClick={() => setActiveModal('terms')} className="hover:text-black transition-colors">Terms of Service</button></li>
                </ul>
              </div>

              <div>
                <h5 className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-300 mb-6">Support</h5>
                <ul className="space-y-4 text-sm font-bold uppercase tracking-tight text-gray-500">
                  <li><button onClick={() => setActiveModal('sub')} className="hover:text-black transition-colors">Pricing</button></li>
                  <li><a href="mailto:support@halitrend.com" className="hover:text-black transition-colors">Contact Us</a></li>
                </ul>
              </div>
            </div>

            <div className="pt-12 border-t border-black/5 flex flex-col md:flex-row justify-between items-center gap-6">
              <p className="text-gray-400 text-[10px] font-black uppercase tracking-widest">
                © {new Date().getFullYear()} HaliTrend • Created on {today}
              </p>
            </div>
          </div>
        </footer>
      </div>

      {/* Modals */}
      <Modal isOpen={activeModal === 'auth'} onClose={() => setActiveModal(null)} title={authMode === 'login' ? 'Welcome Back' : 'Join HaliTrend'}>
        <AnimatePresence mode="wait">
          {showLegalInAuth ? (
            <motion.div 
              key="legal"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-6"
            >
              <button 
                onClick={() => setShowLegalInAuth(null)}
                className="text-xs font-black uppercase text-emerald-600 flex items-center gap-2 mb-4"
              >
                ← Back to {authMode === 'login' ? 'Login' : 'Register'}
              </button>
              <h4 className="text-xl font-black uppercase">{showLegalInAuth === 'terms' ? 'Terms of Service' : 'Privacy Policy'}</h4>
              <div className="prose prose-sm max-w-none text-gray-500">
                {showLegalInAuth === 'terms' ? (
                  <ul className="list-disc pl-5 space-y-2">
                    <li>You are responsible for the content you generate and publish.</li>
                    <li>Free users are limited to 3 generations per day.</li>
                    <li>Pro users receive a commercial license for all generated assets.</li>
                    <li>We reserve the right to modify or terminate the service at any time.</li>
                  </ul>
                ) : (
                  <ul className="list-disc pl-5 space-y-2">
                    <li>Email and name for account management.</li>
                    <li>Search history to personalize your newsletters.</li>
                    <li>We do not sell your data to third parties.</li>
                    <li>Payments are handled by secure third-party providers.</li>
                  </ul>
                )}
              </div>
            </motion.div>
          ) : (
            <motion.form 
              key="form"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              onSubmit={handleAuth} 
              className="space-y-6"
            >
              {authMode === 'register' && (
                <div>
                  <label className="block text-[10px] font-black uppercase text-gray-400 mb-2">Full Name</label>
                  <input 
                    type="text" 
                    required
                    value={authData.fullName}
                    onChange={e => setAuthData({...authData, fullName: e.target.value})}
                    className="w-full p-4 bg-gray-50 border-2 border-transparent focus:border-emerald-500 rounded-2xl outline-none font-bold transition-all"
                    placeholder="John Doe"
                  />
                </div>
              )}
              <div>
                <label className="block text-[10px] font-black uppercase text-gray-400 mb-2">Email Address</label>
                <input 
                  type="email" 
                  required
                  value={authData.email}
                  onChange={e => setAuthData({...authData, email: e.target.value})}
                  className="w-full p-4 bg-gray-50 border-2 border-transparent focus:border-emerald-500 rounded-2xl outline-none font-bold transition-all"
                  placeholder="john@example.com"
                />
              </div>
              <div>
                <label className="block text-[10px] font-black uppercase text-gray-400 mb-2">Password</label>
                <input 
                  type="password" 
                  required
                  value={authData.password}
                  onChange={e => setAuthData({...authData, password: e.target.value})}
                  className="w-full p-4 bg-gray-50 border-2 border-transparent focus:border-emerald-500 rounded-2xl outline-none font-bold transition-all"
                  placeholder="••••••••"
                />
              </div>
              {authMode === 'register' && (
                <div className="flex items-center gap-3">
                  <input 
                    type="checkbox" 
                    id="agree"
                    checked={authData.agree}
                    onChange={e => setAuthData({...authData, agree: e.target.checked})}
                    className="w-5 h-5 accent-emerald-500 cursor-pointer"
                  />
                  <label htmlFor="agree" className="text-xs font-bold text-gray-500 cursor-pointer">
                    I agree to the <button type="button" onClick={() => setShowLegalInAuth('terms')} className="text-emerald-600 underline">Terms</button> and <button type="button" onClick={() => setShowLegalInAuth('privacy')} className="text-emerald-600 underline">Privacy Policy</button>
                  </label>
                </div>
              )}
              <button 
                disabled={authLoading}
                className="w-full py-4 bg-emerald-600 text-white rounded-2xl font-black uppercase tracking-tighter hover:scale-105 transition-all shadow-lg shadow-emerald-600/20 disabled:bg-gray-300 flex items-center justify-center gap-2"
              >
                {authLoading && <Loader2 className="w-4 h-4 animate-spin" />}
                {authMode === 'login' ? 'Login' : 'Create Account'}
              </button>
              <p className="text-center text-xs font-bold text-gray-400">
                {authMode === 'login' ? "Don't have an account?" : "Already have an account?"}
                <button 
                  type="button"
                  onClick={() => setAuthMode(authMode === 'login' ? 'register' : 'login')}
                  className="ml-2 text-emerald-600 underline"
                >
                  {authMode === 'login' ? 'Register' : 'Login'}
                </button>
              </p>
            </motion.form>
          )}
        </AnimatePresence>
      </Modal>

      <Modal isOpen={activeModal === 'admin'} onClose={() => setActiveModal(null)} title="Admin Dashboard">
        <div className="space-y-4">
          {adminUsers.map(u => (
            <div key={u.id} className="p-4 bg-gray-50 rounded-2xl border border-gray-100 flex justify-between items-center">
              <div>
                <p className="text-xs font-black uppercase text-gray-400">ID: #{u.id}</p>
                <h5 className="font-bold">{u.full_name} ({u.email})</h5>
                <p className="text-[10px] font-bold text-emerald-600 uppercase">{u.plan} Plan • {u.total_searches} Searches</p>
              </div>
              <div className="text-right">
                <p className="text-[10px] font-black uppercase text-gray-400">Last Search</p>
                <p className="text-xs font-bold italic">"{u.last_search || 'None'}"</p>
              </div>
            </div>
          ))}
        </div>
      </Modal>

      <Modal isOpen={activeModal === 'newsletter'} onClose={() => setActiveModal(null)} title="Weekly Newsletter">
        <div className="bg-blue-50 p-8 rounded-[2rem] border-2 border-blue-100">
          <div className="flex items-center gap-2 text-blue-600 font-black text-[10px] uppercase tracking-widest mb-6">
            <FileText className="w-4 h-4" /> Personalized for You
          </div>
          <div className="prose prose-slate max-w-none text-blue-900 leading-relaxed text-lg whitespace-pre-wrap font-medium">
            {newsletter || "Generating your weekly update based on your interests..."}
          </div>
          <button className="w-full mt-8 py-4 bg-blue-600 text-white rounded-2xl font-black uppercase tracking-tighter">
            Subscribe to Email
          </button>
        </div>
      </Modal>

      <Modal isOpen={activeModal === 'payment'} onClose={() => setActiveModal(null)} title="Secure Checkout">
        <div className="space-y-6">
          <div className="bg-emerald-50 p-6 rounded-2xl border border-emerald-100">
            <p className="text-xs font-black uppercase text-emerald-600 mb-1">Plan Selected</p>
            <h4 className="text-xl font-black uppercase">Creator Pro — $19/mo</h4>
          </div>
          
          <div className="grid grid-cols-1 gap-4">
            <button 
              onClick={() => handlePayment('card')}
              className="flex items-center justify-between p-6 bg-white border-2 border-gray-100 hover:border-emerald-500 rounded-3xl transition-all group"
            >
              <div className="flex items-center gap-4">
                <div className="p-3 bg-gray-50 rounded-2xl group-hover:bg-emerald-50 transition-colors">
                  <CreditCard className="w-6 h-6 text-gray-600 group-hover:text-emerald-600" />
                </div>
                <div className="text-left">
                  <p className="font-black uppercase text-sm">Credit or Debit Card</p>
                  <p className="text-xs text-gray-400">Secure payment via Stripe</p>
                </div>
              </div>
              <Check className="w-5 h-5 text-emerald-500 opacity-0 group-hover:opacity-100" />
            </button>

            <button 
              onClick={() => handlePayment('paypal')}
              className="flex items-center justify-between p-6 bg-white border-2 border-gray-100 hover:border-blue-500 rounded-3xl transition-all group"
            >
              <div className="flex items-center gap-4">
                <div className="p-3 bg-gray-50 rounded-2xl group-hover:bg-blue-50 transition-colors">
                  <Globe className="w-6 h-6 text-gray-600 group-hover:text-blue-600" />
                </div>
                <div className="text-left">
                  <p className="font-black uppercase text-sm">PayPal</p>
                  <p className="text-xs text-gray-400">pupalovicahmed@gmail.com</p>
                </div>
              </div>
              <Check className="w-5 h-5 text-blue-500 opacity-0 group-hover:opacity-100" />
            </button>
          </div>

          <p className="text-[10px] text-center text-gray-400 uppercase font-bold tracking-widest">
            Payments are encrypted and secure.
          </p>
        </div>
      </Modal>

      <Modal isOpen={activeModal === 'terms'} onClose={() => setActiveModal('auth')} title="Terms of Service">
        <div className="prose prose-sm max-w-none">
          <p className="font-bold mb-4">Last Updated: March 2026</p>
          <p>By using STEM & AI Creator, you agree to the following terms:</p>
          <ul className="list-disc pl-5 space-y-2">
            <li>You are responsible for the content you generate and publish.</li>
            <li>Free users are limited to 3 generations per day.</li>
            <li>Pro users receive a commercial license for all generated assets.</li>
            <li>We reserve the right to modify or terminate the service at any time.</li>
          </ul>
        </div>
      </Modal>

      <Modal isOpen={activeModal === 'privacy'} onClose={() => setActiveModal('auth')} title="Privacy Policy">
        <div className="prose prose-sm max-w-none">
          <p className="font-bold mb-4">Your Privacy Matters</p>
          <p>We collect minimal data to provide our services:</p>
          <ul className="list-disc pl-5 space-y-2">
            <li>Email and name for account management.</li>
            <li>Search history to personalize your newsletters.</li>
            <li>We do not sell your data to third parties.</li>
            <li>Payments are handled by secure third-party providers.</li>
          </ul>
        </div>
      </Modal>

      <Modal isOpen={activeModal === 'sub'} onClose={() => setActiveModal(null)} title="Subscription Plans">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className={`p-8 border-2 rounded-[2rem] relative overflow-hidden transition-all ${userPlan === 'pro' ? 'border-emerald-500 bg-emerald-50/30' : 'border-black'}`}>
            {userPlan === 'pro' && <div className="absolute top-0 right-0 bg-emerald-500 text-white px-4 py-1 text-[10px] font-black uppercase">Active</div>}
            <div className="absolute top-0 left-0 bg-black text-white px-4 py-1 text-[10px] font-black uppercase">Popular</div>
            <h4 className="text-2xl font-black uppercase tracking-tighter mb-2">Creator Pro</h4>
            <p className="text-4xl font-black mb-6">$19<span className="text-sm text-gray-400">/mo</span></p>
            <ul className="space-y-3 text-sm mb-8">
              <li className="flex items-center gap-2"><Check className="w-4 h-4 text-emerald-500" /> Unlimited Generations</li>
              <li className="flex items-center gap-2"><Check className="w-4 h-4 text-emerald-500" /> High-Res Visual Assets</li>
              <li className="flex items-center gap-2"><Check className="w-4 h-4 text-emerald-500" /> Canva AI Integration</li>
              <li className="flex items-center gap-2"><Check className="w-4 h-4 text-emerald-500" /> Commercial License</li>
            </ul>
            <button 
              onClick={() => handleSelectPlan('pro')}
              className={`w-full py-4 rounded-2xl font-black uppercase tracking-tighter transition-all ${userPlan === 'pro' ? 'bg-emerald-500 text-white' : 'bg-black text-white hover:scale-105'}`}
            >
              {userPlan === 'pro' ? 'Current Plan' : 'Upgrade Now'}
            </button>
          </div>
          <div className={`p-8 border-2 rounded-[2rem] transition-all ${userPlan === 'free' ? 'border-emerald-500 bg-emerald-50/30' : 'border-gray-100 bg-gray-50'}`}>
            <h4 className="text-2xl font-black uppercase tracking-tighter mb-2">Free Tier</h4>
            <p className="text-4xl font-black mb-6">$0<span className="text-sm text-gray-400">/mo</span></p>
            <ul className="space-y-3 text-sm mb-8">
              <li className="flex items-center gap-2"><Check className="w-4 h-4 text-emerald-500" /> 3 Generations / Day</li>
              <li className="flex items-center gap-2"><Check className="w-4 h-4 text-emerald-500" /> Basic PDF Export</li>
              <li className="flex items-center gap-2 text-gray-300"><X className="w-4 h-4" /> Visual Assets</li>
              <li className="flex items-center gap-2 text-gray-300"><X className="w-4 h-4" /> Canva Integration</li>
            </ul>
            <button 
              onClick={() => handleSelectPlan('free')}
              className={`w-full py-4 border-2 rounded-2xl font-black uppercase tracking-tighter transition-all ${userPlan === 'free' ? 'border-emerald-500 text-emerald-600' : 'border-black text-black'}`}
            >
              {userPlan === 'free' ? 'Current Plan' : 'Switch to Free'}
            </button>
          </div>
        </div>
      </Modal>

      <Modal isOpen={activeModal === 'privacy'} onClose={() => setActiveModal(null)} title="Privacy Policy">
        <div className="space-y-6">
          <section>
            <h4 className="font-black uppercase text-black mb-2">1. Data Collection</h4>
            <p>At HaliTrend, we value your privacy. We only collect data necessary to provide our STEM & AI Content Creation services, including your generated history and preferences.</p>
          </section>
          <section>
            <h4 className="font-black uppercase text-black mb-2">2. AI Usage</h4>
            <p>Your prompts are processed by Google Gemini models. We do not use your personal data to train these models without explicit consent.</p>
          </section>
          <section>
            <h4 className="font-black uppercase text-black mb-2">3. Cookies</h4>
            <p>We use local storage to save your history on your device. We do not track your activity across other websites.</p>
          </section>
        </div>
      </Modal>

      <Modal isOpen={activeModal === 'terms'} onClose={() => setActiveModal(null)} title="Terms of Service">
        <div className="space-y-6">
          <section>
            <h4 className="font-black uppercase text-black mb-2">1. Usage Rights</h4>
            <p>Content generated through STEM & AI Creator is intended for educational purposes. Commercial use (selling on Etsy/TpT) is permitted under the Pro Plan.</p>
          </section>
          <section>
            <h4 className="font-black uppercase text-black mb-2">2. Prohibited Content</h4>
            <p>Users may not generate content that is harmful, deceptive, or violates intellectual property rights of others.</p>
          </section>
          <section>
            <h4 className="font-black uppercase text-black mb-2">3. Limitation of Liability</h4>
            <p>HaliTrend provides this tool "as is" and is not responsible for any inaccuracies in the AI-generated educational content.</p>
          </section>
        </div>
      </Modal>

      {/* Hidden Printable Component */}
      {result && <PrintableContent ref={componentRef} content={result} />}
    </div>
  );
}
