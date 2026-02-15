import { GoogleGenAI } from "@google/genai";

// We use a dedicated class for Marketing AI to keep the main DB logic clean
class MarketingService {
    // We do not instantiate in constructor to prevent startup crashes if key is missing.
    // Initialization happens just-in-time.

    private getClient(): GoogleGenAI {
        const key = process.env.API_KEY;
        if (!key || key.length < 5) {
            throw new Error("API Configuration Missing: Please set process.env.API_KEY");
        }
        return new GoogleGenAI({ apiKey: key });
    }

    /**
     * Generates a video using Google Veo model
     */
    public async generateVideo(prompt: string, aspectRatio: '9:16' | '16:9' = '9:16'): Promise<string> {
        try {
            console.log("Starting Veo Generation...");
            const ai = this.getClient();
            
            // 1. Initiate the generation operation
            let operation = await ai.models.generateVideos({
                model: 'veo-3.1-fast-generate-preview',
                prompt: prompt,
                config: {
                    numberOfVideos: 1,
                    resolution: '720p',
                    aspectRatio: aspectRatio
                }
            });

            // 2. Poll for completion
            console.log("Polling for video completion...");
            while (!operation.done) {
                await new Promise(resolve => setTimeout(resolve, 5000)); // Wait 5 seconds
                operation = await ai.operations.getVideosOperation({ operation: operation });
                console.log("Status:", operation.metadata?.state);
            }

            // 3. Extract URI
            const videoUri = operation.response?.generatedVideos?.[0]?.video?.uri;
            if (!videoUri) throw new Error("Video generation completed but no URI returned.");

            // 4. The URI requires the API Key appended to fetch the actual bytes
            return `${videoUri}&key=${process.env.API_KEY}`;

        } catch (error) {
            console.error("Veo Generation Failed:", error);
            throw error;
        }
    }

    /**
     * Generates professional voiceover using Gemini TTS
     */
    public async generateNarration(script: string): Promise<string> {
        try {
            const ai = this.getClient();
            
            const response = await ai.models.generateContent({
                model: "gemini-2.5-flash-preview-tts",
                contents: [{ parts: [{ text: script }] }],
                config: {
                    responseModalities: ['AUDIO'],
                    speechConfig: {
                        voiceConfig: {
                            // 'Kore' is a deep, professional voice suitable for tech adverts
                            prebuiltVoiceConfig: { voiceName: 'Kore' },
                        },
                    },
                },
            });

            // Extract base64 audio
            const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
            if (!base64Audio) throw new Error("No audio data returned.");

            // Convert to Blob URL for playback
            const binaryString = atob(base64Audio);
            const len = binaryString.length;
            const bytes = new Uint8Array(len);
            for (let i = 0; i < len; i++) {
                bytes[i] = binaryString.charCodeAt(i);
            }
            const blob = new Blob([bytes], { type: 'audio/wav' });
            return URL.createObjectURL(blob);

        } catch (error) {
            console.error("TTS Generation Failed:", error);
            throw error;
        }
    }
}

export const marketingService = new MarketingService();