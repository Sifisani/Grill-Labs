import { GoogleGenAI } from "@google/genai";

export const config = {
  runtime: 'edge',
};

export default async function handler(request: Request) {
  // CORS headers to allow the frontend to call this function
  const headers = {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  };

  // Handle preflight requests
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers });
  }

  // 1. Security Check: Ensure API Key exists on the server
  // Vercel injects process.env.API_KEY automatically in the Edge environment
  if (!process.env.API_KEY) {
    console.error("Server Error: process.env.API_KEY is missing");
    return new Response(
      JSON.stringify({
        text: "System Error: AI uplink configuration is missing on the server.",
        sources: []
      }),
      { status: 200, headers } // Return 200 so frontend handles it gracefully
    );
  }

  try {
    // 2. Initialize Gemini Client (Server-Side)
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    
    // 3. Execute High-Level Reasoning Prompt
    const response = await ai.models.generateContent({
      model: 'gemini-3-pro-preview',
      contents: 'Act as a Chief Procurement Officer for a premium butchery in Eswatini/South Africa. Search for the latest red meat abattoir prices (A-Grade Beef, Pork, Lamb) for the current week in South Africa (RMAA reports) and Eswatini. Summarize the price trends (Up/Down in ZAR/kg). Advice on whether we should STOCK UP now or wait for prices to drop. Be extremely concise and numbers-driven.',
      config: {
        tools: [{ googleSearch: {} }],
        temperature: 0.5,
        // Edge functions have execution time limits, so we keep thinking budget reasonable
        thinkingConfig: { thinkingBudget: 1024 }
      },
    });

    // 4. Parse & Formatting
    const text = response.text || "Market intelligence currently unavailable.";
    
    // Extract web sources if available
    const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
    const sources = chunks
      .filter((c: any) => c.web)
      .map((c: any) => ({
        title: c.web.title || "Agricultural Report",
        uri: c.web.uri
      }));

    // 5. Return Secure Response
    return new Response(JSON.stringify({ text, sources }), { 
      status: 200, 
      headers 
    });

  } catch (error: any) {
    console.error("[Edge Function] Gemini API Failed:", error);
    
    // Fallback response structure
    return new Response(JSON.stringify({
      text: "Unable to reach global market data from HQ. Please check connectivity.",
      sources: []
    }), { status: 200, headers });
  }
}