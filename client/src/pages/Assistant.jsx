// client/src/pages/Assistant.jsx
import { useState, useEffect, useCallback } from "react";
import { supabase } from "../supabaseClient";
import { useSearchParams, useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar";
import StudentSidebar from "../components/StudentSidebar";
import ChatBox from "../components/ChatBox";
import PracticePanel from "../components/PracticePanel";
import MockTestPanel from "../components/MockTestPanel";
import { useIsMobile } from "../hooks/useMediaQuery";

export default function Assistant() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const requestedPhase = searchParams.get("phase");

  const activePhase = [
    "assistant",
    "practice",
    "mocktest"
  ].includes(requestedPhase)
    ? requestedPhase
    : "assistant";

  const [selectedSession, setCurrentSession] = useState(null);
  const [sessionRevision, setSessionRevision] = useState(0);

  const [isSidebarCollapsed, setIsSidebarCollapsed] =
    useState(false);

  const currentSession =
    selectedSession?.phase === activePhase
      ? selectedSession
      : null;

  useEffect(() => {
    setCurrentSession(null);
  }, [activePhase]);

  const applySessionUpdate = useCallback((updatedSession) => {
    if (!updatedSession?.id) return;

    setCurrentSession(previous => {
      if (!previous || previous.id !== updatedSession.id) {
        return previous;
      }

      // A confirmed subject lock must never be reverted
      // by an older frontend response.
      if (
        previous.subject_locked === true &&
        updatedSession.subject_locked !== true
      ) {
        return previous;
      }

      return updatedSession;
    });
  }, []);

  const refreshSession = useCallback(async (sessionId) => {
    if (!sessionId) return null;

    try {
      const { data, error } = await supabase
        .from("chat_sessions")
        .select("*")
        .eq("id", sessionId)
        .single();

      if (error) throw error;

      if (!data || data.id !== sessionId) {
        throw new Error("Invalid session refresh response");
      }

      applySessionUpdate(data);

      return data;
    } catch (error) {
      console.warn("Session synchronization failed");

      return null;
    } finally {
      setSessionRevision(previous => previous + 1);
    }
  }, [applySessionUpdate]);

  function renderPhaseContent() {
    switch (activePhase) {
      case "assistant":
        return (
          <ChatBox
            session={currentSession}
            onSessionChange={refreshSession}
          />
        );

      case "practice":
        return (
          <PracticePanel
            key={currentSession?.id || "no-session"}
            session={currentSession}
            onSessionChange={refreshSession}
          />
        );

      case "mocktest":
        return (
          <MockTestPanel
            session={currentSession}
          />
        );

      default:
        return (
          <ChatBox
            session={currentSession}
            onSessionChange={refreshSession}
          />
        );
    }
  }

  // Show sidebar for assistant AND practice phases
  const showSidebar = activePhase === "assistant" || activePhase === "practice";

  return (
    <>
      <Navbar autoHide={true} />
      <div style={{ display: "flex", height: "100vh", paddingTop: "60px", position: "relative"}}>
        {/* Sidebar - for assistant and practice phases */}
        {showSidebar && (
          <>
            {!isSidebarCollapsed && (
              <StudentSidebar
                key={activePhase}
                activePhase={activePhase}
                onSelectSession={setCurrentSession}
                onSessionUpdate={applySessionUpdate}
                isCollapsed={isSidebarCollapsed}
                setIsCollapsed={setIsSidebarCollapsed}
                currentSessionId={currentSession?.id}
                currentSession={currentSession}
                sessionRevision={sessionRevision}
              />
            )}

            {/* Toggle button - always visible when sidebar is collapsed */}
            {isSidebarCollapsed && (
              <button
                onClick={() => setIsSidebarCollapsed(false)}
                style={{
                  position: "fixed",
                  top: isMobile ? "9.5px" : "95px", // Just below navbar
                  right: isMobile ? "50px" : "50px", // Top-right
                  width: isMobile ? "40px" : "48px",
                  height: isMobile ? "40px" : "48px",
                  borderRadius: "50%", // Circle button
                  background: "linear-gradient(135deg, #95abb4f1 0%, #43606bf1 100%)",
                  color: "white",
                  border: "none",
                  boxShadow: "0 4px 12px rgba(25, 118, 210, 0.3)",
                  fontSize: isMobile ? "24px" : "20px",
                  cursor: "pointer",
                  zIndex: isMobile ? 1000 : 900,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  transition: "all 0.3s ease"
                }}
                onMouseEnter={(e) => {
                  if (!isMobile) {
                    e.currentTarget.style.transform = "translateX(-2px) scale(1.05)";
                    e.currentTarget.style.boxShadow = "0 6px 16px rgba(25, 118, 210, 0.4)";
                  }
                }}
                onMouseLeave={(e) => {
                  if (!isMobile) {
                    e.currentTarget.style.transform = "translateX(0) scale(1)";
                    e.currentTarget.style.boxShadow = "0 4px 12px rgba(25, 118, 210, 0.3)";
                  }
                }}
                title="Mostrar historial"
              >
                →
              </button>
            )}
          </>
        )}

        {/* Main Content */}
        <div style={{ 
          flex: 1, 
          marginLeft: showSidebar && !isSidebarCollapsed ? "280px" : "0",
          transition: "margin-left 0.3s ease",
          overflow: "hidden"
        }}>
          {renderPhaseContent()}
        </div>
      </div>
    </>
  );
}