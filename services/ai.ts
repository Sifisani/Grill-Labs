import { GoogleGenAI } from "@google/genai";

export interface MarketInsight {
  text: string;
  sources: { title: string; uri: string }[];
}

/**
 * Fetches real-time meat market intelligence using Gemini with Google Search grounding.
 * Specifically targets Southern African (Eswatini/SA) agricultural trends.
 */
export const getMarketIntelligence = async (): Promise<MarketInsight> => {
  // The API key is obtained exclusively from the environment variable process.env.API_KEY.
  if (!process.env.API_KEY) {
    return {
      text: "Market intelligence system offline: API Configuration Missing.",
      sources: []
    };
  }

  try {
    // Initialize client right before use to ensure stability if env vars load late
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    
    const response = await ai.models.generateContent({
      model: 'gemini-3-pro-preview',
      contents: 'Act as a Chief Procurement Officer for a premium butchery in Eswatini/South Africa. Search for the latest red meat abattoir prices (A-Grade Beef, Pork, Lamb) for the current week in South Africa (RMAA reports) and Eswatini. Summarize the price trends (Up/Down in ZAR/kg). Advice on whether we should STOCK UP now or wait for prices to drop. Be extremely concise and numbers-driven.',
      config: {
        tools: [{ googleSearch: {} }],
        temperature: 0.5,
        thinkingConfig: { thinkingBudget: 1024 }
      },
    });

    const text = response.text || "Market intelligence currently unavailable.";
    const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
    
    // Extract web sources from grounding metadata
    const sources = chunks
      .filter((c: any) => c.web)
      .map((c: any) => ({
        title: c.web.title || "Agricultural Report",
        uri: c.web.uri
      }));

    return { text, sources };
  } catch (error) {
    console.error("[AI Service] Insight fetch failed:", error);
    return {
      text: "Unable to reach global market data. Operating on local historical averages.",
      sources: []
    };
  }
};