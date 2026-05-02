import { useState, useEffect, useRef } from 'react';
import { 
  X, Cpu, Zap, MessageSquare, Send, RefreshCw, 
  ChevronRight, Brain, AlertCircle, TrendingUp, TrendingDown,
  Shield, Target, BarChart3, AlertTriangle
} from 'lucide-react';
import { clsx } from 'clsx';
import Markdown from 'react-markdown';
import { runAIAnalysis, continueAIChat } from '../../services/aiService';
import { useHealth } from '../../hooks/useHealth';

interface AIAnalysisPanelProps {
  isOpen: boolean;
  onClose: () => void;
  coinId: string;
}

export function AIAnalysisPanel({ isOpen, onClose, coinId }: AIAnalysisPanelProps) {
  const health = useHealth();
  const [panelWidth, setPanelWidth] = useState(450);
  const [analysis, setAnalysis] = useState<any>(null);
  const [chats, setChats] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [chatLoading, setChatLoading] = useState(false);
  const [userInput, setUserInput] = useState('');
  const [settings, setSettings] = useState<any>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  // Resize logic
  const isResizing = useRef(false);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isResizing.current) return;
      const newWidth = window.innerWidth - e.clientX;
      if (newWidth > 350 && newWidth < 800) {
        setPanelWidth(newWidth);
      }
    };
    const handleMouseUp = () => {
      isResizing.current = false;
      document.body.style.cursor = 'default';
    };
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, []);

  useEffect(() => {
    if (chatEndRef.current) {
      chatEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chats]);

  useEffect(() => {
    if (isOpen) {
      loadInitialData();
    }
  }, [isOpen, coinId]);

  const loadInitialData = async () => {
    setLoading(true);
    try {
      // Load settings
      const sRes = await fetch('/api/settings');
      const sData = await sRes.json();
      setSettings(sData);

      // Load last analysis
      const aRes = await fetch(`/api/ai/analysis/${coinId}`);
      const aData = await aRes.json();
      
      if (aData) {
        let summaryObj = {};
        try {
          summaryObj = typeof aData.summary === 'string' ? JSON.parse(aData.summary) : aData.summary;
        } catch (e) {
          console.error("Failed to parse summary JSON:", e);
        }

        setAnalysis({
          ...aData,
          summary: summaryObj
        });
        
        // Load chats for this analysis
        const cRes = await fetch(`/api/ai/chats/${aData.id}`);
        const cData = await cRes.json();
        setChats(cData);
      } else {
        setAnalysis(null);
        setChats([]);
      }
    } catch (e) {
      console.error("Failed to load AI data:", e);
    } finally {
      setLoading(false);
    }
  };

  const handleStartAnalysis = async () => {
    setLoading(true);
    try {
      // 1. Get coin data pack
      const coinRes = await fetch(`/api/coins/${coinId}`);
      const coinData = await coinRes.json();
      
      // 2. Get market context
      const mktRes = await fetch('/api/market/global');
      const mktData = await mktRes.json();

      // 3. Run AI
      const result = await runAIAnalysis(coinData, mktData, settings);

      // 4. Save to DB
      const saveRes = await fetch(`/api/ai/analysis/${coinId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          summary: JSON.stringify(result.summary),
          full_report: result.fullReport,
          score: result.summary.score,
          trend: result.summary.trend,
          risk: result.summary.risk,
          model: settings?.ai_model || 'gemini-3-flash-preview',
          instruction: settings?.ai_instruction || ''
        })
      });
      const saveData = await saveRes.json();

      // 5. Update state
      setAnalysis({
        id: saveData.id,
        summary: result.summary,
        full_report: result.fullReport,
        model: settings?.ai_model,
        timestamp: new Date().toISOString()
      });
      setChats([]);
    } catch (e: any) {
      console.error("AI Analysis failed:", e);
      // We can also set an error state here if UI needs to show it
    } finally {
      setLoading(false);
    }
  };

  const handleSendMessage = async () => {
    if (!userInput.trim() || !analysis) return;
    
    const userMsg = { role: 'user', content: userInput };
    setChats(prev => [...prev, userMsg]);
    setUserInput('');
    setChatLoading(true);

    try {
      const coinRes = await fetch(`/api/coins/${coinId}`);
      const coinData = await coinRes.json();

      const responseText = await continueAIChat(
        coinData, 
        chats.concat(userMsg), 
        userInput, 
        settings
      );

      const modelMsg = { role: 'model', content: responseText };
      
      // Save locally and in DB
      await fetch(`/api/ai/chats/${analysis.id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: 'user', content: userMsg.content })
      });
      await fetch(`/api/ai/chats/${analysis.id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: 'model', content: modelMsg.content })
      });

      setChats(prev => [...prev, modelMsg]);
    } catch (e: any) {
      console.error(e);
    } finally {
      setChatLoading(false);
    }
  };

  return (
    <div>
      {isOpen && (
        <>
          <div 
            onClick={onClose}
            className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[60]"
          />
          <div
            style={{ width: panelWidth }}
            className="fixed top-0 right-0 h-full bg-[#0D0D0D] border-l border-[#1F1F1F] z-[70] flex flex-col shadow-2xl"
          >
            {/* Resize handle */}
            <div 
              className="absolute left-0 top-0 w-1 h-full cursor-ew-resize hover:bg-neon-green/30 transition-colors"
              onMouseDown={() => {
                isResizing.current = true;
                document.body.style.cursor = 'ew-resize';
              }}
            />

            {/* Header */}
            <div className="p-4 border-b border-[#1F1F1F] flex items-center justify-between bg-[#111]">
              <div className="flex items-center space-x-3">
                <div className="w-8 h-8 rounded bg-neon-green/10 flex items-center justify-center">
                  <Brain className="w-4 h-4 text-neon-green" />
                </div>
                <div>
                  <h2 className="text-xs font-black uppercase tracking-widest font-mono">AI Анализ {coinId.toUpperCase()}</h2>
                  <div className="flex items-center space-x-2 text-[9px] text-gray-500 font-mono">
                    <span>{analysis ? `Последний: ${new Date(analysis.timestamp).toLocaleTimeString()}` : 'Нет данных'}</span>
                    <span className="w-1 h-1 rounded-full bg-gray-700" />
                    <span>{analysis?.model || 'N/A'}</span>
                  </div>
                </div>
              </div>
              <button onClick={onClose} className="p-2 hover:bg-[#1A1A1A] rounded transition-colors group">
                <X className="w-4 h-4 text-[#4A4A4A] group-hover:text-white" />
              </button>
            </div>

            {/* Analysis Content */}
            <div className="flex-1 overflow-y-auto custom-scrollbar p-6 space-y-8 pb-32">
              
              {health.ai === 'ERROR' && (
                <div className="bg-neon-red/10 border border-neon-red/30 p-4 rounded-lg flex items-start space-x-3 text-neon-red">
                  <AlertTriangle className="w-5 h-5 shrink-0" />
                  <div className="space-y-1">
                    <p className="text-[11px] font-black uppercase tracking-wider">AI API Disconnected</p>
                    <p className="text-[10px] opacity-70 leading-relaxed font-mono">
                      Не удалось подключиться к Gemini API. Проверьте ваш API ключ в настройках. AI анализ временно недоступен.
                    </p>
                  </div>
                </div>
              )}

              <button 
                onClick={handleStartAnalysis}
                disabled={loading || health.ai === 'ERROR'}
                className={clsx(
                  "w-full py-3 rounded border flex items-center justify-center space-x-2 text-[11px] uppercase font-bold transition-all",
                  health.ai === 'ERROR' ? "bg-gray-900 border-gray-800 text-gray-700 cursor-not-allowed" :
                  analysis 
                    ? "bg-[#111] border-[#1F1F1F] text-gray-400 hover:border-neon-green/50 hover:text-neon-green" 
                    : "bg-neon-green text-black border-neon-green hover:bg-green-400"
                )}
              >
                {loading ? <RefreshCw className="w-3 h-3 animate-spin"/> : <Zap className="w-3 h-3" />}
                <span>{analysis ? 'Обновить анализ' : 'Запустить AI анализ'}</span>
              </button>

              {analysis ? (
                <>
                  {/* Summary Block */}
                  <div className="grid grid-cols-2 gap-4">
                    <SummaryItem label="Score" value={`${analysis?.summary?.score || 0}/100`} color="text-neon-green" icon={<Target className="w-3 h-3"/>} />
                    <SummaryItem label="Trend" value={analysis?.summary?.trend || 'N/A'} color={analysis?.summary?.trend?.includes('Bull') ? 'text-green-400' : 'text-red-400'} icon={<TrendingUp className="w-3 h-3"/>} />
                    <SummaryItem label="Risk" value={analysis?.summary?.risk || 'N/A'} color="text-yellow-500" icon={<Shield className="w-3 h-3"/>} />
                    <SummaryItem label="Market Context" value={analysis?.summary?.marketContext || 'N/A'} icon={<BarChart3 className="w-3 h-3"/>} />
                  </div>

                  <div className="bg-[#050505] border border-[#1A1A1A] rounded-xl p-4 grid grid-cols-2 gap-y-4 gap-x-6">
                    <MiniStat label="Breakout Chance" value={`${analysis?.summary?.breakoutChance || 0}%`} progress={analysis?.summary?.breakoutChance} />
                    <MiniStat label="Pullback Chance" value={`${analysis?.summary?.pullbackChance || 0}%`} progress={analysis?.summary?.pullbackChance} />
                    <MiniStat label="Support" value={analysis?.summary?.support || 'N/A'} />
                    <MiniStat label="Resistance" value={analysis?.summary?.resistance || 'N/A'} />
                    <MiniStat label="Vs BTC" value={analysis?.summary?.vsBtc || 'N/A'} />
                    <MiniStat label="Funding" value={analysis?.summary?.funding || 'N/A'} />
                  </div>

                  {/* Full Report */}
                  <div className="space-y-4">
                    <div className="flex items-center space-x-2 text-[10px] text-gray-500 uppercase font-black tracking-widest">
                      <MessageSquare className="w-3 h-3" />
                      <span>Аналитический отчет</span>
                    </div>
                    <div className="prose prose-invert prose-xs max-w-none text-gray-400 leading-relaxed font-sans">
                      <Markdown>{analysis.full_report}</Markdown>
                    </div>
                  </div>

                  {/* Chat Section */}
                  <div className="space-y-4 pt-8 border-t border-[#1F1F1F]">
                    <div className="flex items-center space-x-2 text-[10px] text-gray-500 uppercase font-black tracking-widest">
                      <Cpu className="w-3 h-3" />
                      <span>Диалог с аналитиком</span>
                    </div>
                    
                    <div className="space-y-4">
                      {chats.map((chat, i) => (
                        <div key={i} className={clsx("flex flex-col", chat.role === 'user' ? "items-end" : "items-start")}>
                          <div className={clsx(
                            "max-w-[90%] p-3 rounded-lg text-xs",
                            chat.role === 'user' ? "bg-neon-green/10 text-neon-green border border-neon-green/20" : "bg-[#111] text-gray-300 border border-[#1F1F1F]"
                          )}>
                            {chat.role === 'model' ? <Markdown>{chat.content}</Markdown> : chat.content}
                          </div>
                        </div>
                      ))}
                      {chatLoading && (
                        <div className="flex items-start">
                          <div className="bg-[#111] border border-[#1F1F1F] p-3 rounded-lg flex items-center space-x-2">
                             <RefreshCw className="w-3 h-3 animate-spin text-neon-green" />
                             <span className="text-[10px] text-gray-500 font-mono">Аналитик печатает...</span>
                          </div>
                        </div>
                      )}
                      <div ref={chatEndRef} />
                    </div>
                  </div>
                </>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center space-y-4 opacity-50 h-[50vh]">
                  <Brain className="w-12 h-12 text-gray-700" />
                  <p className="text-[10px] text-center max-w-[200px] uppercase font-mono tracking-tighter">
                    Запустите AI анализ для получения глубокого разбора монеты
                  </p>
                </div>
              )}
            </div>

            {/* Chat Input */}
            {analysis && (
              <div className="absolute bottom-0 left-0 w-full p-4 bg-[#0D0D0D] border-t border-[#1F1F1F]">
                <div className="relative">
                  <input 
                    type="text"
                    value={userInput}
                    onChange={(e) => setUserInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                    placeholder="Задать вопрос по отчету..."
                    className="w-full bg-[#050505] border border-[#1F1F1F] rounded-lg pl-4 pr-12 py-3 text-xs font-mono focus:border-neon-green/50 outline-none transition-colors"
                  />
                  <button 
                    onClick={handleSendMessage}
                    disabled={chatLoading || !userInput.trim() || health.ai === 'ERROR'}
                    className="absolute right-2 top-1.5 p-2 bg-neon-green text-black rounded hover:bg-green-400 transition-colors disabled:opacity-50"
                  >
                    <Send className="w-3 h-3" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function SummaryItem({ label, value, color = "text-white", icon }: any) {
  return (
    <div className="bg-[#111] border border-[#1F1F1F] p-3 rounded-lg space-y-1">
      <div className="flex items-center space-x-1.5">
        <span className="text-gray-600">{icon}</span>
        <span className="text-[8px] text-gray-500 uppercase font-black">{label}</span>
      </div>
      <div className={clsx("text-sm font-mono font-bold", color)}>{value}</div>
    </div>
  );
}

function MiniStat({ label, value, progress }: any) {
  return (
    <div className="space-y-1">
      <div className="flex justify-between items-center">
        <span className="text-[8px] text-gray-500 uppercase font-bold">{label}</span>
        <span className="text-[9px] text-gray-200 font-mono">{value}</span>
      </div>
      {progress !== undefined && (
        <div className="h-1 bg-white/5 rounded-full overflow-hidden">
          <div className="h-full bg-neon-green" style={{ width: `${progress}%` }} />
        </div>
      )}
    </div>
  );
}
