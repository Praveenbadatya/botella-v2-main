import React, { useState, useRef, useEffect } from 'react';
import { Mic } from 'lucide-react';

function VoiceMicButton({ onTranscript, disabled }) {
  const [isListening, setIsListening] = useState(false);
  const [isSupported, setIsSupported] = useState(true);
  const [interimText, setInterimText] = useState('');
  const recognitionRef = useRef(null);
  const onTranscriptRef = useRef(onTranscript);

  // Keep the callback ref up to date without re-running the effect
  useEffect(() => {
    onTranscriptRef.current = onTranscript;
  });

  useEffect(() => {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setIsSupported(false);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.lang = 'en-US';

    recognition.onresult = (event) => {
      let finalTranscript = '';
      let interim = '';

      for (let i = 0; i < event.results.length; i++) {
        const result = event.results[i];
        if (result.isFinal) {
          finalTranscript += result[0].transcript;
        } else {
          interim += result[0].transcript;
        }
      }

      if (finalTranscript) {
        onTranscriptRef.current(finalTranscript);
        setInterimText('');
        setIsListening(false);
      } else {
        setInterimText(interim);
      }
    };

    recognition.onerror = () => {
      setIsListening(false);
      setInterimText('');
    };

    recognition.onend = () => {
      setIsListening(false);
      setInterimText('');
    };

    recognitionRef.current = recognition;

    return () => {
      recognition.abort();
    };
  }, []);

  const startListening = () => {
    if (!recognitionRef.current) return;
    setInterimText('');
    recognitionRef.current.start();
    setIsListening(true);
  };

  const stopListening = () => {
    if (!recognitionRef.current) return;
    recognitionRef.current.stop();
    setIsListening(false);
    setInterimText('');
  };

  if (!isSupported) return null;

  return (
    <>
      {/* Mic button in input area */}
      <button
        className="w-full h-full flex items-center justify-center text-slate-300 hover:text-white transition-colors"
        onClick={startListening}
        disabled={disabled || isListening}
        title="Voice input"
      >
        <Mic size={18} />
      </button>

      {/* Listening popup overlay — tap anywhere to close */}
      {isListening && (
        <div 
          className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" 
          onClick={stopListening}
        >
          <div 
            className="bg-slate-800 rounded-2xl p-8 text-center max-w-sm w-full border border-slate-700" 
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative mb-6">
              <div className="w-20 h-20 bg-blue-600 rounded-full flex items-center justify-center mx-auto animate-pulse">
                <Mic size={32} className="text-white" />
              </div>
              <div className="absolute inset-0 w-20 h-20 mx-auto border-4 border-blue-400 rounded-full animate-ping"></div>
            </div>

            <p className="text-lg font-medium text-white mb-2">Listening...</p>

            <p className="text-slate-300 mb-4 min-h-[1.5rem]">
              {interimText || 'Start speaking...'}
            </p>

            <p className="text-slate-500 text-sm">Tap anywhere to close</p>
          </div>
        </div>
      )}
    </>
  );
}

export default VoiceMicButton;
