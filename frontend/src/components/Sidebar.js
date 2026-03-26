import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Plus, Search, MessageSquare, X, Trash2, ChevronRight } from 'lucide-react';

function formatTime(isoString) {
  const date = new Date(isoString);
  const now = new Date();
  const diffMs = now - date;
  const diffMins = Math.floor(diffMs / 60000);

  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function getDateGroup(isoString) {
  const date = new Date(isoString);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const weekAgo = new Date(today);
  weekAgo.setDate(weekAgo.getDate() - 7);
  const monthAgo = new Date(today);
  monthAgo.setDate(monthAgo.getDate() - 30);

  if (date >= today) return 'Today';
  if (date >= yesterday) return 'Yesterday';
  if (date >= weekAgo) return 'Previous 7 Days';
  if (date >= monthAgo) return 'Previous 30 Days';
  return 'Older';
}

function Sidebar({ conversations, activeId, onSelect, onNewChat, onDelete, isOpen, onClose, collapsed }) {
  const [searchQuery, setSearchQuery] = useState('');

  const filteredConversations = conversations
    .filter((c) => c.title.toLowerCase().includes(searchQuery.toLowerCase()))
    .sort((a, b) => new Date(b.createdAt || b.updatedAt) - new Date(a.createdAt || a.updatedAt));

  // Group conversations by date
  const grouped = {};
  filteredConversations.forEach((conv) => {
    const group = getDateGroup(conv.createdAt || conv.updatedAt);
    if (!grouped[group]) grouped[group] = [];
    grouped[group].push(conv);
  });
  const groupOrder = ['Today', 'Yesterday', 'Previous 7 Days', 'Previous 30 Days', 'Older'];

  // Mobile overlay (shown when isOpen is true on mobile)
  if (typeof window !== 'undefined' && window.innerWidth <= 1024 && isOpen) {
    return (
      <>
        {/* Backdrop */}
        <div className="fixed inset-0 bg-black/50 z-40 lg:hidden" onClick={onClose} />

        {/* Drawer */}
        <aside className="fixed left-0 top-0 bottom-0 w-80 bg-gray-800 z-50 transform transition-transform lg:hidden">
          {/* Header */}
          <div className="flex items-center justify-between p-4 border-b border-gray-700">
            <h2 className="text-lg font-semibold text-white">Conversations</h2>
            <button 
              className="p-2 rounded-lg hover:bg-gray-700 transition-colors"
              onClick={onClose}
            >
              <X size={18} className="text-gray-300" />
            </button>
          </div>
          
          {/* Content */}
          <div className="flex flex-col h-full">
            {/* New chat button */}
            <div className="p-4">
              <button 
                className="w-full bg-blue-600 hover:bg-blue-700 text-white px-4 py-3 rounded-lg font-medium transition-colors flex items-center gap-3"
                onClick={() => {
                  onNewChat();
                  onClose();
                }}
              >
                <Plus size={18} />
                New Chat
              </button>
            </div>
            
            {/* Search */}
            <div className="px-4 pb-4">
              <div className="relative">
                <Search size={14} className="absolute left-3 top-1/2 transform -trangray-y-1/2 text-gray-400" />
                <input
                  type="text"
                  placeholder="Search conversations..."
                  className="w-full bg-gray-900 border border-gray-600 rounded-lg pl-10 pr-4 py-2 text-gray-100 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
                {searchQuery && (
                  <button
                    className="absolute right-3 top-1/2 transform -trangray-y-1/2 text-gray-400 hover:text-gray-200"
                    onClick={() => setSearchQuery('')}
                  >
                    <X size={14} />
                  </button>
                )}
              </div>
            </div>
            
            {/* Conversations list */}
            <div className="flex-1 overflow-y-auto px-4 pb-4">
              <div className="space-y-6">
                {filteredConversations.length === 0 && (
                  <div className="text-center py-8">
                    <MessageSquare size={32} className="text-gray-600 mx-auto mb-3" />
                    <p className="text-gray-400 text-sm">
                      {searchQuery ? 'No matching conversations' : 'No conversations yet'}
                    </p>
                    {!searchQuery && (
                      <span className="text-gray-500 text-xs">Start a new chat to begin</span>
                    )}
                  </div>
                )}
                
                {groupOrder.map((group) => {
                  if (!grouped[group] || grouped[group].length === 0) return null;
                  return (
                    <div key={group}>
                      <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">
                        {group}
                      </h3>
                      <div className="space-y-1">
                        {grouped[group].map((conv) => (
                          <div
                            key={conv.id}
                            className={`group rounded-lg transition-colors ${
                              conv.id === activeId 
                                ? 'bg-gray-700 border-l-2 border-blue-500'
                                : 'hover:bg-gray-700'
                            }`}
                          >
                            <button
                              className="w-full text-left p-3 flex items-start gap-3"
                              onClick={() => {
                                onSelect(conv.id);
                                onClose();
                              }}
                            >
                              <MessageSquare size={14} className="text-gray-400 mt-0.5 flex-shrink-0" />
                              <div className="flex-1 min-w-0">
                                <div className={`text-sm font-medium truncate ${
                                  conv.id === activeId ? 'text-white' : 'text-gray-200 group-hover:text-white'
                                }`}>
                                  {conv.title}
                                </div>
                                <div className="text-xs text-gray-400 mt-1">
                                  {formatTime(conv.updatedAt)}
                                </div>
                              </div>
                            </button>
                            <button
                              className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 p-1.5 rounded-md hover:bg-gray-600 transition-all"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (window.confirm('Delete this conversation?')) {
                                  onDelete(conv.id);
                                }
                              }}
                              title="Delete conversation"
                            >
                              <Trash2 size={12} className="text-gray-400" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </aside>
      </>
    );
  }

  // Desktop sidebar
  if (collapsed) {
    // Collapsed state - just icons
    return (
      <aside className="hidden lg:flex w-16 bg-gray-800 border-r border-gray-700 flex-col items-center py-4">
        {/* New chat button */}
        <button
          className="w-10 h-10 bg-blue-600 hover:bg-blue-700 rounded-lg flex items-center justify-center transition-colors mb-6"
          onClick={onNewChat}
          title="New Chat"
        >
          <Plus size={18} className="text-white" />
        </button>
        
        {/* Recent conversations (dots) */}
        <div className="space-y-3 flex-1">
          {conversations.slice(0, 8).map((conv, i) => (
            <button
              key={conv.id}
              className={`w-2 h-2 rounded-full transition-colors ${
                conv.id === activeId 
                  ? 'bg-blue-400' 
                  : 'bg-gray-600 hover:bg-gray-500'
              }`}
              onClick={() => onSelect(conv.id)}
              title={conv.title}
            />
          ))}
        </div>
        
        {/* Expand button */}
        <button
          className="w-10 h-10 rounded-lg hover:bg-gray-700 transition-colors flex items-center justify-center"
          onClick={() => {
            // Signal parent to expand (could be passed as prop)
            try { localStorage.setItem('botella_sidebar_collapsed', 'false'); } catch {}
            if (typeof window !== 'undefined') {
              window.dispatchEvent(new Event('resize')); // Trigger a resize to update layout
            }
          }}
          title="Expand sidebar"
        >
          <ChevronRight size={18} className="text-gray-300" />
        </button>
      </aside>
    );
  }

  // Expanded desktop sidebar
  return (
    <aside className="hidden lg:flex w-80 bg-gray-800 border-r border-gray-700 flex-col">
      {/* New chat button */}
      <div className="p-4">
        <button 
          className="w-full bg-blue-600 hover:bg-blue-700 text-white px-4 py-3 rounded-lg font-medium transition-colors flex items-center gap-3"
          onClick={onNewChat}
        >
          <Plus size={18} />
          New Chat
        </button>
      </div>
      
      {/* Search */}
      <div className="px-4 pb-4">
        <div className="relative">
          <Search size={14} className="absolute left-3 top-1/2 transform -trangray-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Search conversations..."
            className="w-full bg-gray-900 border border-gray-600 rounded-lg pl-10 pr-4 py-2 text-gray-100 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          {searchQuery && (
            <button
              className="absolute right-3 top-1/2 transform -trangray-y-1/2 text-gray-400 hover:text-gray-200"
              onClick={() => setSearchQuery('')}
            >
              <X size={14} />
            </button>
          )}
        </div>
      </div>
      
      {/* Conversations list */}
      <div className="flex-1 overflow-y-auto px-4 pb-4">
        <div className="space-y-6">
          {filteredConversations.length === 0 && (
            <div className="text-center py-8">
              <MessageSquare size={32} className="text-gray-600 mx-auto mb-3" />
              <p className="text-gray-400 text-sm">
                {searchQuery ? 'No matching conversations' : 'No conversations yet'}
              </p>
              {!searchQuery && (
                <span className="text-gray-500 text-xs">Start a new chat to begin</span>
              )}
            </div>
          )}
          
          {groupOrder.map((group) => {
            if (!grouped[group] || grouped[group].length === 0) return null;
            return (
              <div key={group}>
                <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">
                  {group}
                </h3>
                <div className="space-y-1">
                  {grouped[group].map((conv) => (
                    <div
                      key={conv.id}
                      className={`group rounded-lg transition-colors relative ${
                        conv.id === activeId 
                          ? 'bg-gray-700' 
                          : 'hover:bg-gray-700'
                      }`}
                    >
                      <button
                        className="w-full text-left p-3 flex items-start gap-3"
                        onClick={() => onSelect(conv.id)}
                      >
                        <MessageSquare size={14} className="text-gray-400 mt-0.5 flex-shrink-0" />
                        <div className="flex-1 min-w-0">
                          <div className={`text-sm font-medium truncate ${
                            conv.id === activeId ? 'text-white' : 'text-gray-200 group-hover:text-white'
                          }`}>
                            {conv.title}
                          </div>
                          <div className="text-xs text-gray-400 mt-1">
                            {formatTime(conv.updatedAt)}
                          </div>
                        </div>
                      </button>
                      <button
                        className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 p-1.5 rounded-md hover:bg-gray-600 transition-all"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (window.confirm('Delete this conversation?')) {
                            onDelete(conv.id);
                          }
                        }}
                        title="Delete conversation"
                      >
                        <Trash2 size={12} className="text-gray-400" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      
      {/* Collapse button */}
      <div className="p-4 border-t border-gray-700">
        <button
          className="w-full text-left p-3 rounded-lg hover:bg-gray-700 transition-colors flex items-center gap-3 text-gray-300 hover:text-white"
          onClick={() => {
            // Signal parent to collapse (could be passed as prop)
            try { localStorage.setItem('botella_sidebar_collapsed', 'true'); } catch {}
            if (typeof window !== 'undefined') {
              window.dispatchEvent(new Event('resize')); // Trigger a resize to update layout
            }
          }}
        >
          <ChevronRight size={18} className="rotate-180" />
          <span className="text-sm">Collapse</span>
        </button>
      </div>
    </aside>
  );
}

export default Sidebar;