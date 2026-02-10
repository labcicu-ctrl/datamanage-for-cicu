
import { GoogleGenAI, Type } from "@google/genai";
import { CustomerRecord } from "../types";

// Always use const ai = new GoogleGenAI({apiKey: process.env.API_KEY});
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export const analyzeRecords = async (records: CustomerRecord[]) => {
  const prompt = `Analyze these customer records and provide a summary of trends, top customers by revenue, team member performance based on assignments, and any pending invoicing or deadline concerns.
  
  Records JSON: ${JSON.stringify(records)}
  
  Please provide the analysis in professional Markdown format. Focus on business insights and project delivery efficiency.`;

  try {
    // For complex text analysis, use gemini-3-pro-preview
    const response = await ai.models.generateContent({
      model: 'gemini-3-pro-preview',
      contents: prompt,
      config: {
        thinkingConfig: { thinkingBudget: 0 }
      }
    });
    // response.text is a property, not a method.
    return response.text || "No analysis generated.";
  } catch (error) {
    console.error("Gemini Analysis Error:", error);
    return "Error generating AI analysis. Please try again later.";
  }
};

export const generateMockData = async () => {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: "Generate 5 high-quality, realistic customer service records for a precision engineering firm specializing in 3D technologies. Use service types: '3D Scanning', '3D Scanning + design', 'Inspection', or '3D Printing'. Return as a JSON array of objects with keys: companyName, contactPerson, contactDetails, partName, serviceType, rate (number), date (YYYY-MM-DD), targetDate (YYYY-MM-DD, a few days after date), assignedTo (an array of names, pick from: Rahul, Rohit, Tushar), isInvoiced (boolean).",
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              companyName: { type: Type.STRING },
              contactPerson: { type: Type.STRING },
              contactDetails: { type: Type.STRING },
              partName: { type: Type.STRING },
              serviceType: { type: Type.STRING },
              rate: { type: Type.NUMBER },
              date: { type: Type.STRING },
              targetDate: { type: Type.STRING },
              assignedTo: { 
                type: Type.ARRAY,
                items: { type: Type.STRING }
              },
              isInvoiced: { type: Type.BOOLEAN }
            },
            required: ["companyName", "contactPerson", "contactDetails", "partName", "serviceType", "rate", "date", "targetDate", "assignedTo", "isInvoiced"]
          }
        }
      }
    });

    return JSON.parse(response.text || "[]");
  } catch (error) {
    console.error("Gemini Mock Data Error:", error);
    return [];
  }
};
