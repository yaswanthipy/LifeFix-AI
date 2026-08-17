import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import agoraToken from "agora-token";

const { RtcTokenBuilder, RtcRole } = agoraToken;

dotenv.config({ path: "./server/.env" });

const app = express();

app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 3001;

// -----------------------------------------
// Agora credentials
// -----------------------------------------

const {
  AGORA_APP_ID,
  AGORA_APP_CERTIFICATE,
  AGORA_CUSTOMER_ID,
  AGORA_CUSTOMER_SECRET,
} = process.env;

// -----------------------------------------
// Agora configuration
// -----------------------------------------

const channelName = "lifefix-demo";

const PIPELINE_ID =
  "c0bfa663097a4736ae8260687993266e";

// UID used by the AI Agent
const AGENT_UID = 1001;

// -----------------------------------------
// Start AI Agent
// -----------------------------------------
// =========================================
// Generate RTC token for browser user
// =========================================

app.get("/api/rtc-token", (req, res) => {
  try {
    console.log("Generating RTC token...");

    if (!AGORA_APP_ID || !AGORA_APP_CERTIFICATE) {
      return res.status(500).json({
        error: "Agora App ID or App Certificate is missing",
      });
    }

    const expirationTimeInSeconds = 3600;

    const currentTimestamp = Math.floor(
      Date.now() / 1000
    );

    const privilegeExpiredTs =
      currentTimestamp + expirationTimeInSeconds;

    // UID of the browser user
    const USER_UID = Number(req.query.uid) 
    if (!USER_UID) {
      return res.status(400).json({
        error: " 'UID' is required",
      });
    }

    const token = RtcTokenBuilder.buildTokenWithUid(
      AGORA_APP_ID,
      AGORA_APP_CERTIFICATE,
      channelName,
      USER_UID,
      RtcRole.PUBLISHER,
      privilegeExpiredTs,
      privilegeExpiredTs
    );

    console.log(
      "RTC token generated for user:",
      USER_UID
    );

    res.json({
      token,
      uid: USER_UID,
      channel: channelName,
    });

  } catch (error) {
    console.error(
      "RTC token error:",
      error
    );

    res.status(500).json({
      error: "Failed to generate RTC token",
      details: error.message,
    });
  }
});
app.post("/api/start-agent", async (req, res) => {
  try {
    const userUid = req.body.uid;
    console.log("Browser user UID:", userUid);
    if (!userUid) {
      return res.status(400).json({
        error: "'uid' is required in request body",
      });
    }
    console.log("=================================");
    console.log("Starting LifeFix AI Agent...");
    console.log("=================================");

    // -----------------------------------------
    // Check credentials
    // -----------------------------------------

    console.log(
      "APP ID exists:",
      !!AGORA_APP_ID
    );

    console.log(
      "APP CERTIFICATE exists:",
      !!AGORA_APP_CERTIFICATE
    );

    console.log(
      "Customer ID exists:",
      !!AGORA_CUSTOMER_ID
    );

    console.log(
      "Customer Secret exists:",
      !!AGORA_CUSTOMER_SECRET
    );

    if (
      !AGORA_APP_ID ||
      !AGORA_APP_CERTIFICATE ||
      !AGORA_CUSTOMER_ID ||
      !AGORA_CUSTOMER_SECRET
    ) {
      return res.status(500).json({
        error:
          "Agora credentials are missing in server/.env",
      });
    }

    // -----------------------------------------
    // 1. Generate RTC token for AI Agent
    // -----------------------------------------

    const expirationTimeInSeconds = 3600;

    const currentTimestamp =
      Math.floor(Date.now() / 1000);

    const privilegeExpiredTs =
      currentTimestamp +
      expirationTimeInSeconds;

    const agentToken =
      RtcTokenBuilder.buildTokenWithUid(
        AGORA_APP_ID,
        AGORA_APP_CERTIFICATE,
        channelName,
        AGENT_UID,
        RtcRole.PUBLISHER,
        privilegeExpiredTs,
        privilegeExpiredTs
      );

    console.log(
      "AI Agent RTC token generated."
    );

    // -----------------------------------------
    // 2. Create REST API credentials
    // -----------------------------------------

    const credentials = Buffer.from(
      `${AGORA_CUSTOMER_ID}:${AGORA_CUSTOMER_SECRET}`
    ).toString("base64");

    // -----------------------------------------
    // 3. Start Agent Studio pipeline
    // -----------------------------------------

    const response = await fetch(
      `https://api.agora.io/api/conversational-ai-agent/v2/projects/${AGORA_APP_ID}/join`,
      {
        method: "POST",

        headers: {
          Authorization: `Basic ${credentials}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },

        body: JSON.stringify({
          name: `lifefix-agent-${Date.now()}`,

          pipeline_id: PIPELINE_ID,

          properties: {
            // Channel the AI joins
            channel: channelName,

            // Token for the AI Agent
            token: agentToken,

            // AI Agent UID
            agent_rtc_uid: String(AGENT_UID),

            // Browser/user UID
            remote_rtc_uids: [String(userUid)],

            // Agent timeout
            idle_timeout: 120,

            advanced_features: {
                enable_rtm: false,
          },
          parameters: {
            data_channel: "datastream",

            transcript:{
                enable: true,
                protocol_version: "v2",
            }
        },
    },
        }),
      }
    );

    // -----------------------------------------
    // 4. Read Agora response
    // -----------------------------------------

    const data = await response.json();

    console.log("Agora response:");
    console.log(data);

    // -----------------------------------------
    // 5. Check response
    // -----------------------------------------

    if (!response.ok) {
      console.error(
        "Agora Agent start failed:",
        data
      );

      return res
        .status(response.status)
        .json(data);
    }

    console.log(
      "LifeFix AI Agent started successfully!"
    );

    res.json(data);

  } catch (error) {
    console.error(
      "Server error:",
      error
    );

    res.status(500).json({
      error:
        "Failed to start LifeFix AI agent",

      details:
        error.message,
    });
  }
});

// -----------------------------------------
// Health check
// -----------------------------------------

app.get("/", (req, res) => {
  res.json({
    status:
      "LifeFix backend is running",
  });
});


// -----------------------------------------
// Start server
// -----------------------------------------

app.listen(PORT, "0.0.0.0", () => {
  console.log(
    `LifeFix backend running on port ${PORT}`
  );
});