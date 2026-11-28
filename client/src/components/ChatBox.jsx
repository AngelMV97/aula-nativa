// client/src/components/ChatBox.jsx
import { useState, useEffect, useRef } from "react";
import { logEvent } from "../utils/analyticsClient";
import { supabase } from "../supabaseClient";
import { useIsMobile } from "../hooks/useMediaQuery";
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:3001";

// Helper function to get character image path
const getCharacterImage = (characterName, ageGroup, state = 'default') => {
  return `/image/characters/${ageGroup}/${characterName}/${state}.png`;
};

// Character assignment based on subject (Brand Identity Guide)
const getCharacterForSubject = (subject, grade = null) => {
  // Determine age group folder based on grade
  // kid: 6-7, teen: 8-9, young_adult: 10-11
  let ageGroup = "teen"; // default
  if (grade) {
    if (grade >= 6 && grade <= 7) {
      ageGroup = "kid";
    } else if (grade >= 8 && grade <= 9) {
      ageGroup = "teen";
    } else if (grade >= 10 && grade <= 11) {
      ageGroup = "young_adult";
    }
  }

  if (!subject)
    return {
      name: "Pico",
      icon: getCharacterImage("Pico", ageGroup),
      color: "#1976D2",
    };

  const subjectLower = subject.toLowerCase();

  // 1. Lengua Castellana e Inglés → Lili (orquídea)
  if (
    subjectLower.includes("lengua") ||
    subjectLower.includes("castellana") ||
    subjectLower.includes("español") ||
    subjectLower.includes("literatura") ||
    subjectLower.includes("inglés") ||
    subjectLower.includes("ingles") ||
    subjectLower.includes("english")
  ) {
    return {
      name: "Lili",
      icon: getCharacterImage("Lili", ageGroup),
      color: "#9C27B0",
    };
  }

  // 2. Matemáticas → Maco (macaco)
  if (
    subjectLower.includes("matemática") ||
    subjectLower.includes("matematica") ||
    subjectLower.includes("matemáticas") ||
    subjectLower.includes("matematicas")
  ) {
    return {
      name: "Maco",
      icon: getCharacterImage("Maco", ageGroup),
      color: "#1976D2",
    };
  }

  // 3. Ciencias Naturales → Frailo (frailejón)
  if (
    subjectLower.includes("ciencias naturales") ||
    subjectLower.includes("biología") ||
    subjectLower.includes("biologia") ||
    subjectLower.includes("naturales")
  ) {
    return {
      name: "Frailo",
      icon: getCharacterImage("Frailo", ageGroup),
      color: "#4CAF50",
    };
  }

  // 4. Ciencias Sociales → Cerita (palma de cera)
  if (
    subjectLower.includes("sociales") ||
    subjectLower.includes("historia") ||
    subjectLower.includes("geografía") ||
    subjectLower.includes("geografia") ||
    subjectLower.includes("cívica") ||
    subjectLower.includes("civica")
  ) {
    return {
      name: "Cerita",
      icon: getCharacterImage("Cerita", ageGroup),
      color: "#FF9800",
    };
  }

  // 5. Educación Artística → Rosi (delfín rosado)
  if (
    subjectLower.includes("artística") ||
    subjectLower.includes("artistica") ||
    subjectLower.includes("arte")
  ) {
    return {
      name: "Rosi",
      icon: getCharacterImage("Rosi", ageGroup),
      color: "#E91E63",
    };
  }

  // 6. Educación Física → Yagui (jaguar)
  if (
    subjectLower.includes("educación física") ||
    subjectLower.includes("educacion fisica") ||
    subjectLower.includes("deporte") ||
    subjectLower.includes("gimnasia")
  ) {
    return {
      name: "Yagui",
      icon: getCharacterImage("Yagui", ageGroup),
      color: "#FF5722",
    };
  }

  // 7. Tecnología e Informática → Kundi (cóndor)
  if (
    subjectLower.includes("tecnología") ||
    subjectLower.includes("tecnologia") ||
    subjectLower.includes("informática") ||
    subjectLower.includes("informatica") ||
    subjectLower.includes("computación") ||
    subjectLower.includes("computacion")
  ) {
    return {
      name: "Kundi",
      icon: getCharacterImage("Kundi", ageGroup),
      color: "#3F51B5",
    };
  }

  // 8. Ética y Valores → Guiro (chigüiro)
  if (
    subjectLower.includes("ética") ||
    subjectLower.includes("etica") ||
    subjectLower.includes("valores")
  ) {
    return {
      name: "Guiro",
      icon: getCharacterImage("Guiro", ageGroup),
      color: "#795548",
    };
  }

  // 9. Química and Física → Pico (tucán)
  if (
    subjectLower.includes("química") ||
    subjectLower.includes("quimica") ||
    subjectLower.includes("física") ||
    subjectLower.includes("fisica")
  ) {
    return {
      name: "Pico",
      icon: getCharacterImage("Pico", ageGroup),
      color: "#1976D2",
    };
  }

  // 10. Religión and Filosofía → Tuko (oso de anteojos)
  if (
    subjectLower.includes("religión") ||
    subjectLower.includes("religion") ||
    subjectLower.includes("filosofía") ||
    subjectLower.includes("filosofia")
  ) {
    return {
      name: "Tuko",
      icon: getCharacterImage("Tuko", ageGroup),
      color: "#6A4F4B",
    };
  }

  // Default → Pico
  return {
    name: "Pico",
    icon: getCharacterImage("Pico", ageGroup),
    color: "#1976D2",
  };
};


async function getAuthHeader() {
  try {
    if (supabase.auth && typeof supabase.auth.getSession === "function") {
      const { data, error } = await supabase.auth.getSession();
      if (error) {
        console.warn("getSession error:", error);
        return {};
      }
      const token = data?.session?.access_token;
      if (token && token.length > 20) {
        return { Authorization: `Bearer ${token}` };
      }
    }
  } catch (e) {
    console.warn("getAuthHeader:", e);
  }
  return {};
}

function ChatBox({ session, onSessionChange }) {
  const [messages, setMessages] = useState([
    { sender: "assistant", text: "¡Hola! Soy tu asistente. ¿En qué tema necesitas ayuda?", isComplete: true },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [currentSessionId, setCurrentSessionId] = useState(session?.id || null);
  const [userGrade, setUserGrade] = useState(null);
  const [gradeLoading, setGradeLoading] = useState(true);
  const [typingMessageIndex, setTypingMessageIndex] = useState(null);
  const [displayedText, setDisplayedText] = useState("");
  const messagesEndRef = useRef(null);
  const scrollContainerRef = useRef(null);
  const shouldAutoScrollRef = useRef(true); // Track if we should auto-scroll during typing
  const isMobile = useIsMobile();
  const typingIntervalRef = useRef(null);
  const isUserScrollingRef = useRef(false);
  const scrollTimeoutRef = useRef(null);

  const character = getCharacterForSubject(session?.subject, userGrade);

  // Load user grade
  useEffect(() => {
    async function loadGrade() {
      setGradeLoading(true);
      try {
        const { data } = await supabase.auth.getSession();
        const userId = data?.session?.user?.id;
        if (userId) {
          const { data: student } = await supabase
            .from("students")
            .select("grade")
            .eq("user_id", userId)
            .single();
          if (student) {
            setUserGrade(student.grade);
          }
        }
      } catch (e) {
        console.warn("Error loading grade:", e);
      } finally {
        setGradeLoading(false);
      }
    }
    loadGrade();
  }, []);

  // Typing animation effect
  useEffect(() => {
    if (typingMessageIndex !== null) {
      const message = messages[typingMessageIndex];
      if (!message || message.isComplete) {
        setTypingMessageIndex(null);
        return;
      }

      const fullText = message.text;
      let currentIndex = 0;

      // Clear any existing interval
      if (typingIntervalRef.current) {
        clearInterval(typingIntervalRef.current);
      }

      // Start with first few characters immediately to reduce perceived delay
      const initialChars = Math.min(5, fullText.length);
      currentIndex = initialChars;
      setDisplayedText(fullText.slice(0, initialChars));

      typingIntervalRef.current = setInterval(() => {
        if (currentIndex < fullText.length) {
          // Type 2-3 characters at a time for natural speed
          const charsToAdd = Math.min(2 + Math.floor(Math.random() * 2), fullText.length - currentIndex);
          currentIndex += charsToAdd;
          setDisplayedText(fullText.slice(0, currentIndex));

          // Scroll during typing if auto-scroll is enabled
          if (shouldAutoScrollRef.current && scrollContainerRef.current) {
            scrollContainerRef.current.scrollTop = scrollContainerRef.current.scrollHeight;
          }
        } else {
          // Typing complete
          clearInterval(typingIntervalRef.current);
          typingIntervalRef.current = null;

          // Mark message as complete - this triggers ReactMarkdown with LaTeX rendering
          setMessages(prev => prev.map((msg, idx) =>
            idx === typingMessageIndex ? { ...msg, isComplete: true } : msg
          ));
          setTypingMessageIndex(null);
        }
      }, 30); // 30ms per update = ~33 chars/second

      return () => {
        if (typingIntervalRef.current) {
          clearInterval(typingIntervalRef.current);
        }
      };
    }
  }, [typingMessageIndex, messages]);

  // Scroll to bottom when messages change and are complete
  useEffect(() => {
    const lastMessage = messages[messages.length - 1];

    // Scroll for user messages immediately
    if (lastMessage?.sender === "student" && scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = scrollContainerRef.current.scrollHeight;
      return;
    }

    // For assistant messages: scroll after typing completes and KaTeX renders
    if (lastMessage?.sender === "assistant" && lastMessage?.isComplete && shouldAutoScrollRef.current) {
      // Wait for React to render the ReactMarkdown component and KaTeX to process formulas
      // Multiple scroll attempts to handle KaTeX rendering timing
      setTimeout(() => {
        if (scrollContainerRef.current) {
          scrollContainerRef.current.scrollTop = scrollContainerRef.current.scrollHeight;
        }
      }, 50);

      setTimeout(() => {
        if (scrollContainerRef.current) {
          scrollContainerRef.current.scrollTop = scrollContainerRef.current.scrollHeight;
        }
      }, 150);

      setTimeout(() => {
        if (scrollContainerRef.current) {
          scrollContainerRef.current.scrollTop = scrollContainerRef.current.scrollHeight;
        }
      }, 300);
    }
  }, [messages]);

  // Track user scrolling to prevent auto-scroll during manual scrolling
  const handleScroll = (e) => {
    const element = e.target;
    const isAtBottom = element.scrollHeight - element.scrollTop - element.clientHeight < 50;

    // If user scrolls up during typing, stop auto-scrolling
    if (typingMessageIndex !== null && !isAtBottom) {
      shouldAutoScrollRef.current = false;
    }

    // User is manually scrolling
    isUserScrollingRef.current = !isAtBottom;

    // Clear timeout and reset after user stops scrolling
    if (scrollTimeoutRef.current) {
      clearTimeout(scrollTimeoutRef.current);
    }
    scrollTimeoutRef.current = setTimeout(() => {
      isUserScrollingRef.current = false;
    }, 1000);
  };



  // Load messages when session changes
  useEffect(() => {
    if (session?.id) {
      loadSessionMessages(session.id);
      setCurrentSessionId(session.id);
    } else {
      // Reset to default welcome message if no session
      setMessages([
        { sender: "assistant", text: "¡Hola! Soy tu asistente. ¿En qué tema necesitas ayuda?" },
      ]);
      setCurrentSessionId(null);
    }
  }, [session?.id]);

  async function loadSessionMessages(sessionId) {
    try {
      const { data, error } = await supabase
        .from("chat_messages")
        .select("*")
        .eq("session_id", sessionId)
        .order("created_at", { ascending: true });

      if (error) throw error;

      if (data && data.length > 0) {
        const loadedMessages = data.map(msg => ({
          sender: msg.sender,
          text: msg.message_text,
          meta: msg.metadata
        }));
        setMessages(loadedMessages);
      } else {
        // No messages yet, start with welcome message
        setMessages([
          { sender: "assistant", text: "¡Hola! Soy tu asistente. ¿En qué tema necesitas ayuda?" },
        ]);
      }
    } catch (e) {
      console.error("Error loading session messages:", e);
      setMessages([
        { sender: "assistant", text: "¡Hola! Soy tu asistente. ¿En qué tema necesitas ayuda?" },
      ]);
    }
  }

  async function saveMessageToSession(sender, text, metadata = null) {
    if (!currentSessionId) return;

    try {
      const { error } = await supabase
        .from("chat_messages")
        .insert({
          session_id: currentSessionId,
          sender,
          message_text: text,
          metadata
        });

      if (error) throw error;

      // Update session's updated_at timestamp
      await supabase
        .from("chat_sessions")
        .update({ updated_at: new Date().toISOString() })
        .eq("id", currentSessionId);

    } catch (e) {
      console.error("Error saving message:", e);
    }
  }

  function pushMessage(msg) {
    const isAssistant = msg.sender === "assistant";
    const newMessage = {
      ...msg,
      isComplete: !isAssistant // Student messages show immediately
    };

    setMessages((prev) => [...prev, newMessage]);

    // Trigger typing animation for assistant messages
    if (isAssistant) {
      // Reset auto-scroll flag for new message if user is at bottom
      if (scrollContainerRef.current) {
        const { scrollTop, scrollHeight, clientHeight } = scrollContainerRef.current;
        const isAtBottom = scrollHeight - scrollTop - clientHeight < 50;
        shouldAutoScrollRef.current = isAtBottom;
      }

      setMessages((prev) => {
        const newIndex = prev.length - 1;
        setTypingMessageIndex(newIndex);
        setDisplayedText("");
        return prev;
      });
    }
  }

  async function callAssistant(question) {
    setLoading(true);
    const userMessage = { sender: "student", text: question };
    pushMessage(userMessage);
    
    // Save user message
    await saveMessageToSession("student", question);

    // attempt client-side log (best-effort)
    try {
      const { data } = await supabase.auth.getSession();
      const studentId = data?.session?.user?.id || null;
      logEvent({
        studentId,
        teacherId: null,
        materialId: null,
        actionType: "assistant_query_sent",
        metadata: { question, session_id: currentSessionId, subject: session?.subject },
      });
    } catch (e) {}

    try {
      const headers = { "Content-Type": "application/json", ...(await getAuthHeader()) };

      // Include session ID and subject for conversation context and material filtering
      const requestBody = { 
        question,
        sessionId: session?.id,
        subject: session?.subject
      };

      const resp = await fetch(`${API_BASE}/api/assistant/query`, {
        method: "POST",
        headers,
        body: JSON.stringify(requestBody),
      });

      if (!resp.ok) {
        const txt = await resp.text();
        const errorMsg = { sender: "assistant", text: "Lo siento, no pude procesar tu pregunta. " + txt };
        pushMessage(errorMsg);
        await saveMessageToSession("assistant", errorMsg.text);
        setLoading(false);
        return;
      }

      const json = await resp.json();
      const answer = json.answer || "No tengo una respuesta ahora.";
      const suggestions = json.suggestions || [];

      const assistantMessage = { sender: "assistant", text: answer, meta: { suggestions } };
      pushMessage(assistantMessage);
      
      // Save assistant message
      await saveMessageToSession("assistant", answer, { suggestions, sources: json.sources });

      // client log (best-effort)
      try {
        const { data } = await supabase.auth.getSession();
        const studentId = data?.session?.user?.id || null;
        await logEvent({
          studentId,
          teacherId: null,
          materialId: json.sources?.[0]?.material_id || null,
          actionType: "assistant_query_received",
          metadata: { 
            question, 
            suggestions_count: suggestions.length,
            session_id: currentSessionId,
            subject: session?.subject
          },
        });
      } catch (e) {}
    } catch (err) {
      console.error("assistant call failed:", err);
      const errorMsg = { sender: "assistant", text: "Error al contactar al asistente. Intenta nuevamente." };
      pushMessage(errorMsg);
      await saveMessageToSession("assistant", errorMsg.text);
    } finally {
      setLoading(false);
    }
  }

  const handleSend = async (e) => {
    e.preventDefault();
    const q = input.trim();
    if (!q) return;
    setInput("");
    await callAssistant(q);
  };

  const handleSuggestionClick = async (suggestion) => {
    // Don't push message here - callAssistant will do it
    await callAssistant(suggestion);
    try {
      const { data } = await supabase.auth.getSession();
      const studentId = data?.session?.user?.id || null;
      await logEvent({
        studentId,
        teacherId: null,
        materialId: null,
        actionType: "assistant_suggestion_click",
        metadata: { suggestion, session_id: currentSessionId },
      });
    } catch (e) {}
  };

  if (gradeLoading) {
    return (
      <div style={{
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%)"
      }}>
        <div style={{ textAlign: "center" }}>
          <div style={{
            width: "50px",
            height: "50px",
            border: "4px solid #e0e0e0",
            borderTopColor: "#1976D2",
            borderRadius: "50%",
            animation: "spin 1s linear infinite",
            margin: "0 auto 1rem"
          }} />
          <p style={{ color: "#666", fontSize: "16px" }}>Cargando...</p>
        </div>
        <style>{`
          @keyframes spin {
            to { transform: rotate(360deg); }
          }
        `}</style>
      </div>
    );
  }

  return (
    <div style={{ 
      height: "100vh",
      display: "flex",
      flexDirection: "column",
      background: "linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%)",
      overflow: "hidden"
    }}>
      {/* Header with Character */}
      <div style={{
        background: "white",
        boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
        borderBottom: `3px solid ${character.color}`,
        flexShrink: 0
      }}>
        <div style={{
          maxWidth: "900px",
          margin: "0 auto",
          padding: isMobile ? "0.75rem" : "1rem 2rem",
          display: "flex",
          alignItems: "center",
          gap: "1rem"
        }}>
          {/* Character Icon */}
          <div style={{
            width: isMobile ? "50px" : "60px",
            height: isMobile ? "50px" : "60px",
            borderRadius: "50%",
            // background: `linear-gradient(135deg, ${character.color}, ${character.color}dd)`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            // boxShadow: `0 4px 12px ${character.color}40`
          }}>
            <img 
              src={character.icon}
              alt={character.name}
              style={{
                width: "150%",
                height: "150%",
                objectFit: "contain"
              }}
              onError={(e) => e.target.style.display = 'none'}
            />
          </div>

          {/* Session Info */}
          <div style={{ flex: 1 }}>
            {session ? (
              <>
                <h2 style={{
                  margin: 0,
                  fontSize: isMobile ? "18px" : "22px",
                  fontWeight: "700",
                  color: "#2c3e50"
                }}>
                  {session.subject || session.title}
                </h2>
                <p style={{
                  margin: "0.25rem 0 0 0",
                  fontSize: isMobile ? "13px" : "14px",
                  color: "#7f8c8d"
                }}>
                  Asistente: {character.name}
                </p>
              </>
            ) : (
              <>
                <h2 style={{
                  margin: 0,
                  fontSize: isMobile ? "18px" : "22px",
                  fontWeight: "700",
                  color: "#2c3e50"
                }}>
                  Asistente Virtual
                </h2>
                <p style={{
                  margin: "0.25rem 0 0 0",
                  fontSize: isMobile ? "13px" : "14px",
                  color: "#7f8c8d"
                }}>
                  Crea una conversación para comenzar
                </p>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Messages Container - SCROLLABLE */}
      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        style={{
          flex: 1,
          overflowY: "auto",
          overflowX: "hidden"
        }}
      >
        <div style={{
          maxWidth: "900px",
          margin: "0 auto",
          padding: isMobile ? "0.5rem 0.7rem 2rem 0.7rem" : "2rem 1rem 2rem 1rem"
        }}>
          {messages.map((msg, index) => (
            <div 
              key={index} 
              style={{ 
                margin: "1rem 0", 
                display: "flex",
                justifyContent: msg.sender === "student" ? "flex-end" : "flex-start",
                alignItems: "flex-start",
                gap: "0.75rem"
              }}
            >
              {/* Assistant Avatar */}
              {msg.sender === "assistant" && (
                <div style={{
                  width: "36px",
                  height: "36px",
                  borderRadius: "50%",
                  background: `${character.color}20`,
                  flexShrink: 0,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  overflow: "hidden"
                }}>
                  <img 
                    src={character.icon}
                    alt={character.name}
                    style={{
                      width: "60px",
                      height: "60px",
                      objectFit: "contain",
                      top: "12px",
                      position: "relative"
                    }}
                    onError={(e) => e.target.style.display = 'none'}
                  />
                </div>
              )}

              {/* Message Bubble */}
              <div style={{
                maxWidth: isMobile ? "85%" : "70%",
                padding: "1rem 1.25rem",
                borderRadius: msg.sender === "student" 
                  ? "18px 18px 4px 18px" 
                  : "18px 18px 18px 4px",
                background: msg.sender === "student" 
                  ? "linear-gradient(135deg, #1976D2 0%, #1565C0 100%)"
                  : "white",
                color: msg.sender === "student" ? "white" : "#2c3e50",
                boxShadow: msg.sender === "student"
                  ? "0 4px 12px rgba(25, 118, 210, 0.3)"
                  : "0 2px 8px rgba(0,0,0,0.1)",
                wordBreak: "break-word",
                fontSize: isMobile ? "14px" : "15px",
                lineHeight: "1.6"
              }}>
                {msg.sender === "student" ? (
                  <div style={{ whiteSpace: "pre-wrap" }}>{msg.text}</div>
                ) : (
                  // Render formulas during typing with displayedText
                  <ReactMarkdown
                    remarkPlugins={[remarkMath]}
                    rehypePlugins={[rehypeKatex]}
                    components={{
                      p: ({node, ...props}) => <p style={{margin: '0.5em 0'}} {...props} />,
                      strong: ({node, ...props}) => <strong style={{fontWeight: 700, color: character.color}} {...props} />,
                      em: ({node, ...props}) => <em style={{fontStyle: 'italic', color: '#555'}} {...props} />,
                      code: ({node, inline, ...props}) => inline ? (
                        <code style={{background: '#f5f5f5', padding: '2px 6px', borderRadius: '4px', fontSize: '0.9em', fontFamily: 'monospace'}} {...props} />
                      ) : (
                        <pre style={{background: '#f5f5f5', padding: '1em', borderRadius: '8px', overflow: 'auto'}}>
                          <code style={{fontFamily: 'monospace', fontSize: '0.9em'}} {...props} />
                        </pre>
                      ),
                      ul: ({node, ...props}) => <ul style={{marginLeft: '1.5em', marginTop: '0.5em'}} {...props} />,
                      ol: ({node, ...props}) => <ol style={{marginLeft: '1.5em', marginTop: '0.5em'}} {...props} />,
                    }}
                  >
                    {index === typingMessageIndex && !msg.isComplete ? displayedText : msg.text}
                  </ReactMarkdown>
                )}

                {/* Suggestions - only show when typing is complete */}
                {msg.sender === "assistant" && msg.isComplete && msg.meta?.suggestions?.length > 0 && (
                  <div style={{ 
                    marginTop: "1rem",
                    paddingTop: "1rem",
                    borderTop: "1px solid #e0e0e0"
                  }}>
                    <div style={{
                      fontSize: "12px",
                      color: "#7f8c8d",
                      marginBottom: "0.5rem",
                      fontWeight: "600"
                    }}>
                      Preguntas sugeridas:
                    </div>
                    {msg.meta.suggestions.map((s, i) => (
                      <button
                        key={i}
                        onClick={() => handleSuggestionClick(s)}
                        style={{
                          marginRight: "0.5rem",
                          marginTop: "0.5rem",
                          background: character.color,
                          color: "white",
                          border: "none",
                          padding: "0.5rem 1rem",
                          borderRadius: "20px",
                          cursor: "pointer",
                          fontSize: "13px",
                          fontWeight: "500",
                          transition: "all 0.3s ease",
                          boxShadow: "0 2px 6px rgba(0,0,0,0.1)"
                        }}
                        onMouseEnter={(e) => {
                          e.target.style.transform = "translateY(-2px)";
                          e.target.style.boxShadow = "0 4px 12px rgba(0,0,0,0.15)";
                        }}
                        onMouseLeave={(e) => {
                          e.target.style.transform = "translateY(0)";
                          e.target.style.boxShadow = "0 2px 6px rgba(0,0,0,0.1)";
                        }}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Student Avatar */}
              {msg.sender === "student" && (
                <div style={{
                  width: "36px",
                  height: "36px",
                  borderRadius: "50%",
                  background: "linear-gradient(135deg, #1976D2 0%, #1565C0 100%)",
                  flexShrink: 0,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "white",
                  fontSize: "18px"
                }}>
                  👤
                </div>
              )}
            </div>
          ))}
          
          {/* Loading indicator */}
          {loading && (
            <div style={{ 
              display: "flex",
              alignItems: "flex-start",
              gap: "0.75rem",
              margin: "1rem 0"
            }}>
              <div style={{
                width: "36px",
                height: "36px",
                borderRadius: "50%",
                background: `${character.color}20`,
                flexShrink: 0,
                display: "flex",
                alignItems: "center",
                justifyContent: "center"
              }}>
                <img 
                  src={character.icon}
                  alt={character.name}
                  style={{
                    width: "28px",
                    height: "28px",
                    objectFit: "contain"
                  }}
                />
              </div>
              <div style={{
                padding: "1rem 1.25rem",
                borderRadius: "18px 18px 18px 4px",
                background: "white",
                boxShadow: "0 2px 8px rgba(0,0,0,0.1)"
              }}>
                <div style={{
                  display: "flex",
                  gap: "6px",
                  alignItems: "center"
                }}>
                  <div style={{
                    width: "8px",
                    height: "8px",
                    borderRadius: "50%",
                    background: character.color,
                    animation: "bounce 1.4s infinite ease-in-out both",
                    animationDelay: "0s"
                  }} />
                  <div style={{
                    width: "8px",
                    height: "8px",
                    borderRadius: "50%",
                    background: character.color,
                    animation: "bounce 1.4s infinite ease-in-out both",
                    animationDelay: "0.16s"
                  }} />
                  <div style={{
                    width: "8px",
                    height: "8px",
                    borderRadius: "50%",
                    background: character.color,
                    animation: "bounce 1.4s infinite ease-in-out both",
                    animationDelay: "0.32s"
                  }} />
                </div>
              </div>
            </div>
          )}
          
          <div ref={messagesEndRef} style={{ height: "1px" }} />
        </div>

        {/* Input Area - STICKY AT BOTTOM */}
        <div style={{
          position: "sticky",
          bottom: 0,
          left: 0,
          right: 0,
          background: "linear-gradient(to top, #f5f7fa 70%, transparent)",
          padding: "4.2rem 1rem",
          paddingTop: "2rem"
        }}>
          <div style={{
            maxWidth: "900px",
            margin: "0 auto"
          }}>
            <form onSubmit={handleSend} style={{ display: "flex", gap: "0.75rem", alignItems: "center" }}>
              <input
                type="text"
                value={input}
                placeholder={currentSessionId ? "Escribe tu pregunta..." : "Crea una conversación para comenzar"}
                onChange={(e) => setInput(e.target.value)}
                disabled={loading || !currentSessionId}
                style={{
                  flex: 1,
                  padding: isMobile ? "0.75rem 1rem" : "1rem 1.25rem",
                  borderRadius: "24px",
                  border: "2px solid #e0e0e0",
                  fontSize: "15px",
                  outline: "none",
                  transition: "all 0.3s ease",
                  background: (!currentSessionId || loading) ? "#f5f5f5" : "white"
                }}
                onFocus={(e) => e.target.style.borderColor = character.color}
                onBlur={(e) => e.target.style.borderColor = "#e0e0e0"}
              />
              <button
                type="submit"
                disabled={loading || !currentSessionId || !input.trim()}
                style={{
                  padding: isMobile ? "0.75rem 1.5rem" : "1rem 2rem",
                  background: (loading || !currentSessionId || !input.trim())
                    ? "#ccc"
                    : `linear-gradient(135deg, ${character.color}, ${character.color}dd)`,
                  color: "white",
                  border: "none",
                  borderRadius: "24px",
                  fontSize: "15px",
                  fontWeight: "600",
                  cursor: (loading || !currentSessionId || !input.trim()) ? "not-allowed" : "pointer",
                  transition: "all 0.3s ease",
                  boxShadow: (loading || !currentSessionId || !input.trim())
                    ? "none"
                    : `0 4px 12px ${character.color}40`,
                  minWidth: isMobile ? "80px" : "100px"
                }}
                onMouseEnter={(e) => {
                  if (!loading && currentSessionId && input.trim()) {
                    e.target.style.transform = "translateY(-2px)";
                    e.target.style.boxShadow = `0 6px 16px ${character.color}60`;
                  }
                }}
                onMouseLeave={(e) => {
                  e.target.style.transform = "translateY(0)";
                  e.target.style.boxShadow = `0 4px 12px ${character.color}40`;
                }}
              >
                {loading ? "..." : "Enviar"}
              </button>
            </form>

            {!currentSessionId && (
              <div style={{
                marginTop: "0.75rem",
                fontSize: "13px",
                color: "#7f8c8d",
                textAlign: "center",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "0.5rem"
              }}>
                <span>ℹ️</span>
                <span>Crea una nueva conversación desde el menú lateral para comenzar</span>
              </div>
            )}
          </div>
        </div>
      </div>

      <style>{`
        @keyframes bounce {
          0%, 80%, 100% { transform: scale(0); }
          40% { transform: scale(1); }
        }
      `}</style>
    </div>
  );
}

export default ChatBox;