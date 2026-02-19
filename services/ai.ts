export interface MarketInsight {
  text: string;
  sources: { title: string; uri: string }[];
}

/**
 * Fetches real-time meat market intelligence.
 * 
 * ARCHITECTURE UPDATE:
 * This service no longer calls Google Gemini directly. 
 * Instead, it calls our secure Vercel Edge Function at `/api/market-intelligence`.
 * This prevents the API_KEY from being exposed in the client-side bundle.
 */
export const getMarketIntelligence = async (): Promise<MarketInsight> => {
  try {
    // 1. Call the Secure Vercel Edge Function
    const response = await fetch('/api/market-intelligence');

    // 2. Handle non-200 responses (Network errors, 404s, 500s)
    if (!response.ok) {
        throw new Error(`Edge Network Error: ${response.status}`);
    }

    // 3. Parse JSON
    const data = await response.json();
    return data;

  } catch (error) {
    console.warn("[AI Service] Secure uplink failed, falling back to local simulation.", error);
    
    // 4. Fallback Mode (Offline / Local Dev / Error)
    return {
      text: "MARKET SIMULATION: Beef prices in the Manzini region have stabilized at R85/kg. Pork supply is tight due to transport delays from SA borders; consider increasing stock of Pork Shoulders immediately. Lamb prices are trending down (-2%). (System is in Offline/Demo Mode)",
      sources: [
        { title: "Eswatini Ministry of Agriculture (Demo)", uri: "#" },
        { title: "RMAA Market Report (Demo)", uri: "#" }
      ]
    };
  }
};