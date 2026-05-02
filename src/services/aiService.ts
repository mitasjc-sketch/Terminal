import { GoogleGenAI } from "@google/genai";

export interface AIAnalysisResult {
  summary: {
    score: number;
    trend: string;
    risk: string;
    breakoutChance: number;
    pullbackChance: number;
    support: string;
    resistance: string;
    vsBtc: string;
    funding: string;
    marketContext: string;
  };
  fullReport: string;
}

export async function runAIAnalysis(
  coinData: any, 
  marketContext: any, 
  settings: any
): Promise<AIAnalysisResult> {
  const provider = settings?.ai_provider || 'google';
  const apiKey = settings?.ai_key || process.env.GEMINI_API_KEY;
  const model = settings?.ai_model || 'gemini-3-flash-preview';
  const temperature = parseFloat(settings?.ai_temp || '0.7');
  const maxTokens = parseInt(settings?.ai_max_tokens || '2048');
  const systemInstruction = settings?.ai_instruction || "You are a professional crypto analyst.";

  if (!apiKey) throw new Error(`${provider.toUpperCase()} API key is missing. Please set it in Settings.`);

  if (provider === 'google' || !settings?.ai_provider) {
    const ai = new GoogleGenAI({ apiKey });
    
    const prompt = `
      Analyze the following cryptocurrency data:
      COIN: ${JSON.stringify(coinData)}
      MARKET CONTEXT: ${JSON.stringify(marketContext)}
      
      SYSTEM INSTRUCTION: ${systemInstruction}
      
      Return the analysis in TWO parts:
      1. A structured summary in JSON format that matches this schema:
      {
        "score": number (0-100),
        "trend": string,
        "risk": string,
        "breakoutChance": number (0-100),
        "pullbackChance": number (0-100),
        "support": string,
        "resistance": string,
        "vsBtc": string,
        "funding": string,
        "marketContext": string
      }
      2. A full textual report in markdown format (Full Analyst Response).
      
      Respond strictly in the following format:
      ---JSON---
      [JSON HERE]
      ---REPORT---
      [MARKDOWN REPORT HERE]
    `;

    const result = await ai.models.generateContent({
      model: model,
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      config: {
        temperature,
        maxOutputTokens: maxTokens
      }
    });

    const text = result.text;
    if (!text) throw new Error("Empty response from AI");

    const jsonMatch = text.match(/---JSON---\s*([\s\S]*?)\s*---REPORT---/);
    const reportMatch = text.match(/---REPORT---\s*([\s\S]*)/);

    if (!jsonMatch || !reportMatch) {
      return {
        summary: {
          score: coinData.snapshot?.score || 50,
          trend: coinData.snapshot?.trend || "Neutral",
          risk: coinData.snapshot?.risk || "Medium",
          breakoutChance: 50,
          pullbackChance: 50,
          support: "N/A",
          resistance: "N/A",
          vsBtc: "Neutral",
          funding: "Neutral",
          marketContext: marketContext.market_risk || "Neutral"
        },
        fullReport: text
      };
    }

    try {
      const summary = JSON.parse(jsonMatch[1]);
      return {
        summary,
        fullReport: reportMatch[1].trim()
      };
    } catch (e) {
      return {
        summary: {
          score: coinData.snapshot?.score || 50,
          trend: coinData.snapshot?.trend || "Neutral",
          risk: coinData.snapshot?.risk || "Medium",
          breakoutChance: 50,
          pullbackChance: 50,
          support: "N/A",
          resistance: "N/A",
          vsBtc: "Neutral",
          funding: "Neutral",
          marketContext: marketContext.market_risk || "Neutral"
        },
        fullReport: reportMatch[1].trim()
      };
    }
  } else {
    throw new Error(`Provider ${provider} is not yet fully implemented. Please use Google Gemini for now.`);
  }
}

export async function continueAIChat(
  coinData: any, 
  history: { role: string, content: string }[], 
  newMessage: string,
  settings: any
) {
  const apiKey = settings?.ai_key || process.env.GEMINI_API_KEY;
  const model = settings?.ai_model || 'gemini-3-flash-preview';
  const systemInstruction = settings?.ai_instruction || "You are a professional crypto analyst.";

  if (!apiKey) throw new Error("AI API key is missing.");

  const ai = new GoogleGenAI({ apiKey });
  
  const result = await ai.models.generateContent({
    model: model,
    contents: [
      ...history.map(h => ({
        role: h.role === 'user' ? 'user' : 'model',
        parts: [{ text: h.content }]
      })),
      { 
        role: 'user', 
        parts: [{ text: `${newMessage}\n\nContext context: The user is asking about ${coinData.coin.symbol}. Use this system instruction: ${systemInstruction}` }] 
      }
    ]
  });

  return result.text;
}
