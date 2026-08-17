import { useEffect, useRef, useState } from "react";
import AgoraRTC from "agora-rtc-sdk-ng";

const appId = import.meta.env.VITE_AGORA_APP_ID;
const channelName = "lifefix-demo";

function App() {
  const clientRef = useRef(null);
  const joinedRef = useRef(false);
  const localAudioTrackRef = useRef(null);
  const localVideoTrackRef = useRef(null);

  const [joined, setJoined] = useState(false);
  const [micOn, setMicOn] = useState(true);
  const [cameraOn, setCameraOn] = useState(true);
  const [status, setStatus] = useState("Not connected");
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [messages, setMessages] = useState([]);
  const aiReplyTimerRef = useRef(null);
  const getOrCreateUid = () => {
    let uid = sessionStorage.getItem("agora_uid");

    if (!uid) {
      uid = String(Math.floor(Math.random() * 900000) + 100000);
      sessionStorage.setItem("agora_uid", uid);
    }

    return uid;
  };
  // ==================================================
  // START AI AGENT
  // ==================================================

  const startAgent = async () => {
    try {
      setStatus("Starting LifeFix AI...");

      const response = await fetch(
        "https://lifefix-ai.onrender.com/api/start-agent",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            uid: sessionStorage.getItem("agora_uid"),
          }),
        }
      );

      const data = await response.json();

      console.log("🤖 Agent response:", data);

      if (!response.ok) {
        console.error("Agora Agent Error:", data);

        throw new Error(
          data?.detail || "Failed to start AI agent"
        );
      }

      console.log(
        "✅ LifeFix AI Agent started:",
        data
      );

      return true;
    } catch (error) {
      console.error(
        "❌ Agent start error:",
        error
      );

      setStatus("Could not start AI agent");

      return false;
    }
  };

  // ==================================================
  // GET USER TOKEN
  // ==================================================

  
    const getUserToken = async () => {
  // Create one unique UID for this browser tab/session

  const uid = getOrCreateUid();

  console.log("👤 Requesting token for UID:", uid);

  const response = await fetch(
    `https://lifefix-ai.onrender.com/api/rtc-token?uid=${uid}`
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data?.error || "Could not get RTC token"
    );
  }

  console.log("👤 User UID received:", data.uid);
  console.log("🔐 RTC token received");

  return data;
};

  // ==================================================
  // JOIN CHANNEL
  // ==================================================

  async function joinChannel() {

   if (joinedRef.current  || clientRef.current ) {
      console.warn(
        "Already joined. Ignoring join request."
      );
      return;
    }
      try {
        setStatus("Starting AI Mentor...");

        if (!appId) {
          throw new Error(
            "VITE_AGORA_APP_ID is missing"
          );
        }
        const userUid = getOrCreateUid();
        console.log("👤 Browser user UID:", userUid);

        // Start AI agent
        const agentStarted = await startAgent();

        if (!agentStarted) {
          return;
        }

        console.log("⏳ Waiting for AI Agent...");

        await new Promise((resolve) => setTimeout(resolve, 1500)
        );

        // Get user token
        const tokenData = await getUserToken();

        const token = tokenData.token;
       const tokenUid = Number(tokenData.uid);
       console.log("🔐 Token UID:", tokenUid);

        console.log(
          "👤 Joining as UID:",
          userUid
        );

        // Create Agora client
        const client = AgoraRTC.createClient({
          mode: "rtc",
          codec: "vp8",
        });

        clientRef.current = client;



        client.on("stream-message", (uid, payload) => {
  try {
    const text = new TextDecoder().decode(payload);
console.log("🔴 RAW STREAM:", text);

const parts = text.split("|");

console.log("🟡 PARTS:", parts);

if (parts.length >= 4) {
  try {
    const base64Data = parts.slice(3).join("|");
    const decoded = atob(base64Data);

    console.log("🟢 DECODED:", decoded);

    try {
      const parsed = JSON.parse(decoded);

      console.log("🔵 OBJECT:", parsed?.object);
      console.log("🔵 DATA TYPE:", parsed?.data_type);
      console.log("🔵 TEXT:", parsed?.text);
      console.log("🔵 FULL:", parsed);
    } catch {
      console.log("⚠️ Decoded data is not JSON:", decoded);
    }
  } catch (e) {
    console.error("❌ Decode failed:", e);
  }
}
    console.log("📨 Stream message received:", text);

    let decodedText = text;

    // ========================================
    // 1. DECODE AGORA STREAM FORMAT
    // ========================================

try {
  const parts = text.split("|");

  // Format:
  // id | part | total | base64-data
  if (parts.length >= 4) {
    const base64Data = parts.slice(3).join("|");

    decodedText = atob(base64Data);

    console.log("✅ Base64 decoded:", decodedText);
  }
} catch (error) {
  joinedRef.current = false;
  console.error(
    "❌ Base64 decoding error:",
    error
  );
}


// =========================================
// 2. PARSE TRANSCRIPT WORD ARRAY
// =========================================
try {
  // Transcript format:
  // 42, {"stable":true}, {"word":"hello",...}, {"word":" ",...}

  if (decodedText.startsWith("42,")) {
    const wordData = decodedText.substring(3).trim();

    const words = JSON.parse(`[${wordData}]`);

    const transcript = words
      .filter(item => item.word !== undefined)
      .map(item => item.word)
      .join("");

    console.log("🗣️ TRANSCRIPT:", transcript);

    if (transcript.trim()) {
      console.log("✅ USER SAID:", transcript);
    }
  } else {
    // Normal JSON messages such as message.state
    const parsed = JSON.parse(decodedText);

    console.log("========== FULL AGENT MESSAGE ==========");
    console.log(parsed);
    console.log("object:", parsed?.object);
    console.log("data_type:", parsed?.data_type);
    console.log("state:", parsed?.state);
    console.log("text:", parsed?.text);
    console.log("content:", parsed?.content);
    console.log("message:", parsed?.message);
    console.log("transcript:", parsed?.transcript);
    console.log("========================================");
  }
} catch (error) {
  console.error("❌ Message parsing error:", error);
  console.log("Raw decoded:", decodedText);
}

    // ========================================
    // 2. PARSE MESSAGE
    // ========================================
    
        console.warn(
          "⚠️ Payload is incomplete/not JSON:",
          decodedText
        );

      
// ============================================
// 2. PARSE MESSAGE
// ============================================

let message = null;

// First try normal JSON
try {
    message = JSON.parse(decodedText);

    console.log("✅ Parsed message:", message);
    console.log("🔍 MESSAGE OBJECT:", message?.object);
    console.log("🔍 MESSAGE DATA TYPE:", message?.data_type);
    console.log("🔍 MESSAGE TEXT:", message?.text);
    console.log("🔍 FULL MESSAGE:", message);
} catch (error) {

    console.warn(
        "⚠️ JSON parse failed. Checking word-array format..."
    );

    // Try word-array format
    try {
        const words = JSON.parse(`[${decodedText}]`);

        if (Array.isArray(words)) {
            message = {
                object: "user.transcription",
                text: words
                    .map(word => word.word || "")
                    .join("")
                    .trim(),
                final: words.every(word => word.stable === true)
            };

            console.log("✅ Word-array parsed:", message);
        }
    } catch (wordError) {

        console.warn(
            "⚠️ Stream payload is incomplete/non-JSON:",
            decodedText
        );

        // Ignore this individual incomplete message
        return;
    }
}

   

    // ========================================
    // 3. NORMALIZE SINGLE WORD MESSAGE
    // ========================================
    if (message?.word) {
      message = {
        data_type: "transcribe",
        words: [message],
      };
    }

    // ========================================
    // 4. NORMALIZE ARRAY MESSAGE
    // ========================================
    if (Array.isArray(message)) {
      message = {
        data_type: "transcribe",
        words: message,
      };
    }

    console.log("📦 Parsed message:", message);


// ========================================
// 5. USER TRANSCRIPTION
// ========================================

if (message?.object === "user.transcription" && message?.text) {
  const transcriptText = message.text.trim();

  if (!transcriptText) {
    return;
  }

  const messageId =
    `${message.turn_id || Date.now()}-user`;

  const isFinal = message.final === true;

  console.log("👤 User transcript:", transcriptText);

  setMessages((prev) => {
    const last = prev[prev.length - 1];

    // Update the current unfinished user message
    if (last?.role === "user" && !last.final) {
      return [
        ...prev.slice(0, -1),
        {
          ...last,
          text: transcriptText,
          id: messageId,
          final: isFinal,
        },
      ];
    }

    // Create a new user message
    return [
      ...prev,
      {
        role: "user",
        text: transcriptText,
        id: messageId,
        final: isFinal,
      },
    ];
  });

  return;
}

// ========================================
// 6. AI TRANSCRIPTION
// ========================================
if (
  message?.object === "assistant.transcription" &&
  message?.text
) {
  const transcriptText = message.text.trim();

  if (!transcriptText) {
    return;
  }

  const messageId =
    `${message.turn_id || Date.now()}-assistant`;

  console.log("🤖 AI transcript:", transcriptText);

  setMessages((prev) => {
    const existingIndex = prev.findIndex(
      (item) => item.id === messageId
    );

    // Update existing AI message
    if (existingIndex !== -1) {
      const updated = [...prev];

      updated[existingIndex] = {
        ...updated[existingIndex],
        role: "assistant",
        text: transcriptText,
        id: messageId,
      };

      return updated;
    }

    // Create new AI message
    return [
      ...prev,
      {
        role: "assistant",
        text: transcriptText,
        id: messageId,
      },
    ];
  });

  return;
}

// ========================================
// 7. OTHER AGORA MESSAGES
// ========================================
if (message?.object === "message.state") {
  console.log(
    "ℹ️ Message state:",
    message.state
  );

  return;
}

    console.log(
      "ℹ️ Unhandled stream message:",
      message
    );

  } catch (error) {
    console.error(
      "❌ Stream message processing error:",
      error
    );
  }
});
        // ==================================================
        // REMOTE USER PUBLISHED
        // ==================================================
        client.on(
          "user-published",
          async (user, mediaType) => {
            try {
              console.log(
                "📡 Remote user published:",
                user.uid,
                mediaType
              );

              await client.subscribe(
                user,
                mediaType
              );

              console.log(
                "✅ Subscribed:",
                user.uid,
                mediaType
              );

              // AI AUDIO
              if (mediaType === "audio") {
                console.log(
                  "🔊 AI AUDIO RECEIVED"
                );

                if (user.audioTrack) {
                  user.audioTrack.play();

                  console.log(
                    "🔊 AI audio playing"
                  );
                }
              }

              // AI VIDEO
              if (mediaType === "video") {
                console.log(
                  "📹 AI video received"
                );

                if (user.videoTrack) {
                  user.videoTrack.play(
                    "remote-video"
                  );
                }
              }
            } catch (error) {
              console.error(
                "❌ Remote subscribe error:",
                error
              );
            }
          }
        );

        // ==================================================
        // USER JOINED
        // ==================================================
        client.on(
          "user-joined",
          (user) => {
            console.log(
              "👤 Remote user joined:",
              user.uid
            );
          }
        );

        // ==================================================
        // USER LEFT
        // ==================================================
        client.on(
          "user-left",
          (user) => {
            console.log(
              "👋 Remote user left:",
              user.uid
            );
          }
        );

        // ==================================================
        // CONNECTION STATE
        // ==================================================
        client.on(
          "connection-state-change",
          (
            curState,
            prevState,
            reason
          ) => {
            console.log(
              "🔌 Agora:",
              prevState,
              "→",
              curState,
              reason
            );
          }
        );

        // ==================================================
        // JOIN CHANNEL
        // ==================================================
        const joinedUid = await client.join(
          appId,
          channelName,
          token,
          Number(tokenData.uid)
        );

        console.log(
          "✅ User joined Agora channel"
        );

        console.log(
          "👤 My UID:",
          joinedUid
        );

        // ==================================================
        // MICROPHONE
        // ==================================================
        console.log(
          "🎙️ Requesting microphone..."
        );

        const microphoneTrack = await AgoraRTC.createMicrophoneAudioTrack({
          encoderConfig: "music_standard",
        });

        console.log(
          "✅ Microphone created"
        );

        localAudioTrackRef.current =
          microphoneTrack;

        await microphoneTrack.setEnabled(true);

        console.log(
          "🎙️ Microphone enabled"
        );

        // ==================================================
        // CAMERA
        // ==================================================
        console.log(
          "📷 Requesting camera..."
        );

        const cameraTrack = await AgoraRTC.createCameraVideoTrack();

        console.log(
          "✅ Camera created"
        );

        localVideoTrackRef.current =
          cameraTrack;

        cameraTrack.play("local-video");

        // ==================================================
        // PUBLISH MICROPHONE
        // ==================================================
        console.log(
          "🎙️ Publishing microphone..."
        );

        await client.publish(
          microphoneTrack
        );

        console.log(
          "✅ MICROPHONE PUBLISHED"
        );

        // ==================================================
        // PUBLISH CAMERA
        // ==================================================
        console.log(
          "📷 Publishing camera..."
        );

        await client.publish(
          cameraTrack
        );

        console.log(
          "✅ CAMERA PUBLISHED"
        );

        // ==================================================
        // AUDIO VOLUME
        // ==================================================
        try {
          await client.enableAudioVolumeIndicator();

          client.on(
            "volume-indicator",
            (volumes) => {
              let speaking = false;

              volumes.forEach((volume) => {
                if (volume.level > 30) {
                  speaking = true;

                  console.log(
                    "🎙️ Audio level:",
                    volume.uid,
                    volume.level
                  );
                }
              });

              setIsSpeaking(speaking);
            }
          );

          console.log(
            "✅ Audio volume indicator enabled"
          );
        } catch (error) {
          console.warn(
            "Volume indicator unavailable:",
            error
          );
        }

        // ==================================================
        // READY
        // ==================================================
        setMicOn(true);
        setCameraOn(true);
        setJoined(true);
        setStatus("LifeFix AI is listening");

      } catch (error) {
        console.error(
          "❌ Connection error:",
          error
        );

        setStatus(
          "Connection failed: " +
          (error?.message || "Unknown error")
        );
      }
    }

  // ==================================================
  // MICROPHONE TOGGLE
  // ==================================================

  const toggleMic = async () => {
    const track =
      localAudioTrackRef.current;

    if (!track) {
      return;
    }

    const newState = !micOn;

    await track.setEnabled(newState);

    setMicOn(newState);

    console.log(
      "🎙️ Microphone:",
      newState ? "ON" : "OFF"
    );
  };

  // ==================================================
  // CAMERA TOGGLE
  // ==================================================

  const toggleCamera = async () => {
    const track =
      localVideoTrackRef.current;

    if (!track) {
      return;
    }

    const newState = !cameraOn;

    await track.setEnabled(newState);

    setCameraOn(newState);

    console.log(
      "📷 Camera:",
      newState ? "ON" : "OFF"
    );
  };

  // ==================================================
  // LEAVE CHANNEL
  // ==================================================

  const leaveChannel = async () => {
    try {
      console.log(
        "Leaving Agora channel..."
      );

      if (localAudioTrackRef.current) {
        localAudioTrackRef.current.stop();
        localAudioTrackRef.current.close();

        localAudioTrackRef.current = null;
      }

      if (localVideoTrackRef.current) {
        localVideoTrackRef.current.stop();
        localVideoTrackRef.current.close();

        localVideoTrackRef.current = null;
      }

      if (clientRef.current) {
        await clientRef.current.leave();

        clientRef.current = null;
      }

      setJoined(false);
      setMicOn(true);
      setCameraOn(true);
      setIsSpeaking(false);
      setStatus("Disconnected");

      console.log(
        "✅ Left Agora channel"
      );
    } catch (error) {
      console.error(
        "❌ Leave error:",
        error
      );
    }
  };

  // ==================================================
  // CLEANUP
  // ==================================================

  useEffect(() => {
    return () => {
      leaveChannel();
    };
  }, []);

  // ==================================================
  // UI
  // ==================================================

  return (
    <div className="app">

    {/* HEADER */}
    <header className="top-bar">
      <div className="brand">
        <div className="brand-icon">✦</div>

        <div>
          <h1>LifeFix AI</h1>
          <span>PERSONAL AI MENTOR</span>
        </div>
      </div>

      <div className={`live-badge ${joined ? "active" : ""}`}>
        <span className="live-dot"></span>
        {joined ? "LIVE" : "READY"}
      </div>
    </header>


    {/* MAIN */}
    <main className="main-content">

      {/* HERO */}
      <section className="hero">

        <div className="eyebrow">
          YOUR SPACE TO TALK
        </div>

        <h2>
          Talk it out.
          <span> Move forward.</span>
        </h2>

        <p>
          A private voice-powered AI mentor that listens,
          understands and helps you find your next step.
        </p>

      </section>


      {/* AI MENTOR */}
      <section className="mentor-section">

        <div
          className={`ai-orb ${isSpeaking ? "speaking" : ""}`}
        >
          <div className="orb-core"></div>
          <div className="orb-ring ring-one"></div>
          <div className="orb-ring ring-two"></div>
          <div className="orb-ring ring-three"></div>
        </div>

        <h3>LifeFix AI</h3>

        <div className="status-display">
          <span className="status-dot"></span>

          <span>
            {joined
              ? isSpeaking
                ? "AI is speaking..."
                : "Listening to you..."
              : "Ready when you are"}
          </span>
        </div>

      </section>


      {/* CONVERSATION */}
      {joined && (
        <section className="conversation">

          <div className="conversation-header">
            <div>
              <span className="conversation-title">
                Conversation
              </span>

              <span className="conversation-subtitle">
                Your thoughts, understood.
              </span>
            </div>

            <button
              className="clear-button"
              onClick={() => setMessages([])}
            >
              Clear
            </button>
          </div>


          <div className="messages">

            {messages.length === 0 ? (

              <div className="empty-message">
                <div className="empty-icon">✦</div>

                <strong>
                  Your conversation will appear here
                </strong>

                <span>
                  Start speaking and LifeFix AI will listen.
                </span>
              </div>

            ) : (

              messages.map((message, index) => (

                <div
                  key={message.id || index}
                  className={`message ${
                    message.role === "user"
                      ? "user-message"
                      : "ai-message"
                  }`}
                >

                  <div className="message-avatar">
                    {message.role === "user" ? "YOU" : "✦"}
                  </div>

                  <div className="message-content">

                    <div className="message-name">
                      {message.role === "user"
                        ? "You"
                        : "LifeFix AI"}
                    </div>

                    <div className="message-bubble">
                      {message.text}
                    </div>

                  </div>

                </div>

              ))

            )}

          </div>

        </section>
      )}


      {/* SMALL VIDEO PREVIEWS */}
      {joined && (
        <section className="video-area">

          <div className="video-card">

            <div
              id="local-video"
              className="video-container"
            ></div>

            <div className="video-label">
              YOU
            </div>

          </div>


          <div className="video-card">

            <div
              id="remote-video"
              className="video-container"
            ></div>

            <div className="video-label">
              ✦ AI
            </div>

          </div>

        </section>
      )}


      {/* START */}
      {!joined && (

        <button
          className="start-button"
          onClick={joinChannel}
        >
          <span className="button-icon">
            🎙️
          </span>

          <span>
            Start Conversation
          </span>

          <span className="arrow">
            →
          </span>
        </button>

      )}


      {/* CONTROLS */}
      {joined && (

        <div className="controls">

          <button
            className={`control-button ${
              !micOn ? "active-off" : ""
            }`}
            onClick={toggleMic}
          >
            <span>
              {micOn ? "🎙️" : "🔇"}
            </span>

            <small>
              {micOn ? "Mute" : "Unmute"}
            </small>
          </button>


          <button
            className={`control-button ${
              !cameraOn ? "active-off" : ""
            }`}
            onClick={toggleCamera}
          >
            <span>
              {cameraOn ? "📹" : "🚫"}
            </span>

            <small>
              Camera
            </small>
          </button>


          <button
            className="control-button end-button"
            onClick={leaveChannel}
          >
            <span>⏹</span>
            <small>End</small>
          </button>

        </div>

      )}

    </main>


    {/* FOOTER */}
    <footer>
      <span>Powered by Agora</span>
      <span className="footer-divider">•</span>
      <span>Conversational AI</span>
    </footer>

  </div>
); 
}
export default App;
  