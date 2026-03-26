import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

const API_BASE = process.env.REACT_APP_API_URL || 'http://localhost:3001/api';

const stores = [
  { id: 'store1', name: "Joe Canal's Discount Liquor", address: "123 Main St, Newark, NJ", emoji: '🍷' },
  { id: 'store2', name: "Joe Canal's Rio Grande", address: "456 Rio Ave, Rio Grande, NJ", emoji: '🥃' },
  { id: 'store3', name: "Joe Canal's Cape May", address: "789 Ocean Dr, Cape May, NJ", emoji: '🍺' },
  { id: 'store4', name: "St. Marks Wine & Liquor", address: "321 St Marks Pl, New York, NY", emoji: '🍸' },
];

function LoginPage() {
  const navigate = useNavigate();
  const [selectedStore, setSelectedStore] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // If already logged in, redirect to chat
  useEffect(() => {
    if (localStorage.getItem('botella_token')) {
      navigate('/chat', { replace: true });
    }
  }, [navigate]);

  const handleStoreSelect = (store) => {
    setSelectedStore(store);
    setError('');
  };

  const handleContinue = async () => {
    if (!selectedStore) return;

    setLoading(true);
    setError('');

    try {
      const res = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'ngrok-skip-browser-warning': 'true',
        },
        body: JSON.stringify({ 
          username: selectedStore.id, 
          password: 'botella123' 
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || 'Login failed. Please try again.');
        setLoading(false);
        return;
      }

      // Store auth data
      localStorage.setItem('botella_token', data.token);
      localStorage.setItem('botella_store_id', data.store_id || selectedStore.id);
      localStorage.setItem('botella_store_name', data.store_name || selectedStore.name);
      localStorage.setItem('botella_username', data.username || selectedStore.id);

      navigate('/chat', { replace: true });
    } catch (err) {
      setError('Cannot connect to server. Please check if the backend is running.');
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-900 font-sans">
      {/* Header */}
      <div className="h-20 bg-gray-800 border-b border-gray-700 flex items-center justify-center">
        <div>
          <h1 className="text-2xl font-bold text-white">Botella</h1>
          <p className="text-sm text-gray-400">Your AI Business Intelligence Assistant</p>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex items-center justify-center min-h-[calc(100vh-140px)] p-4">
        <div className="w-full max-w-md bg-gray-800 border border-gray-700 rounded-2xl p-8">
          <h2 className="text-xl font-semibold text-gray-50 mb-6">Select Your Store</h2>
          
          {error && (
            <div className="bg-red-600/10 border border-red-600/20 text-red-400 p-3 rounded-lg mb-4 text-sm">
              {error}
            </div>
          )}

          <div className="space-y-3">
            {stores.map((store) => (
              <div
                key={store.id}
                onClick={() => handleStoreSelect(store)}
                className={`bg-gray-700 hover:bg-gray-600 border border-gray-600 rounded-xl p-4 cursor-pointer transition-all hover:scale-105 ${
                  selectedStore?.id === store.id
                    ? 'ring-2 ring-blue-500 border-blue-500'
                    : ''
                }`}
              >
                <div className="flex items-center space-x-3">
                  <span className="text-2xl">{store.emoji}</span>
                  <div>
                    <div className="font-semibold text-white">{store.name}</div>
                    <div className="text-sm text-gray-400">{store.address}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <button
            onClick={handleContinue}
            disabled={!selectedStore || loading}
            className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white py-3 rounded-lg font-medium mt-6 transition-all hover:-translate-y-px"
          >
            {loading ? 'Connecting...' : 'Continue'}
          </button>
        </div>
      </div>

      {/* Footer */}
      <div className="h-15 flex items-center justify-center">
        <p className="text-center text-gray-500 text-sm">
          &copy; 2026 Botella AI
        </p>
      </div>
    </div>
  );
}

export default LoginPage;