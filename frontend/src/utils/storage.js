function getStorageKey() {
  const username = localStorage.getItem('botella_username') || 'default';
  return `botella_conversations_${username}`;
}

export function loadConversations() {
  try {
    const raw = localStorage.getItem(getStorageKey());
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveConversations(conversations) {
  try {
    localStorage.setItem(getStorageKey(), JSON.stringify(conversations));
  } catch (e) {
    console.warn('Failed to save conversations:', e.message);
  }
}

export function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

export function deriveTitle(messages) {
  const firstUserMsg = messages.find((m) => m.role === 'user');
  if (!firstUserMsg) return 'New Chat';
  const text = firstUserMsg.text.trim();
  return text.length > 50 ? text.slice(0, 50) + '...' : text;
}
