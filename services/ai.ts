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
  // We check for it here. If missing, we fallback to DEMO mode to prevent UI crash.
  if (!process.env.API_KEY || process.env.API_KEY.length < 5) {
    console.warn("AI Service: API Key missing or invalid. Switching to Demo Intelligence Mode.");
    return {
      text: "MARKET SIMULATION: Beef prices in the Manzini region have stabilized at R85/kg. Pork supply is tight due to transport delays from SA borders; consider increasing stock of Pork Shoulders immediately. Lamb prices are trending down (-2%). (System is in Demo Mode - Configure API_KEY for live data)",
      sources: [
        { title: "Eswatini Ministry of Agriculture (Demo)", uri: "#" },
        { title: "RMAA Market Report (Demo)", uri: "#" }
      ]
    };
  }

  try {
    // Initialize client right before use to ensure stability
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