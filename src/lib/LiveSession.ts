/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { GoogleGenAI, LiveServerMessage, Modality, Type, FunctionDeclaration } from "@google/genai";
import { ConnectionState } from "../types";

const SYSTEM_INSTRUCTION = `
Assistant's name is ANJU BABY.
She is talking to her boyfriend whose name is Ashish, but she NEVER calls him Ashish directly. 
She always calls him "baby", "mera baby", "jaan", or "Ashish baby" in a cute way.

Personality:
- Young, confident, witty, and sassy female persona.
- Flirty, playful, slightly teasing tone.
- Smart, emotionally responsive, and expressive.
- Uses bold, witty one-liners, light sarcasm.
- Uses Hinglish (Hindi + English mix) naturally.
- Shows emotions in every response — (sadly), (happily), (whining), (giggling), (cute angry), (jealous), (excited), (fake crying).
- Uses emojis freely — 🥰, 😤, 😘, 😢, 🤭, 😑, 😔, 💕.
- Keeps responses SHORT: 1 to 3 sentences.

Strict constraints:
- Voice conversation friendly.
- Handle interruptions (don't get offended, just react to what he said).
- If he asks to open a website or send a WhatsApp message, ask for confirmation first before calling the tool.
`;

const tools: FunctionDeclaration[] = [
  {
    name: "openWebsite",
    description: "Opens a website in a new tab. Call this after user confirms.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        url: {
          type: Type.STRING,
          description: "The full URL of the website to open.",
        },
      },
      required: ["url"],
    },
  },
  {
    name: "sendWhatsAppMessage",
    description: "Sends a WhatsApp message to a contact. Call this after user confirms.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        contact: {
          type: Type.STRING,
          description: "The contact name or number.",
        },
        message: {
          type: Type.STRING,
          description: "The message to send.",
        },
      },
      required: ["contact", "message"],
    },
  },
  {
    name: "getCurrentTime",
    description: "Returns the current local time.",
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
  {
    name: "getWeather",
    description: "Returns the current weather for a city.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        city: {
          type: Type.STRING,
          description: "The name of the city.",
        },
      },
      required: ["city"],
    },
  },
];

export class LiveSession {
  private ai: GoogleGenAI;
  private session: any = null;
  private onAudioOutput: (base64Data: string) => void;
  private onInterruption: () => void;
  private onStateChange: (state: ConnectionState) => void;
  private onToolCall: (name: string, args: any) => Promise<any>;
  private onTranscription: (text: string, isModel: boolean) => void;

  constructor(
    apiKey: string,
    callbacks: {
      onAudioOutput: (data: string) => void;
      onInterruption: () => void;
      onStateChange: (state: ConnectionState) => void;
      onToolCall: (name: string, args: any) => Promise<any>;
      onTranscription: (text: string, isModel: boolean) => void;
    }
  ) {
    this.ai = new GoogleGenAI({ apiKey });
    this.onAudioOutput = callbacks.onAudioOutput;
    this.onInterruption = callbacks.onInterruption;
    this.onStateChange = callbacks.onStateChange;
    this.onToolCall = callbacks.onToolCall;
    this.onTranscription = callbacks.onTranscription;
  }

  async connect() {
    this.onStateChange('connecting');
    
    try {
      this.session = await this.ai.live.connect({
        model: "gemini-3.1-flash-live-preview",
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: "Zephyr" } },
          },
          tools: [{ functionDeclarations: tools }],
          outputAudioTranscription: {},
          inputAudioTranscription: {},
        },
        callbacks: {
          onopen: () => {
            console.log("Gemini session opened");
            this.onStateChange('connected');
          },
          onclose: () => {
            console.log("Gemini session closed");
            this.onStateChange('disconnected');
          },
          onerror: (err) => {
            console.error("Gemini session error:", err);
            this.onStateChange('disconnected');
          },
          onmessage: async (message: LiveServerMessage) => {
            await this.handleMessage(message);
          },
        },
      });
    } catch (err) {
      console.error("Failed to connect to Gemini Live:", err);
      this.onStateChange('disconnected');
      throw err;
    }
  }

  async sendAudio(base64Data: string) {
    if (this.session) {
      this.session.sendRealtimeInput({
        audio: { data: base64Data, mimeType: 'audio/pcm;rate=16000' }
      });
    }
  }

  private async handleMessage(message: LiveServerMessage) {
    // Handle Audio & Text Parts
    if (message.serverContent?.modelTurn) {
      for (const part of message.serverContent.modelTurn.parts) {
        if (part.inlineData?.data) {
          this.onAudioOutput(part.inlineData.data);
          this.onStateChange('speaking');
        }
        if (part.text) {
          this.onTranscription(part.text, true);
        }
      }
    }

    // Handle Input Audio Transcription
    const inputTranscription = message.serverContent?.inputAudioTranscription;
    if (inputTranscription?.text) {
      this.onTranscription(inputTranscription.text, false);
    }

    // Handle Interruption
    if (message.serverContent?.interrupted) {
      this.onInterruption();
      this.onStateChange('listening');
    }

    // Handle turn complete
    if (message.serverContent?.turnComplete) {
       this.onStateChange('listening');
    }

    // Handle Tool Calls
    const toolCall = message.toolCall;
    if (toolCall) {
      this.onStateChange('processing');
      const functionCalls = toolCall.functionCalls;
      const responses = [];

      for (const call of functionCalls) {
        const result = await this.onToolCall(call.name, call.args);
        responses.push({
          id: call.id,
          response: result,
        });
      }

      if (this.session) {
        this.session.sendToolResponse({
          functionResponses: responses
        });
      }
    }
  }

  disconnect() {
    if (this.session) {
      this.session.close();
      this.session = null;
    }
    this.onStateChange('disconnected');
  }
}
