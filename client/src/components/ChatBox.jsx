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

// ========================================================
// Chat message helpers
// ========================================================

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function createWelcomeMessage() {
  return {
    id: "local-welcome",
    sender: "assistant",
    text: "¡Hola! Soy tu asistente. ¿En qué tema necesitas ayuda?",
    isComplete: true,
  };
}

function isObject(value) {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value)
  );
}

function mapStoredMessage(
  message,
  isComplete = true
) {
  return {
    id: message.id,
    sessionId: message.session_id,
    sender: message.sender,
    text: message.message_text,
    meta: message.metadata,
    createdAt: message.created_at,
    isComplete,
  };
}

function validateAssistantResponse(
  response,
  expectedSessionId
) {
  const message = response?.message;

  if (
    response?.ok !== true ||
    !isObject(message) ||
    typeof message.id !== "string" ||
    !UUID_PATTERN.test(message.id) ||
    message.session_id !== expectedSessionId ||
    message.sender !== "assistant" ||
    typeof message.message_text !== "string" ||
    message.message_text.trim().length === 0 ||
    !isObject(message.metadata) ||
    !Array.isArray(message.metadata.suggestions) ||
    !message.metadata.suggestions.every(
      suggestion => typeof suggestion === "string"
    ) ||
    !Array.isArray(message.metadata.sources) ||
    typeof message.metadata.used_rag !== "boolean" ||
    typeof message.created_at !== "string" ||
    Number.isNaN(Date.parse(message.created_at))
  ) {
    throw new Error(
      "Invalid authoritative assistant response"
    );
  }

  return message;
}

function getAssistantErrorMessage(status) {
  switch (status) {
    case 400:
      return "No se pudo procesar la consulta. Revisa tu pregunta.";

    case 401:
      return "Tu sesión de acceso no es válida. Inicia sesión nuevamente.";

    case 403:
      return "No tienes autorización para realizar esta consulta.";

    case 404:
      return "La conversación ya no está disponible.";

    case 429:
      return "Has realizado demasiadas consultas. Intenta más tarde.";

    case 503:
      return "El asistente no está disponible temporalmente. Intenta más tarde.";

    default:
      return "No se pudo completar la consulta al asistente.";
  }
}

function ChatBox({ session, onSessionChange }) {
  return (
    <SessionChatBox
      key={session?.id || "no-session"}
      session={session}
      onSessionChange={onSessionChange}
    />
  );
}

function SessionChatBox({ session, onSessionChange }) {
  const [messages, setMessages] = useState(
    () => [createWelcomeMessage()]
  );

  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(
    Boolean(session?.id)
  );
  const [historyFailed, setHistoryFailed] = useState(false);
  const [requestError, setRequestError] = useState(null);

  const currentSessionId = session?.id || null;

  const [userGrade, setUserGrade] = useState(null);
  const [gradeLoading, setGradeLoading] = useState(true);
  const [displayedText, setDisplayedText] = useState("");

  const messagesEndRef = useRef(null);
  const scrollContainerRef = useRef(null);
  const shouldAutoScrollRef = useRef(true);

  const isMobile = useIsMobile();

  const typingIntervalRef = useRef(null);
  const isUserScrollingRef = useRef(false);
  const scrollTimeoutRef = useRef(null);

  const mountedRef = useRef(false);
  const requestInFlightRef = useRef(false);

  // Derive typing state from the actual message list.
  const pendingTypingIndex = messages.findIndex(
    message =>
      message.sender === "assistant" &&
      message.isComplete === false
  );

  const typingMessageIndex =
    pendingTypingIndex === -1
      ? null
      : pendingTypingIndex;

  const interactionDisabled =
    loading ||
    historyLoading ||
    historyFailed ||
    typingMessageIndex !== null ||
    !currentSessionId;

  const character = getCharacterForSubject(session?.subject, userGrade);

  // Track component lifetime and clean up local timers.
  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;

      if (typingIntervalRef.current) {
        clearInterval(typingIntervalRef.current);
        typingIntervalRef.current = null;
      }

      if (scrollTimeoutRef.current) {
        clearTimeout(scrollTimeoutRef.current);
        scrollTimeoutRef.current = null;
      }
    };
  }, []);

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

  // ========================================================
  // Typing animation effect
  // ========================================================

  useEffect(() => {
    if (typingMessageIndex === null) {
      return;
    }

    const message = messages[typingMessageIndex];

    if (!message || message.isComplete) {
      return;
    }

    const messageId = message.id;
    const fullText = message.text;

    let currentIndex = Math.min(
      5,
      fullText.length
    );

    setDisplayedText(
      fullText.slice(0, currentIndex)
    );

    if (typingIntervalRef.current) {
      clearInterval(typingIntervalRef.current);
    }

    const interval = setInterval(() => {
      if (currentIndex < fullText.length) {
        const charsToAdd = Math.min(
          2 + Math.floor(Math.random() * 2),
          fullText.length - currentIndex
        );

        currentIndex += charsToAdd;

        setDisplayedText(
          fullText.slice(0, currentIndex)
        );

        if (
          shouldAutoScrollRef.current &&
          scrollContainerRef.current
        ) {
          scrollContainerRef.current.scrollTop =
            scrollContainerRef.current.scrollHeight;
        }
      } else {
        clearInterval(interval);
        typingIntervalRef.current = null;

        setMessages(previous =>
          previous.map(message =>
            message.id === messageId
              ? {
                  ...message,
                  isComplete: true,
                }
              : message
          )
        );
      }
    }, 30);

    typingIntervalRef.current = interval;

    return () => {
      clearInterval(interval);

      if (typingIntervalRef.current === interval) {
        typingIntervalRef.current = null;
      }
    };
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

  // ========================================================
  // Load authoritative session history
  // ========================================================

  useEffect(() => {
    let cancelled = false;

    async function loadSessionMessages() {
      if (!currentSessionId) {
        setMessages([createWelcomeMessage()]);
        setHistoryLoading(false);
        setHistoryFailed(false);
        return;
      }

      setHistoryLoading(true);
      setHistoryFailed(false);
      setRequestError(null);

      try {
        const { data, error } = await supabase
          .from("chat_messages")
          .select(
            "id, session_id, sender, message_text, metadata, created_at"
          )
          .eq("session_id", currentSessionId)
          .order("created_at", {
            ascending: true,
            nullsFirst: false,
          })
          .order("id", {
            ascending: true,
          });

        if (error) {
          throw error;
        }

        if (cancelled || !mountedRef.current) {
          return;
        }

        const loadedMessages = (data || []).map(
          message => mapStoredMessage(message, true)
        );

        setMessages(
          loadedMessages.length > 0
            ? loadedMessages
            : [createWelcomeMessage()]
        );
      } catch (error) {
        if (cancelled || !mountedRef.current) {
          return;
        }

        console.error(
          "Error loading session messages:",
          error
        );

        setMessages([]);
        setHistoryFailed(true);

        setRequestError(
          "No se pudo cargar el historial. Vuelve a abrir la conversación."
        );
      } finally {
        if (!cancelled && mountedRef.current) {
          setHistoryLoading(false);
        }
      }
    }

    loadSessionMessages();

    return () => {
      cancelled = true;
    };
  }, [currentSessionId]);

  // ========================================================
  // Persist student messages only
  // ========================================================

  async function saveMessageToSession(
    sessionId,
    text
  ) {
    if (
      typeof sessionId !== "string" ||
      !UUID_PATTERN.test(sessionId) ||
      typeof text !== "string" ||
      text.trim().length === 0
    ) {
      throw new Error(
        "Invalid student message"
      );
    }

    const { data, error } = await supabase
      .from("chat_messages")
      .insert({
        session_id: sessionId,
        sender: "student",
        message_text: text,
        metadata: null,
      })
      .select(
        "id, session_id, sender, message_text, metadata, created_at"
      )
      .single();

    if (error) {
      throw error;
    }

    if (
      !data ||
      typeof data.id !== "string" ||
      !UUID_PATTERN.test(data.id) ||
      data.session_id !== sessionId ||
      data.sender !== "student" ||
      data.message_text !== text
    ) {
      throw new Error(
        "Invalid persisted student message"
      );
    }

    // Preserve ordering for sessions that already
    // contain educational content.
    if (session?.subject_locked === true) {
      try {
        const { error: updateError } = await supabase
          .from("chat_sessions")
          .update({
            updated_at: new Date().toISOString(),
          })
          .eq("id", sessionId);

        if (updateError) {
          console.warn(
            "Student session timestamp update failed"
          );
        }
      } catch {
        console.warn(
          "Student session timestamp update failed"
        );
      }
    }

    // Recover the authoritative subject-lock state.
    try {
      await onSessionChange?.(sessionId);
    } catch {
      console.warn(
        "Session synchronization failed after message persistence"
      );
    }

    return data;
  }

  function pushMessage(message) {
    if (!mountedRef.current) {
      return;
    }

    const isAssistant =
      message.sender === "assistant";

    const newMessage = {
      ...message,
      isComplete: !isAssistant,
    };

    if (isAssistant) {
      setDisplayedText("");

      if (scrollContainerRef.current) {
        const {
          scrollTop,
          scrollHeight,
          clientHeight,
        } = scrollContainerRef.current;

        shouldAutoScrollRef.current =
          scrollHeight - scrollTop - clientHeight < 50;
      }
    }

    setMessages(previous => {
      // Do not display the same persisted message twice.
      if (
        previous.some(
          item => item.id === newMessage.id
        )
      ) {
        return previous;
      }

      return [...previous, newMessage];
    });
  }

  // ========================================================
  // Authoritative assistant request
  // ========================================================

  async function callAssistant(question) {
    const normalizedQuestion =
      typeof question === "string"
        ? question.trim()
        : "";

    const requestSessionId = currentSessionId;
    const requestSubject = session?.subject || null;

    if (
      !normalizedQuestion ||
      interactionDisabled ||
      requestInFlightRef.current ||
      !requestSessionId ||
      !mountedRef.current
    ) {
      return false;
    }

    // Synchronous guard against duplicate submissions.
    requestInFlightRef.current = true;

    setLoading(true);
    setRequestError(null);

    let studentMessageSaved = false;
    let requestDispatched = false;

    try {
      // ----------------------------------------------------
      // 01. Verify authentication
      // ----------------------------------------------------

      const authHeaders = await getAuthHeader();

      if (!mountedRef.current) {
        return false;
      }

      if (!authHeaders.Authorization) {
        setRequestError(
          getAssistantErrorMessage(401)
        );

        return false;
      }

      // ----------------------------------------------------
      // 02. Persist the student message
      // ----------------------------------------------------

      const storedStudentMessage =
        await saveMessageToSession(
          requestSessionId,
          normalizedQuestion
        );

      studentMessageSaved = true;

      if (!mountedRef.current) {
        return false;
      }

      pushMessage(
        mapStoredMessage(
          storedStudentMessage,
          true
        )
      );

      // ----------------------------------------------------
      // 03. Best-effort client telemetry
      // ----------------------------------------------------

      try {
        const { data } =
          await supabase.auth.getSession();

        const studentId =
          data?.session?.user?.id || null;

        if (studentId && mountedRef.current) {
          Promise.resolve(
            logEvent({
              studentId,
              teacherId: null,
              materialId: null,
              actionType: "assistant_query_sent",
              metadata: {
                question: normalizedQuestion,
                session_id: requestSessionId,
                subject: requestSubject,
              },
            })
          ).catch(() => {});
        }
      } catch {
        // Telemetry must not block the assistant.
      }

      if (!mountedRef.current) {
        return false;
      }

      // ----------------------------------------------------
      // 04. Request the authoritative response
      // ----------------------------------------------------

      requestDispatched = true;

      const response = await fetch(
        `${API_BASE}/api/assistant/query`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...authHeaders,
          },
          body: JSON.stringify({
            question: normalizedQuestion,
            sessionId: requestSessionId,
          }),
        }
      );

      if (!response.ok) {
        if (mountedRef.current) {
          setRequestError(
            getAssistantErrorMessage(
              response.status
            )
          );
        }

        return false;
      }

      const json = await response.json();

      // ----------------------------------------------------
      // 05. Validate the persisted database message
      // ----------------------------------------------------

      const storedAssistantMessage =
        validateAssistantResponse(
          json,
          requestSessionId
        );

      if (!mountedRef.current) {
        // The backend may have persisted the response.
        // Do not update an abandoned conversation.
        return false;
      }

      // ----------------------------------------------------
      // 06. Display without inserting again
      // ----------------------------------------------------

      pushMessage(
        mapStoredMessage(
          storedAssistantMessage,
          false
        )
      );

      // ----------------------------------------------------
      // 07. Best-effort client telemetry
      // ----------------------------------------------------

      try {
        const { data } =
          await supabase.auth.getSession();

        const studentId =
          data?.session?.user?.id || null;

        if (studentId && mountedRef.current) {
          Promise.resolve(
            logEvent({
              studentId,
              teacherId: null,
              materialId:
                storedAssistantMessage
                  .metadata
                  .sources?.[0]
                  ?.material_id || null,
              actionType: "assistant_query_received",
              metadata: {
                question: normalizedQuestion,
                suggestions_count:
                  storedAssistantMessage
                    .metadata
                    .suggestions.length,
                session_id: requestSessionId,
                subject: requestSubject,
              },
            })
          ).catch(() => {});
        }
      } catch {
        // Telemetry must not invalidate a saved response.
      }

      return true;
    } catch (error) {
      console.error(
        "Assistant request failed:",
        error
      );

      if (mountedRef.current) {
        if (!studentMessageSaved) {
          setRequestError(
            "No se pudo confirmar el guardado de tu pregunta. Vuelve a abrir la conversación antes de intentarlo nuevamente."
          );
        } else if (requestDispatched) {
          setRequestError(
            "No se pudo confirmar la respuesta del asistente. Vuelve a abrir la conversación para comprobar si se guardó."
          );
        } else {
          setRequestError(
            "Tu pregunta se guardó, pero no se pudo completar la consulta."
          );
        }
      }

      return false;
    } finally {
      requestInFlightRef.current = false;

      if (mountedRef.current) {
        setLoading(false);
      }
    }
  }

  const handleSend = async (event) => {
    event.preventDefault();

    const question = input.trim();

    if (
      !question ||
      interactionDisabled ||
      requestInFlightRef.current
    ) {
      return;
    }

    setInput("");

    await callAssistant(question);
  };

  const handleSuggestionClick = async (
    suggestion
  ) => {
    if (
      typeof suggestion !== "string" ||
      !suggestion.trim() ||
      interactionDisabled ||
      requestInFlightRef.current
    ) {
      return;
    }

    const suggestionSessionId =
      currentSessionId;

    const completed =
      await callAssistant(suggestion);

    if (!completed || !mountedRef.current) {
      return;
    }

    try {
      const { data } =
        await supabase.auth.getSession();

      const studentId =
        data?.session?.user?.id || null;

      if (studentId && mountedRef.current) {
        Promise.resolve(
          logEvent({
            studentId,
            teacherId: null,
            materialId: null,
            actionType: "assistant_suggestion_click",
            metadata: {
              suggestion,
              session_id: suggestionSessionId,
            },
          })
        ).catch(() => {});
      }
    } catch {
      // Best-effort telemetry.
    }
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
          {historyLoading && (
            <div
              role="status"
              style={{
                textAlign: "center",
                padding: "1rem",
                color: "#7f8c8d",
                fontSize: "14px",
              }}
            >
              Cargando conversación...
            </div>
          )}
          {messages.map((msg, index) => (
            <div 
              key={msg.id}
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
                {msg.sender === "assistant" &&
                  msg.isComplete &&
                  Array.isArray(msg.meta?.suggestions) &&
                  msg.meta.suggestions.length > 0 && (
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
                    {msg.meta.suggestions
                      .filter(s => typeof s === "string" && s.trim())
                      .map((s, i) => (
                      <button
                        key={i}
                        type="button"
                        disabled={interactionDisabled}
                        onClick={() => handleSuggestionClick(s)}
                        style={{
                          marginRight: "0.5rem",
                          marginTop: "0.5rem",
                          background: character.color,
                          color: "white",
                          border: "none",
                          padding: "0.5rem 1rem",
                          borderRadius: "20px",
                          cursor: interactionDisabled
                            ? "not-allowed"
                            : "pointer",

                          opacity: interactionDisabled
                            ? 0.55
                            : 1,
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
          
          {requestError && (
            <div
              role="alert"
              style={{
                margin: "1rem 0",
                padding: "0.85rem 1rem",
                border: "1px solid #efcaca",
                borderRadius: "12px",
                background: "#fff5f5",
                color: "#a93232",
                fontSize: "14px",
                lineHeight: "1.5",
                display: "flex",
                alignItems: "flex-start",
                gap: "0.75rem",
              }}
            >
              <span style={{ flex: 1 }}>
                {requestError}
              </span>

              {!historyFailed && (
                <button
                  type="button"
                  aria-label="Cerrar aviso"
                  onClick={() => setRequestError(null)}
                  style={{
                    border: "none",
                    background: "transparent",
                    color: "#a93232",
                    fontSize: "18px",
                    cursor: "pointer",
                    padding: 0,
                  }}
                >
                  ×
                </button>
              )}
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
                placeholder={
                  !currentSessionId
                    ? "Crea una conversación para comenzar"
                    : historyLoading
                      ? "Cargando conversación..."
                      : historyFailed
                        ? "Historial no disponible"
                        : "Escribe tu pregunta..."
                }
                onChange={(e) => setInput(e.target.value)}
                disabled={interactionDisabled}
                style={{
                  flex: 1,
                  padding: isMobile ? "0.75rem 1rem" : "1rem 1.25rem",
                  borderRadius: "24px",
                  border: "2px solid #e0e0e0",
                  fontSize: "15px",
                  outline: "none",
                  transition: "all 0.3s ease",
                  background: interactionDisabled ? "#f5f5f5" : "white"
                }}
                onFocus={(e) => e.target.style.borderColor = character.color}
                onBlur={(e) => e.target.style.borderColor = "#e0e0e0"}
              />
              <button
                type="submit"
                disabled={interactionDisabled || !input.trim()}
                style={{
                  padding: isMobile ? "0.75rem 1.5rem" : "1rem 2rem",
                  background: interactionDisabled || !input.trim()
                    ? "#ccc"
                    : `linear-gradient(135deg, ${character.color}, ${character.color}dd)`,
                  color: "white",
                  border: "none",
                  borderRadius: "24px",
                  fontSize: "15px",
                  fontWeight: "600",
                  cursor: interactionDisabled || !input.trim() ? "not-allowed" : "pointer",
                  transition: "all 0.3s ease",
                  boxShadow: interactionDisabled || !input.trim()
                    ? "none"
                    : `0 4px 12px ${character.color}40`,
                  minWidth: isMobile ? "80px" : "100px"
                }}
                onMouseEnter={(e) => {
                  if (!interactionDisabled && input.trim()) {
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