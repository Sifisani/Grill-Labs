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
      contents: 'Analyze the current meat market prices and livestock trends in Southern Africa (Eswatini and South Africa) for the current week. Provide a concise summary of price shifts for Beef, Pork, and Chicken. Suggest if butcheries should increase stock or adjust prices based on supplier trends.',
      config: {
        tools: [{ googleSearch: {} }],
        temperature: 0.7,
        thinkingConfig: { thinkingBudget: 2000 }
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