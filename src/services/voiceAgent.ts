import { GoogleGenAI, Modality, LiveServerMessage, FunctionDeclaration, Type } from "@google/genai";

const setMedicationReminder: FunctionDeclaration = {
  name: "setMedicationReminder",
  description: "Set a reminder for the user to take their medication.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      medication: { type: Type.STRING, description: "The name of the medication" },
      time: { type: Type.STRING, description: "The time to take the medication (e.g. 08:00 AM)" },
    },
    required: ["medication", "time"],
  },
};

const logSymptom: FunctionDeclaration = {
  name: "logSymptom",
  description: "Log a symptom reported by the user for health tracking.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      symptom: { type: Type.STRING, description: "The symptom description" },
      severity: { type: Type.STRING, enum: ["low", "medium", "high"], description: "The severity of the symptom" },
    },
    required: ["symptom", "severity"],
  },
};

export class VoiceAgent {
  private ai: GoogleGenAI;
  private session: any;
  private audioContext: AudioContext | null = null;
  private processor: ScriptProcessorNode | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private audioQueue: Int16Array[] = [];
  private isPlaying = false;
  private nextStartTime = 0;

  constructor(apiKey: string) {
    this.ai = new GoogleGenAI({ apiKey });
  }

  async connect(callbacks: {
    onTranscription?: (text: string, isUser: boolean) => void;
    onStatusChange?: (status: string) => void;
    onInterrupted?: () => void;
    onAction?: (action: string, args: any) => void;
  }) {
    this.audioContext = new AudioContext({ sampleRate: 16000 });
    
    const sessionPromise = this.ai.live.connect({
      model: "gemini-2.5-flash-native-audio-preview-12-2025",
      callbacks: {
        onopen: () => {
          callbacks.onStatusChange?.("Connected");
          this.startMicrophone(sessionPromise);
        },
        onmessage: async (message: LiveServerMessage) => {
          if (message.serverContent?.modelTurn?.parts) {
            for (const part of message.serverContent.modelTurn.parts) {
              if (part.inlineData?.data) {
                const audioData = this.base64ToUint8Array(part.inlineData.data);
                this.queueAudio(new Int16Array(audioData.buffer));
              }
            }
          }

          if (message.toolCall) {
            for (const call of message.toolCall.functionCalls) {
              callbacks.onAction?.(call.name, call.args);
              // Send a mock response back to the model
              this.session.sendToolResponse({
                functionResponses: [{
                  name: call.name,
                  id: call.id,
                  response: { result: "Action recorded successfully" }
                }]
              });
            }
          }

          if (message.serverContent?.interrupted) {
            this.stopAudio();
            callbacks.onInterrupted?.();
          }
        },
        onclose: () => callbacks.onStatusChange?.("Disconnected"),
        onerror: (err) => console.error("Live API Error:", err),
      },
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: { prebuiltVoiceConfig: { voiceName: "Zephyr" } },
        },
        tools: [{ functionDeclarations: [setMedicationReminder, logSymptom] }],
        systemInstruction: `You are Aura, a highly empathetic and professional human-like AI Health Concierge. 
        Your goal is to support users with symptom checks, medication reminders, and mental health guidance. 
        Speak naturally, use a warm tone, and be concise. 
        If a user seems distressed, show empathy. 
        You can set medication reminders and log symptoms using your tools.
        Always remind users that you are an AI and they should consult a doctor for emergencies.`,
      },
    });

    this.session = await sessionPromise;
  }

  private async startMicrophone(sessionPromise: Promise<any>) {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    this.source = this.audioContext!.createMediaStreamSource(stream);
    this.processor = this.audioContext!.createScriptProcessor(4096, 1, 1);

    this.processor.onaudioprocess = (e) => {
      const inputData = e.inputBuffer.getChannelData(0);
      const pcmData = this.floatTo16BitPCM(inputData);
      const base64Data = this.uint8ArrayToBase64(new Uint8Array(pcmData.buffer));
      
      sessionPromise.then(session => {
        session.sendRealtimeInput({
          audio: { data: base64Data, mimeType: 'audio/pcm;rate=16000' }
        });
      });
    };

    this.source.connect(this.processor);
    this.processor.connect(this.audioContext!.destination);
  }

  private queueAudio(pcmData: Int16Array) {
    this.audioQueue.push(pcmData);
    if (!this.isPlaying) {
      this.playNextChunk();
    }
  }

  private async playNextChunk() {
    if (this.audioQueue.length === 0) {
      this.isPlaying = false;
      return;
    }

    this.isPlaying = true;
    const pcmData = this.audioQueue.shift()!;
    const audioBuffer = this.audioContext!.createBuffer(1, pcmData.length, 16000);
    const channelData = audioBuffer.getChannelData(0);

    for (let i = 0; i < pcmData.length; i++) {
      channelData[i] = pcmData[i] / 32768;
    }

    const source = this.audioContext!.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(this.audioContext!.destination);

    const startTime = Math.max(this.audioContext!.currentTime, this.nextStartTime);
    source.start(startTime);
    this.nextStartTime = startTime + audioBuffer.duration;

    source.onended = () => this.playNextChunk();
  }

  private stopAudio() {
    this.audioQueue = [];
    this.isPlaying = false;
    this.nextStartTime = 0;
  }

  private floatTo16BitPCM(input: Float32Array) {
    const output = new Int16Array(input.length);
    for (let i = 0; i < input.length; i++) {
      const s = Math.max(-1, Math.min(1, input[i]));
      output[i] = s < 0 ? s * 0x8000 : s * 0x7FFF;
    }
    return output;
  }

  private uint8ArrayToBase64(bytes: Uint8Array) {
    let binary = '';
    for (let i = 0; i < bytes.byteLength; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  }

  private base64ToUint8Array(base64: string) {
    const binaryString = atob(base64);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    return bytes;
  }

  disconnect() {
    this.processor?.disconnect();
    this.source?.disconnect();
    this.audioContext?.close();
    this.session?.close();
  }
}
