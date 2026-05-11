import React, { useState, useEffect, useRef } from 'react';
import { Send, Bot, User, Sparkles, Brain, MessageCircle, ArrowLeft, Loader2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { GoogleGenAI } from "@google/genai";
import { useAuth } from '../../lib/AuthContext';
import { supabase } from '../../lib/supabase';
import { toast } from 'sonner';

interface Message {
  id: string;
  text: string;
  sender: 'user' | 'ai';
  timestamp: Date;
}

export function AIConsultant() {
  const { user, school } = useAuth();
  const aiLimit = school?.plan?.aiLimit || 'none';
  const hasAI = aiLimit !== 'none';

  const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      text: `Olá! Sou o Pequeno Consultor 🤖. Estou aqui para ajudar você com dúvidas sobre o dia a dia do seu pequeno ou dicas de cuidados infantis. Como posso ajudar hoje?`,
      sender: 'ai',
      timestamp: new Date()
    }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [childContext, setChildContext] = useState<string>('');
  const [usageCount, setUsageCount] = useState(0);
  const [isCheckingUsage, setIsCheckingUsage] = useState(true);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const dailyLimit = school?.plan?.aiLimit === 'standard' ? 10 : school?.plan?.aiLimit === 'advanced' ? 50 : 0;
  const isLimitReached = usageCount >= dailyLimit && dailyLimit > 0;

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    if (user?.role === 'parent' && hasAI) {
      fetchChildContext();
      fetchUsage();
    } else if (hasAI) {
      fetchUsage();
    }
  }, [user, hasAI]);

  const fetchUsage = async () => {
    if (!user?.uid || !school?.id) return;
    setIsCheckingUsage(true);
    try {
      const today = new Date().toISOString().split('T')[0];
      const { data, error } = await supabase
        .from('ai_usage')
        .select('count')
        .eq('user_id', user.uid)
        .eq('usage_date', today)
        .single();

      if (data) setUsageCount(data.count);
      else setUsageCount(0);
    } catch (err) {
      console.error('Error fetching usage:', err);
    } finally {
      setIsCheckingUsage(false);
    }
  };

  const fetchChildContext = async () => {
    try {
      const today = new Date().toISOString().split('T')[0];
      const { data: entries } = await supabase
        .from('diary_entries')
        .select('*')
        .eq('child_id', user?.uid)
        .eq('date', today);

      if (entries && entries.length > 0) {
        let context = `Informações de hoje para ${user?.childName || 'a criança'}:\n`;
        entries.forEach(e => {
          if (e.feeding && Object.keys(e.feeding).length > 0) {
            context += `- Alimentação: ${e.feeding.type} (${e.feeding.status}). ${e.feeding.description || ''}\n`;
          }
          if (e.mood && Object.keys(e.mood).length > 0) {
            context += `- Humor: ${e.mood.status}\n`;
          }
          if (e.hygiene && Object.keys(e.hygiene).length > 0) {
            context += `- Higiene: ${e.hygiene.type} (${e.hygiene.status})\n`;
          }
          if (e.sleep && Object.keys(e.sleep).length > 0) {
            context += `- Sono: das ${e.sleep.start} às ${e.sleep.end}. ${e.sleep.notes || ''}\n`;
          }
        });
        setChildContext(context);
      }
    } catch (error) {
      console.error('Error fetching context:', error);
    }
  };

  const handleSend = async () => {
    if (!input.trim() || isLoading || !hasAI || isLimitReached) return;
    
    const userMessage: Message = {
      id: Date.now().toString(),
      text: input,
      sender: 'user',
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });
      
      const systemInstruction = `
        Você é o "Pequeno Consultor", um assistente de IA especializado em cuidados infantis e educação infantil para uma creche chamada "Conecta Creche".
        Seu tom deve ser acolhedor, profissional, empático e encorajador.
        Você ajuda pais a entenderem o desenvolvimento de seus filhos e tira dúvidas sobre rotina escolar.
        
        ${childContext ? `Aqui estão os dados reais de hoje da criança (use apenas se for relevante para a pergunta): \n${childContext}` : ''}
        
        Importante:
        - RESPONDA APENAS SOBRE CONTEXTO INFANTIL, EDUCAÇÃO E CUIDADOS COM CRIANÇAS.
        - Se a pergunta for médica grave, sempre recomende consultar um pediatra.
        - Não invente informações que não estão no contexto sobre a criança.
        - Seja conciso e use emojis para ser amigável.
        - Se não souber algo sobre a rotina específica da escola, sugira que o pai fale com a professora pelo chat privado do app.
        - Se o usuário perguntar algo fora do contexto infantil (ex: política, esportes adultos, investimentos), recuse educadamente dizendo que sua especialidade é o cuidado com os pequenos.
      `;

      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: [...messages.map(m => ({
          role: m.sender === 'user' ? 'user' : 'model',
          parts: [{ text: m.text }]
        })), { role: 'user', parts: [{ text: input }] }],
        config: {
          systemInstruction
        }
      });

      const aiMessage: Message = {
        id: (Date.now() + 1).toString(),
        text: response.text || 'Desculpe, tive um probleminha para processar sua pergunta. Pode repetir?',
        sender: 'ai',
        timestamp: new Date()
      };

      setMessages(prev => [...prev, aiMessage]);

      // Increment usage in database
      await supabase.rpc('increment_ai_usage', { 
        p_school_id: school?.id, 
        p_user_id: user?.uid 
      });
      setUsageCount(prev => prev + 1);

    } catch (error) {
      console.error('Gemini error:', error);
      toast.error('Erro ao conectar com a IA');
    } finally {
      setIsLoading(false);
    }
  };

  if (!hasAI) {
    return (
      <div className="flex flex-col items-center justify-center h-[calc(100dvh-160px)] md:h-[calc(100vh-120px)] bg-white rounded-[40px] card-shadow border-2 border-primary/5 overflow-hidden m-4 p-8 text-center">
        <div className="w-20 h-20 rounded-3xl bg-primary/10 flex items-center justify-center text-primary mb-6">
          <Brain size={40} />
        </div>
        <h2 className="text-xl font-bold text-gray-800 mb-2">Pequeno Consultor IA</h2>
        <p className="text-sm text-gray-500 max-w-xs mb-8">
          A inteligência artificial está disponível apenas nos planos <strong>Intermediário</strong> e <strong>Premium</strong>.
        </p>
        <div className="space-y-4 w-full max-w-xs">
          <div className="p-4 bg-gray-50 rounded-2xl flex items-center gap-3 text-left">
            <Sparkles className="text-secondary" size={20} />
            <p className="text-xs text-gray-600 font-medium">Análise do dia do seu filho</p>
          </div>
          <div className="p-4 bg-gray-50 rounded-2xl flex items-center gap-3 text-left">
            <MessageCircle className="text-primary" size={20} />
            <p className="text-xs text-gray-600 font-medium">Dicas de cuidados personalizadas</p>
          </div>
        </div>
        {user?.role === 'admin' && (
          <button className="mt-8 px-8 py-4 bg-primary text-white rounded-2xl font-bold bouncy-hover shadow-lg shadow-primary/20">
            Fazer Upgrade Agora
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col h-[calc(100dvh-160px)] md:h-[calc(100vh-120px)] bg-white rounded-[40px] card-shadow border-2 border-primary/5 overflow-hidden m-4">
      {/* Header */}
      <div className="p-6 bg-gradient-to-r from-primary/10 to-secondary/10 border-b border-primary/5 flex items-center gap-4">
        <div className="w-12 h-12 rounded-2xl bg-white flex items-center justify-center text-primary card-shadow">
          <Brain size={28} strokeWidth={2.5} />
        </div>
        <div>
          <h2 className="text-lg font-bold text-gray-800">Pequeno Consultor</h2>
          <div className="flex items-center gap-1.5">
            <div className={`w-2 h-2 rounded-full animate-pulse ${isLimitReached ? 'bg-red-500' : 'bg-green-500'}`} />
            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">
              {isLimitReached ? 'Limite Diário Atingido' : 'IA Especialista Online'}
            </span>
            <span className="text-[10px] font-bold text-primary bg-primary/5 px-2 py-0.5 rounded-full ml-2">
              {usageCount} / {dailyLimit}
            </span>
          </div>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        <AnimatePresence initial={false}>
          {messages.map((msg) => (
            <motion.div
              key={msg.id}
              initial={{ opacity: 0, y: 10, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div className={`flex gap-3 max-w-[85%] ${msg.sender === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
                <div className={`w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 ${
                  msg.sender === 'user' ? 'bg-primary text-white' : 'bg-gray-100 text-gray-400'
                }`}>
                  {msg.sender === 'user' ? <User size={16} /> : <Bot size={16} />}
                </div>
                <div className={`p-4 rounded-3xl text-sm leading-relaxed ${
                  msg.sender === 'user' 
                    ? 'bg-primary text-white rounded-tr-none shadow-lg shadow-primary/10' 
                    : 'bg-gray-50 text-gray-700 rounded-tl-none border border-gray-100'
                }`}>
                  {msg.text}
                </div>
              </div>
            </motion.div>
          ))}
          {isLoading && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex justify-start"
            >
              <div className="flex gap-3 items-center bg-gray-50 p-4 rounded-3xl rounded-tl-none border border-gray-100">
                <Loader2 size={16} className="text-primary animate-spin" />
                <span className="text-xs text-gray-400 font-medium">Pensando...</span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="p-6 bg-gray-50/50 border-t border-gray-100">
        {isLimitReached ? (
          <div className="bg-red-50 p-4 rounded-2xl border border-red-100 text-center">
            <p className="text-xs font-bold text-red-600">Você atingiu seu limite diário de perguntas ({dailyLimit}).</p>
            <p className="text-[10px] text-red-400 mt-1">O limite será resetado amanhã.</p>
          </div>
        ) : (
          <div className="relative flex items-center gap-3">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && handleSend()}
              placeholder="Tire suas dúvidas aqui..."
              className="flex-1 bg-white border-2 border-primary/10 rounded-2xl px-6 py-4 text-sm font-medium outline-none focus:ring-4 focus:ring-primary/5 transition-all pr-14"
            />
            <button
              onClick={handleSend}
              disabled={!input.trim() || isLoading}
              className="absolute right-2 w-10 h-10 bg-primary text-white rounded-xl flex items-center justify-center hover:scale-105 active:scale-95 transition-all disabled:opacity-50 disabled:hover:scale-100"
            >
              <Send size={18} />
            </button>
          </div>
        )}
        <p className="text-[9px] text-gray-400 text-center mt-3 font-bold uppercase tracking-widest">
          IA pode cometer erros. Consulte sempre a escola para decisões importantes.
        </p>
      </div>
    </div>
  );
}
