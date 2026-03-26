import React, { useState, useRef, useEffect, useCallback, memo } from 'react';
import {
  Send,
  User,
  PanelLeftOpen,
  PanelLeftClose,
  Square,
  Copy,
  Check,
  Wine,
  BarChart3,
  Package,
  Users,
  Tag,
  ShoppingCart,
  Pencil,
  RefreshCw,
  X,
  Sun,
  Moon,
  LogOut,
  Mic,
  Bot,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import VoiceMicButton from '../components/VoiceMicButton';
import {
  loadConversations,
  saveConversations,
  generateId,
  deriveTitle,
} from '../utils/storage';

const API_BASE = process.env.REACT_APP_API_URL || 'http://localhost:3001/api';

const INITIAL_MESSAGE = {
  role: 'assistant',
  text: "Hello! I'm **BotellaAI** — your intelligent liquor store assistant. I can query your database and answer questions about sales, inventory, profitability, vendors, customers, and more.\n\nTry asking me anything!",
};

const SUGGESTIONS = [
  { text: 'What are the top selling products?', icon: BarChart3 },
  { text: 'Show me low stock items', icon: Package },
  { text: 'What is the total inventory value?', icon: Wine },
  { text: 'Who are the top customers?', icon: Users },
  { text: 'Show active promotions', icon: Tag },
  { text: "What are today's sales?", icon: ShoppingCart },
];

const ACTIVE_ID_KEY = 'botella_active_conversation';

// Escape HTML to prevent XSS
const escapeHtml = (str) =>
  str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// Enhanced table builder with Aegean design
const buildTable = (rows) => {
  if (rows.length === 0) return '';
  
  const cells = rows.map((r) =>
    r.split('|').filter((c) => c.trim() !== '').map((c) => c.trim())
  );
  
  const header = cells[0];
  const body = cells.slice(1);
  
  let html = '<div class="my-6 bg-gray-800 rounded-xl border border-gray-700 overflow-hidden">';
  
  // Table header with title
  html += '<div class="bg-gray-800 px-4 py-3 border-b border-gray-700">';
  html += '<h4 class="text-sm font-semibold text-gray-200 flex items-center gap-2">';
  html += '<svg class="w-4 h-4 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">';
  html += '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 10h18M3 14h18m-9-4v8m-7 0h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z"></path>';
  html += '</svg>';
  html += 'Data Summary';
  html += '</h4>';
  html += '</div>';
  
  // Table content
  html += '<div class="overflow-x-auto">';
  html += '<table class="w-full">';
  
  // Header row
  html += '<thead>';
  html += '<tr class="bg-gray-800/50">';
  header.forEach((h, i) => {
    const isNumber = body.some(row => row[i] && /^[\d,.\$\%\-\+]+/.test(row[i].trim()));
    const align = isNumber ? 'text-right' : 'text-left';
    html += `<th class="${align} py-3 px-4 text-xs font-semibold text-gray-400 uppercase tracking-wider">${h}</th>`;
  });
  html += '</tr>';
  html += '</thead>';
  
  // Body rows
  html += '<tbody class="divide-y divide-gray-700/50">';
  body.forEach((row) => {
    html += '<tr class="hover:bg-gray-800/30 transition-colors">';
    row.forEach((cell, i) => {
      const isNumber = /^[\d,.\$\%\-\+]+/.test(cell.trim());
      const isMoney = /^\$[\d,.\-\+]+/.test(cell.trim());
      const isPercentage = /%/.test(cell.trim());
      const isNegative = cell.includes('-');
      
      let align = 'text-left';
      let textColor = 'text-gray-200';
      let fontClass = '';
      
      if (isNumber || isMoney || isPercentage) {
        align = 'text-right';
        fontClass = 'font-mono';
        if (isMoney) {
          textColor = isNegative ? 'text-red-400' : 'text-emerald-400';
          fontClass += ' font-medium';
        } else if (isPercentage) {
          textColor = isNegative ? 'text-red-400' : 'text-emerald-400';
        } else {
          textColor = 'text-gray-300';
        }
      }
      
      html += `<td class="py-3 px-4 ${align}">`;
      html += `<div class="text-sm ${fontClass} ${textColor}">${cell}</div>`;
      html += '</td>';
    });
    html += '</tr>';
  });
  html += '</tbody>';
  
  html += '</table>';
  html += '</div>';
  html += '</div>';
  
  return html;
};

// Simple streaming renderer — no table parsing, just text + bold + code
const renderStreaming = (text) => {
  let html = escapeHtml(text)
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/`(.*?)`/g, '<code class="bg-gray-800 px-1.5 py-0.5 rounded text-blue-300 font-mono text-sm">$1</code>');
  
  const lines = html.split('\n');
  const result = [];
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (/^\|[\s\-:|]+\|$/.test(trimmed)) continue;
    if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
      const cells = trimmed.split('|').filter((c) => c.trim() !== '').map((c) => c.trim());
      result.push(`<p class="mb-2 text-gray-300 font-mono text-sm">${cells.join(' • ')}</p>`);
    } else {
      result.push(`<p class="mb-2 last:mb-0">${trimmed}</p>`);
    }
  }
  return result.join('');
};

// Lightweight streaming bubble
const StreamingBubble = memo(({ text }) => {
  const bubbleRef = useRef(null);
  const lastTextRef = useRef('');

  useEffect(() => {
    if (!bubbleRef.current || text === lastTextRef.current) return;
    lastTextRef.current = text;
    const clean = text.replace(/<<FOLLOWUPS>>.*$/s, '');
    bubbleRef.current.innerHTML = renderStreaming(clean);
  }, [text]);

  return (
    <div 
      className="bg-gray-800 text-gray-300 px-5 py-4 rounded-2xl rounded-bl-sm max-w-[85%] mr-auto border border-gray-700 text-[15px] leading-relaxed prose prose-invert prose-sm max-w-none"
      ref={bubbleRef} 
    />
  );
});

function ChatPage() {
  const navigate = useNavigate();
  const authToken = localStorage.getItem('botella_token');
  const storeName = localStorage.getItem('botella_store_name') || 'Your Store';

  const getAuthHeaders = () => ({
    'Content-Type': 'application/json',
    'ngrok-skip-browser-warning': 'true',
    ...(authToken ? { 'Authorization': `Bearer ${authToken}` } : {}),
  });

  const handleAuthError = (res) => {
    if (res.status === 401) {
      localStorage.removeItem('botella_token');
      localStorage.removeItem('botella_store_id');
      localStorage.removeItem('botella_store_name');
      localStorage.removeItem('botella_username');
      navigate('/login');
      return true;
    }
    return false;
  };

  const [showLogoutModal, setShowLogoutModal] = useState(false);

  const handleLogout = () => {
    localStorage.removeItem('botella_token');
    localStorage.removeItem('botella_store_id');
    localStorage.removeItem('botella_store_name');
    localStorage.removeItem('botella_username');
    navigate('/');
  };

  // Conversation management state
  const [conversations, setConversations] = useState(() => loadConversations());
  const [activeConversationId, setActiveConversationId] = useState(() => {
    try {
      const savedId = localStorage.getItem(ACTIVE_ID_KEY);
      if (!savedId) return null;
      const convs = loadConversations();
      return convs.find((c) => c.id === savedId) ? savedId : null;
    } catch {
      return null;
    }
  });
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try { return localStorage.getItem('botella_sidebar_collapsed') === 'true'; } catch { return false; }
  });
  const [theme, setTheme] = useState(() => localStorage.getItem('botella_theme') || 'dark');

  // Apply theme to document
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('botella_theme', theme);
  }, [theme]);

  // Lock body scrolling on chat page
  useEffect(() => {
    document.documentElement.classList.add('no-scroll');
    return () => document.documentElement.classList.remove('no-scroll');
  }, []);

  const toggleTheme = (e) => {
    const newTheme = theme === 'dark' ? 'light' : 'dark';
    const rect = e.currentTarget.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const maxRadius = Math.ceil(
      Math.hypot(
        Math.max(x, window.innerWidth - x),
        Math.max(y, window.innerHeight - y)
      )
    );

    document.documentElement.style.setProperty('--tx', `${x}px`);
    document.documentElement.style.setProperty('--ty', `${y}px`);
    document.documentElement.style.setProperty('--tr', `${maxRadius}px`);

    if (document.startViewTransition) {
      document.startViewTransition(() => setTheme(newTheme));
    } else {
      setTheme(newTheme);
    }
  };

  // Chat state
  const [messages, setMessages] = useState(() => {
    try {
      const savedId = localStorage.getItem(ACTIVE_ID_KEY);
      if (!savedId) return [INITIAL_MESSAGE];
      const convs = loadConversations();
      const conv = convs.find((c) => c.id === savedId);
      return conv ? conv.messages : [INITIAL_MESSAGE];
    } catch {
      return [INITIAL_MESSAGE];
    }
  });
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [copiedIndex, setCopiedIndex] = useState(null);
  const [followups, setFollowups] = useState([]);
  const [editingIndex, setEditingIndex] = useState(null);
  const [editText, setEditText] = useState('');
  const [streamingText, setStreamingText] = useState('');
  const [statusText, setStatusText] = useState('Thinking');
  const streamingBufferRef = useRef('');
  const rafIdRef = useRef(null);

  const bottomRef = useRef(null);
  const lastResponseRef = useRef(null);
  const prevLoadingRef = useRef(false);
  const inputRef = useRef(null);
  const activeIdRef = useRef(activeConversationId);
  const abortControllerRef = useRef(null);
  const streamingConvIdRef = useRef(null);
  const inFlightConvsRef = useRef(new Set());

  // Keep activeIdRef in sync
  useEffect(() => {
    activeIdRef.current = activeConversationId;
    try {
      if (activeConversationId) {
        localStorage.setItem(ACTIVE_ID_KEY, activeConversationId);
      } else {
        localStorage.removeItem(ACTIVE_ID_KEY);
      }
    } catch {}
  }, [activeConversationId]);

  // Smart auto-scroll
  useEffect(() => {
    if (loading) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    } else if (prevLoadingRef.current && !loading) {
      setTimeout(() => {
        lastResponseRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 50);
    }
    prevLoadingRef.current = loading;
  }, [messages, loading]);

  // Auto-save conversation
  useEffect(() => {
    if (!activeConversationId) return;
    if (messages.length <= 1) return;

    setConversations((prev) => {
      const updated = prev.map((c) =>
        c.id === activeConversationId
          ? {
              ...c,
              messages,
              title: deriveTitle(messages),
            }
          : c
      );
      saveConversations(updated);
      return updated;
    });
  }, [messages, activeConversationId]);

  // Conversation handlers
  const handleSelectConversation = (id) => {
    const conv = conversations.find((c) => c.id === id);
    if (!conv) return;
    setActiveConversationId(id);
    setMessages(conv.messages);
    setInput('');
    setFollowups([]);
    const hasActiveStream = inFlightConvsRef.current.has(id);
    setStreamingText('');
    setStatusText(hasActiveStream ? 'Thinking' : 'Thinking');
    setLoading(hasActiveStream);
    setSidebarOpen(false);
  };

  const handleNewChat = () => {
    setActiveConversationId(null);
    setMessages([INITIAL_MESSAGE]);
    setInput('');
    setFollowups([]);
    setStreamingText('');
    setStatusText('Thinking');
    setLoading(false);
    setSidebarOpen(false);
  };

  const handleDeleteConversation = (id) => {
    setConversations((prev) => {
      const updated = prev.filter((c) => c.id !== id);
      saveConversations(updated);
      return updated;
    });
    if (id === activeConversationId) {
      setActiveConversationId(null);
      setMessages([INITIAL_MESSAGE]);
      setInput('');
    }
  };

  // Voice input handler
  const handleVoiceTranscript = (transcript) => {
    setInput((prev) => (prev ? prev + ' ' + transcript : transcript));
    inputRef.current?.focus();
  };

  // Copy message
  const handleCopy = (text, index) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopiedIndex(index);
      setTimeout(() => setCopiedIndex(null), 2000);
    });
  };

  // Stop response
  const handleStop = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setLoading(false);
    setMessages((prev) => [
      ...prev,
      { role: 'assistant', text: '*Response stopped by user.*' },
    ]);
    inputRef.current?.focus();
  };

  // Edit user message
  const handleEditStart = (index) => {
    setEditingIndex(index);
    setEditText(messages[index].text);
  };

  const handleEditCancel = () => {
    setEditingIndex(null);
    setEditText('');
  };

  const handleEditSave = () => {
    if (!editText.trim() || loading) return;
    const edited = editText.trim();
    const truncated = messages.slice(0, editingIndex);
    setMessages(truncated);
    setEditingIndex(null);
    setEditText('');
    setFollowups([]);
    setTimeout(() => resendFrom(truncated, edited), 0);
  };

  // Retry (regenerate) last assistant response
  const handleRetry = (assistantIndex) => {
    if (loading) return;
    const userMsg = messages[assistantIndex - 1];
    if (!userMsg || userMsg.role !== 'user') return;
    const truncated = messages.slice(0, assistantIndex - 1);
    setMessages(truncated);
    setFollowups([]);
    setTimeout(() => resendFrom(truncated, userMsg.text), 0);
  };

  // Helper: save assistant message to specific conversation
  const saveToConversation = (convId, assistantMsg) => {
    setConversations((prev) => {
      const updated = prev.map((c) => {
        if (c.id !== convId) return c;
        const updatedMsgs = [...c.messages, assistantMsg];
        return {
          ...c,
          messages: updatedMsgs,
          title: deriveTitle(updatedMsgs),
          updatedAt: new Date().toISOString(),
        };
      });
      saveConversations(updated);
      return updated;
    });
  };

  const streamChat = async (updatedMessages, userMsg, convId) => {
    const capturedId = convId;
    streamingConvIdRef.current = capturedId;
    inFlightConvsRef.current.add(capturedId);
    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const res = await fetch(`${API_BASE}/chat`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          query: userMsg,
          history: updatedMessages.slice(0, -1),
        }),
        signal: controller.signal,
      });

      if (handleAuthError(res)) return;

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let accumulated = '';
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          try {
            const event = JSON.parse(line.slice(6));

            if (event.type === 'status') {
              // Silently consume status events - just show clean loading indicator
            } else if (event.type === 'delta') {
              accumulated += event.text;
              if (activeIdRef.current === capturedId) {
                streamingBufferRef.current = accumulated;
                if (!rafIdRef.current) {
                  rafIdRef.current = requestAnimationFrame(() => {
                    setStreamingText(streamingBufferRef.current);
                    rafIdRef.current = null;
                  });
                }
              }
            } else if (event.type === 'done') {
              let finalText = accumulated;
              const followupMatch = finalText.match(/<<FOLLOWUPS>>(.*?)<\/FOLLOWUPS>>/s) || finalText.match(/<<FOLLOWUPS>>(.*?)<<\/FOLLOWUPS>>/s);
              if (followupMatch) {
                finalText = finalText.replace(/<<FOLLOWUPS>>.*?<\/FOLLOWUPS>>/s, '').replace(/<<FOLLOWUPS>>.*?<<\/FOLLOWUPS>>/s, '').trim();
              }

              const assistantMsg = { role: 'assistant', text: finalText || 'Sorry, something went wrong.' };

              if (rafIdRef.current) {
                cancelAnimationFrame(rafIdRef.current);
                rafIdRef.current = null;
              }
              streamingBufferRef.current = '';

              if (activeIdRef.current === capturedId) {
                setMessages((prev) => [...prev, assistantMsg]);
                if (event.followups && event.followups.length > 0) {
                  setFollowups(event.followups);
                }
              } else {
                saveToConversation(capturedId, assistantMsg);
              }
              setStreamingText('');
            } else if (event.type === 'error') {
              const errorMsg = { role: 'assistant', text: event.text };
              if (activeIdRef.current === capturedId) {
                setMessages((prev) => [...prev, errorMsg]);
              } else {
                saveToConversation(capturedId, errorMsg);
              }
              setStreamingText('');
            }
          } catch {}
        }
      }
    } catch (err) {
      if (err.name === 'AbortError') return;
      const errorMsg = { role: 'assistant', text: 'Network error. Make sure the backend is running.' };
      if (activeIdRef.current === capturedId) {
        setMessages((prev) => [...prev, errorMsg]);
      } else {
        saveToConversation(capturedId, errorMsg);
      }
      setStreamingText('');
    } finally {
      if (rafIdRef.current) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      streamingBufferRef.current = '';
      abortControllerRef.current = null;
      streamingConvIdRef.current = null;
      inFlightConvsRef.current.delete(capturedId);
      if (activeIdRef.current === capturedId) {
        setStreamingText('');
        setStatusText('Thinking');
        setLoading(false);
      }
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  };

  const resendFrom = async (currentMessages, userMsg) => {
    const updatedMessages = [...currentMessages, { role: 'user', text: userMsg }];
    setMessages(updatedMessages);
    setLoading(true);
    setStreamingText('');
    setStatusText('Thinking');

    let convId = activeConversationId;
    if (!convId) {
      convId = generateId();
      const now = new Date().toISOString();
      const newConv = {
        id: convId,
        title: userMsg.length > 50 ? userMsg.slice(0, 50) + '...' : userMsg,
        messages: updatedMessages,
        createdAt: now,
        updatedAt: now,
      };
      setActiveConversationId(convId);
      setConversations((prev) => {
        const updated = [newConv, ...prev];
        saveConversations(updated);
        return updated;
      });
    }

    await streamChat(updatedMessages, userMsg, convId);
  };

  const sendMessage = async (text) => {
    const userMsg = text || input.trim();
    if (!userMsg || loading) return;

    setInput('');
    if (inputRef.current) {
      inputRef.current.style.height = 'auto';
    }
    setFollowups([]);
    setStreamingText('');
    setStatusText('Thinking');
    const updatedMessages = [...messages, { role: 'user', text: userMsg }];
    setMessages(updatedMessages);
    setLoading(true);

    let convId = activeConversationId;
    if (!convId) {
      convId = generateId();
      const now = new Date().toISOString();
      const newConv = {
        id: convId,
        title: userMsg.length > 50 ? userMsg.slice(0, 50) + '...' : userMsg,
        messages: updatedMessages,
        createdAt: now,
        updatedAt: now,
      };
      setActiveConversationId(convId);
      setConversations((prev) => {
        const updated = [newConv, ...prev];
        saveConversations(updated);
        return updated;
      });
    }

    await streamChat(updatedMessages, userMsg, convId);
  };

  const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !isMobile) {
      e.preventDefault();
      sendMessage();
    }
  };

  const autoResize = (el) => {
    if (!el) return;
    el.style.height = 'auto';
    const h = Math.min(el.scrollHeight, 200);
    el.style.height = h + 'px';
    el.style.overflowY = h >= 200 ? 'auto' : 'hidden';
  };

  const renderMarkdown = useCallback((text) => {
    let html = escapeHtml(text)
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      .replace(/`(.*?)`/g, '<code class="bg-gray-800 px-1.5 py-0.5 rounded text-blue-300 font-mono text-sm">$1</code>');

    const lines = html.split('\n');
    const result = [];
    let inTable = false;
    let tableRows = [];

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (line.startsWith('|') && line.endsWith('|')) {
        if (!inTable) {
          inTable = true;
          tableRows = [];
        }
        if (!/^\|[\s\-:|]+\|$/.test(line)) {
          tableRows.push(line);
        }
      } else {
        if (inTable) {
          result.push(buildTable(tableRows));
          inTable = false;
          tableRows = [];
        }
        if (line) {
          result.push(`<p class="mb-2 last:mb-0">${line}</p>`);
        }
      }
    }
    if (inTable) {
      result.push(buildTable(tableRows));
    }

    return result.join('');
  }, []);

  const isWelcome = messages.length === 1;

  return (
    <div className="flex h-screen bg-gray-900">
      <Sidebar
        conversations={conversations}
        activeId={activeConversationId}
        onSelect={handleSelectConversation}
        onNewChat={handleNewChat}
        onDelete={handleDeleteConversation}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        collapsed={sidebarCollapsed}
      />

      {/* Main content area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Header */}
        <header className="h-15 bg-gray-800 border-b border-gray-700 px-6 flex items-center justify-between flex-shrink-0">
          {/* Mobile menu button */}
          <button
            className="lg:hidden p-2 rounded-lg text-gray-300 hover:text-white hover:bg-gray-700 transition-colors"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open sidebar"
          >
            <PanelLeftOpen size={20} />
          </button>
          
          {/* Store name and brand */}
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-blue-700 rounded-lg flex items-center justify-center">
              <Wine size={18} className="text-white" />
            </div>
            <div className="hidden sm:block">
              <h1 className="text-lg font-semibold text-white">{storeName}</h1>
            </div>
          </div>
          
          {/* Actions */}
          <div className="flex items-center gap-2">
            <button
              className="p-2 rounded-lg bg-gray-700 hover:bg-gray-600 transition-colors"
              onClick={toggleTheme}
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {theme === 'dark' ? (
                <Sun size={18} className="text-gray-300" />
              ) : (
                <Moon size={18} className="text-gray-300" />
              )}
            </button>
            
            <button
              className="p-2 rounded-lg bg-gray-700 hover:bg-gray-600 transition-colors"
              onClick={() => setShowLogoutModal(true)}
              title="Logout"
            >
              <LogOut size={18} className="text-gray-300" />
            </button>
          </div>
        </header>

        {/* Chat container */}
        <div className="flex-1 flex flex-col min-h-0">
          {/* Messages area */}
          <div className="flex-1 overflow-y-auto">
            <div className="max-w-4xl mx-auto px-4 py-6">
              {/* Welcome screen */}
              {isWelcome && (
                <div className="flex-1 flex items-center justify-center py-12">
                  <div className="max-w-2xl w-full text-center">
                    {/* Welcome message */}
                    <div className="mb-12">
                      <div className="text-4xl mb-4">🍷</div>
                      <h2 className="text-2xl font-semibold text-white mb-2">Welcome to Botella</h2>
                      <p className="text-gray-400">Your AI Business Intelligence Assistant</p>
                    </div>
                    
                    {/* Quick suggestions */}
                    <div className="mb-8">
                      <h3 className="text-lg font-medium text-gray-300 mb-6">Quick suggestions to get started:</h3>
                      
                      {/* Grid of suggestion buttons */}
                      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
                        {SUGGESTIONS.map((s, i) => {
                          const Icon = s.icon;
                          return (
                            <button
                              key={i}
                              className="bg-gray-800 border border-gray-700 rounded-xl p-5 hover:border-gray-600 hover:-translate-y-1 transition-all group text-left"
                              onClick={() => sendMessage(s.text)}
                            >
                              <div className="text-2xl mb-3">
                                <Icon size={24} className="text-blue-400" />
                              </div>
                              <div className="text-sm font-medium text-gray-200 group-hover:text-white">
                                {s.text.replace(/^What are the |Show me |What is the |Who are the |Show |What are /, '')}
                              </div>
                              <div className="text-xs text-gray-400 mt-1">
                                {s.text.includes('top selling') ? 'Best performing products' : 
                                 s.text.includes('low stock') ? 'Items to reorder' :
                                 s.text.includes('inventory value') ? 'Total stock worth' :
                                 s.text.includes('top customers') ? 'Biggest spenders' :
                                 s.text.includes('promotions') ? 'Current offers' :
                                 s.text.includes('today') ? 'Today\'s performance' : 'Business insights'}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    
                    <p className="text-gray-500 text-sm">Or ask me anything about your business...</p>
                  </div>
                </div>
              )}

              {/* Messages */}
              {!isWelcome &&
                messages.map((msg, i) => {
                  const isLastAssistant = msg.role === 'assistant' &&
                    i === messages.map((m, idx) => m.role === 'assistant' ? idx : -1).filter(x => x >= 0).pop();
                  
                  if (msg.role === 'assistant') {
                    return (
                      <div key={i} className="mb-6 group" ref={isLastAssistant ? lastResponseRef : null}>
                        {/* Message bubble */}
                        <div className="bg-gray-800 text-gray-300 px-5 py-4 rounded-2xl rounded-bl-sm max-w-[85%] mr-auto border border-gray-700 relative">
                          {/* Copy button */}
                          <button
                            className={`absolute top-2 right-2 p-1.5 rounded-md hover:bg-gray-700 opacity-0 group-hover:opacity-100 transition-opacity ${
                              copiedIndex === i ? 'text-emerald-400' : 'text-gray-400'
                            }`}
                            onClick={() => handleCopy(msg.text, i)}
                            title={copiedIndex === i ? 'Copied!' : 'Copy'}
                          >
                            {copiedIndex === i ? <Check size={14} /> : <Copy size={14} />}
                          </button>

                          {/* Message text */}
                          <div
                            className="text-gray-300 text-[15px] leading-relaxed prose prose-invert prose-sm max-w-none"
                            dangerouslySetInnerHTML={{
                              __html: renderMarkdown(msg.text),
                            }}
                          />
                        </div>

                        {/* Follow-up chips */}
                        {isLastAssistant && !loading && followups.length > 0 && (
                          <div className="mt-3 flex gap-2 overflow-x-auto pb-2">
                            {followups.map((q, idx) => (
                              <button
                                key={idx}
                                className="bg-gray-800 border border-gray-600 text-gray-300 px-4 py-2 rounded-full text-sm whitespace-nowrap hover:bg-blue-600 hover:border-blue-500 hover:text-white transition-all flex-shrink-0"
                                onClick={() => sendMessage(q)}
                              >
                                {q}
                              </button>
                            ))}
                          </div>
                        )}

                        {/* Action buttons for assistant messages */}
                        {i > 0 && !loading && (
                          <div className="mt-2 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button
                              className="text-gray-400 hover:text-gray-200 p-1.5 rounded-md hover:bg-gray-800 transition-colors"
                              onClick={() => handleRetry(i)}
                              title="Regenerate response"
                            >
                              <RefreshCw size={14} />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  } else {
                    // User message
                    return (
                      <div key={i} className="mb-6 group flex flex-col items-end">
                        {editingIndex === i ? (
                          <div className="bg-gray-800 rounded-xl p-4 max-w-[70%] w-full">
                            <textarea
                              className="w-full bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                              value={editText}
                              onChange={(e) => setEditText(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' && !e.shiftKey && !isMobile) {
                                  e.preventDefault();
                                  handleEditSave();
                                }
                                if (e.key === 'Escape') handleEditCancel();
                              }}
                              rows={Math.min(editText.split('\n').length, 6)}
                              autoFocus
                            />
                            <div className="flex gap-2 mt-3 justify-end">
                              <button
                                className="px-3 py-1.5 text-sm text-gray-300 hover:text-white transition-colors"
                                onClick={handleEditCancel}
                              >
                                Cancel
                              </button>
                              <button
                                className="px-3 py-1.5 text-sm bg-blue-600 hover:bg-blue-500 text-white rounded-md transition-colors"
                                onClick={handleEditSave}
                              >
                                Send
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="bg-blue-600 text-white px-4 py-3 rounded-2xl rounded-br-sm max-w-[70%] ml-auto relative">
                            <div className="text-white text-[15px] leading-relaxed">{msg.text}</div>
                            {/* Edit button */}
                            {!loading && (
                              <button
                                className="absolute -left-10 top-2 opacity-0 group-hover:opacity-100 text-gray-400 hover:text-gray-200 p-1.5 rounded-md hover:bg-gray-800 transition-all"
                                onClick={() => handleEditStart(i)}
                                title="Edit message"
                              >
                                <Pencil size={14} />
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  }
                })}



              {/* Streaming response */}
              {loading && streamingText && (
                <div className="mb-6">
                  <StreamingBubble text={streamingText} />
                </div>
              )}

              {/* Typing indicator */}
              {loading && !streamingText && (
                <div className="mb-6">
                  <div className="bg-gray-800 rounded-2xl rounded-bl-sm p-4 max-w-[85%] mr-auto border border-gray-700">
                    <div className="flex items-center gap-3">
                      <div className="flex gap-1.5">
                        <span className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></span>
                        <span className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></span>
                        <span className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></span>
                      </div>
                      <span className="text-gray-400 text-sm">{statusText}...</span>
                    </div>
                  </div>
                </div>
              )}

              <div ref={bottomRef} />
            </div>
          </div>

          {/* Input area */}
          <div className="border-t border-gray-700 bg-gray-800 p-4 flex-shrink-0">
            <div className="max-w-4xl mx-auto">
              <form className="flex gap-3 items-end">
                {/* Text input */}
                <div className="flex-1 relative">
                  <textarea
                    ref={inputRef}
                    placeholder="Ask anything about your store..."
                    className="w-full bg-gray-800 border border-gray-600 rounded-xl px-5 py-4 pr-12 text-gray-100 placeholder-gray-400 focus:outline-none focus:border-blue-500 focus:ring-3 focus:ring-blue-500/10 resize-none min-h-[44px] max-h-32"
                    value={input}
                    onChange={(e) => {
                      setInput(e.target.value);
                      autoResize(e.target);
                    }}
                    onKeyDown={handleKeyDown}
                    disabled={loading}
                    rows={1}
                    maxLength={4000}
                  />
                </div>
                
                {/* Voice button */}
                <div className="w-11 h-11 bg-gray-700 hover:bg-gray-600 border border-gray-600 rounded-xl flex items-center justify-center transition-colors group">
                  <VoiceMicButton
                    onTranscript={handleVoiceTranscript}
                    disabled={loading}
                  />
                </div>
                
                {/* Send/Stop button */}
                {loading ? (
                  <button
                    type="button"
                    className="w-11 h-11 bg-red-600 hover:bg-red-500 rounded-xl flex items-center justify-center transition-colors group"
                    onClick={handleStop}
                    title="Stop generating"
                  >
                    <Square size={16} className="text-white" />
                  </button>
                ) : (
                  <button
                    type="submit"
                    className="w-11 h-11 bg-blue-600 hover:bg-blue-700 rounded-xl flex items-center justify-center transition-colors group disabled:opacity-50 disabled:cursor-not-allowed"
                    disabled={!input.trim()}
                    onClick={(e) => {
                      e.preventDefault();
                      sendMessage();
                    }}
                    title="Send message"
                  >
                    <Send size={16} className="text-white" />
                  </button>
                )}
              </form>
              
              <p className="text-gray-500 text-xs mt-2 text-center">
                BotellaAI can make mistakes. Verify important data.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Logout confirmation modal */}
      {showLogoutModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div 
            className="bg-gray-800 rounded-xl p-6 w-full max-w-sm border border-gray-700"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="text-center">
              <div className="w-12 h-12 bg-gray-700 rounded-full flex items-center justify-center mx-auto mb-4">
                <LogOut size={24} className="text-gray-300" />
              </div>
              <h3 className="text-lg font-semibold text-white mb-2">Log out?</h3>
              <p className="text-gray-400 mb-6">Are you sure you want to log out of your account?</p>
              <div className="flex gap-3">
                <button 
                  className="flex-1 px-4 py-2 text-gray-300 hover:text-white transition-colors"
                  onClick={() => setShowLogoutModal(false)}
                >
                  Cancel
                </button>
                <button 
                  className="flex-1 px-4 py-2 bg-red-600 hover:bg-red-500 text-white rounded-lg transition-colors"
                  onClick={handleLogout}
                >
                  Log Out
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default ChatPage;