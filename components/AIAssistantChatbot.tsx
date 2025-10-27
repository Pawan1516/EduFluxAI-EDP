import React, { useState, useRef, useEffect, useCallback } from 'react';
import * as api from '../services/apiService';
import { ChatMessage } from '../types';
import { decode, decodeAudioData } from '../utils/audio';

interface ChatbotProps {
    userId: string;
}

const AIAssistantChatbot: React.FC<ChatbotProps> = ({ userId }) => {
    const [isOpen, setIsOpen] = useState(false);
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [input, setInput] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const messagesEndRef = useRef<HTMLDivElement | null>(null);
    const audioContextRef = useRef<AudioContext | null>(null);

    useEffect(() => {
        if (isOpen && messages.length === 0) {
            setMessages([{ sender: 'ai', text: "Hello! I'm your AI Smart Tutor. How can I help you today?" }]);
            if (!audioContextRef.current) {
                try {
                    audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
                } catch (e) { console.error("Web Audio API not supported.", e); }
            }
        }
    }, [isOpen, messages.length]);

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    const playAudio = useCallback(async (base64: string) => {
        if (!audioContextRef.current) return;
        try {
            const audioBytes = decode(base64);
            const audioBuffer = await decodeAudioData(audioBytes, audioContextRef.current, 24000, 1);
            const source = audioContextRef.current.createBufferSource();
            source.buffer = audioBuffer;
            source.connect(audioContextRef.current.destination);
            source.start();
        } catch (error) { console.error("Failed to play audio:", error); }
    }, []);

    const handleSend = useCallback(async () => {
        if (input.trim() === '' || isLoading) return;

        const userMessage: ChatMessage = { sender: 'user', text: input };
        setMessages(prev => [...prev, userMessage, { sender: 'ai',}]);
        setInput('');
        setIsLoading(true);

        try{
            const responce = await api.sendMessageToAI(userId, input);
            setMessages(prev => {
                const newMessages = [...prev];
                newMessages[newMessages.length - 1] = { sender: 'ai', text: responce.text };
                return newMessages;
            });
            if (responce.audioBase64) {
                playAudio(responce.audioBase64);
            }

        }   catch (error) {
            console.error("Error sending message to AI:", error);
            setMessages(prev => {
                const newMessages = [...prev];
                newMessages[newMessages.length - 1] = { sender: 'ai', text: "Sorry, something went wrong. Please try again later." };
                return newMessages;
            });
        } finally {
            setIsLoading(false);
        }
    }, [input, isLoading, userId, playAudio]);

    return (
        <div className="fixed bottom-4 right-4">
            <button
                className="bg-blue-600 text-white p-3 rounded-full shadow-lg hover:bg-blue-700 focus:outline-none"
                onClick={() => setIsOpen(!isOpen)}
            >
                {isOpen ? 'Close Chat' : 'Chat with AI'}
            </button>

            {isOpen && (
                <div className="w-80 h-96 bg-white dark:bg-gray-800 shadow-lg rounded-lg flex flex-col mt-2">
                    <div className="flex-1 p-4 overflow-y-auto">
                        {messages.map((msg, index) => (
                            <div
                                key={index}
                                className={`mb-2 p-2 rounded ${msg.sender === 'user' ? 'bg-blue-100 text-right' : 'bg-gray-200 text-left'}`}
                            >
                                {msg.text}
                            </div>
                        ))}
                        <div ref={messagesEndRef} />
                    </div>
                    <div className="p-4 border-t border-gray-300">
                        <input
                            type="text"
                            className="w-full p-2 border border-gray-300 rounded"
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            onKeyDown={(e) => { if (e.key === 'Enter') handleSend(); }}
                            disabled={isLoading}
                            placeholder="Type your message..."
                        />
                    </div>
                </div>
            )}
        </div>
    );
};

export default AIAssistantChatbot;