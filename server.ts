import "dotenv/config";
import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, Type } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === "production";

const app = express();
app.use(express.json({ limit: "18mb" }));

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
  "application/pdf",
]);

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      "GEMINI_API_KEY is not configured. Please add it in Settings > Secrets."
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, service: "billpulse" });
});

app.post("/api/scan-bill", async (req, res) => {
  try {
    const { base64Data, mimeType } = req.body as {
      base64Data?: string;
      mimeType?: string;
    };

    if (!base64Data || !mimeType) {
      res.status(400).json({
        error: "Missing bill file data or MIME type.",
      });
      return;
    }

    const normalizedMime = mimeType === "image/jpg" ? "image/jpeg" : mimeType;
    if (!ALLOWED_MIME_TYPES.has(normalizedMime)) {
      res.status(400).json({
        error: `Unsupported file type "${mimeType}". Please upload a PDF, PNG, JPG, WEBP, or HEIC mobile bill.`,
      });
      return;
    }

    const ai = getAiClient();

    const response = await ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: normalizedMime,
              data: base64Data,
            },
          },
          {
            text: "Extract all billing details from this mobile phone bill statement. Identify the mobile carrier, plan name, suggested line profile ('Personal', 'Work', or 'Family'), whether it appears business/tax-deductible, total amount due, currency code (e.g. USD, EUR, GBP), payment due date (YYYY-MM-DD), billing cycle start and end dates (YYYY-MM-DD), billing period month label (e.g. 'Nov 2026'), data usage in GB, voice call minutes, SMS count, itemized charges breakdown, and any relevant billing notes.",
          },
        ],
      },
      config: {
        systemInstruction:
          "You are a precision telecom bill parser. Extract structured mobile phone billing details accurately from images or PDFs. Return clean numeric values (use 0 when a usage metric is unlimited/unlisted or unavailable, and empty string when a date or text field cannot be read). Ensure itemized line items sum closely to the total amount when itemized charges are visible.",
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            carrier: {
              type: Type.STRING,
              description: "Mobile network carrier name (e.g., Verizon, T-Mobile, AT&T, Vodafone).",
            },
            planName: {
              type: Type.STRING,
              description: "Mobile plan or tariff name.",
            },
            profile: {
              type: Type.STRING,
              description: "One of: Personal, Work, Family",
            },
            taxDeductible: {
              type: Type.BOOLEAN,
              description: "True if the bill appears to be for a business, corporate, or work account.",
            },
            totalAmount: {
              type: Type.NUMBER,
              description: "Total bill amount due.",
            },
            currency: {
              type: Type.STRING,
              description: "Three-letter ISO currency code such as USD, EUR, or GBP.",
            },
            dueDate: {
              type: Type.STRING,
              description: "Due date formatted as YYYY-MM-DD, or empty string if unknown.",
            },
            billingCycleStart: {
              type: Type.STRING,
              description: "Billing period start date formatted as YYYY-MM-DD.",
            },
            billingCycleEnd: {
              type: Type.STRING,
              description: "Billing period end date formatted as YYYY-MM-DD.",
            },
            billingPeriodLabel: {
              type: Type.STRING,
              description: "Short month and year label, e.g. 'Nov 2026'.",
            },
            dataUsedGb: {
              type: Type.NUMBER,
              description: "Mobile data used in gigabytes (GB).",
            },
            callMinutes: {
              type: Type.NUMBER,
              description: "Total voice call minutes used.",
            },
            smsCount: {
              type: Type.NUMBER,
              description: "Total SMS/text messages sent.",
            },
            lineItems: {
              type: Type.ARRAY,
              description: "Itemized charges and credits on the bill.",
              items: {
                type: Type.OBJECT,
                properties: {
                  label: {
                    type: Type.STRING,
                    description: "Charge description (e.g., 'Unlimited Plus Plan', 'Regulatory Taxes & Fees').",
                  },
                  category: {
                    type: Type.STRING,
                    description: "One of: plan, data, voice, taxes, addons, discount",
                  },
                  amount: {
                    type: Type.NUMBER,
                    description: "Line item amount (negative for discounts/credits).",
                  },
                },
              },
            },
            notes: {
              type: Type.STRING,
              description: "Concise summary of key bill notes, autopay info, or anomalies.",
            },
          },
        },
      },
    });

    const rawText = (response.text ?? "{}").trim();
    const extracted = JSON.parse(rawText);
    res.json({ extracted });
  } catch (err: unknown) {
    console.error("Error scanning bill with Gemini:", err);
    const message =
      err instanceof Error ? err.message : "Failed to extract bill details.";
    const status =
      message.includes("GEMINI_API_KEY") || message.includes("API_KEY_INVALID")
        ? 500
        : message.includes("RESOURCE_EXHAUSTED") || message.includes("429")
          ? 429
          : 500;
    res.status(status).json({ error: message });
  }
});

app.post("/api/analyze-spike", async (req, res) => {
  try {
    const { bill, previousBills } = req.body as {
      bill?: Record<string, unknown>;
      previousBills?: Array<Record<string, unknown>>;
    };

    if (!bill || !Array.isArray(previousBills) || previousBills.length === 0) {
      res.status(400).json({
        error: "Need a target bill and at least one previous bill to compare.",
      });
      return;
    }

    const ai = getAiClient();

    const response = await ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: JSON.stringify({
        currentBill: bill,
        previousThreeMonths: previousBills.slice(0, 3),
      }),
      config: {
        systemInstruction:
          "You are a mobile telecom billing auditor. Compare currentBill against previousThreeMonths for the same line/carrier. Calculate the 3-month baseline average total, compute the percentage increase, and set isSpike to true strictly when percentIncrease > 15. Identify the exact line item label in currentBill.lineItems that caused the largest cost jump (culpritLabel, culpritAmount, culpritDelta), and write a concise 1-sentence human explanation.",
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            isSpike: { type: Type.BOOLEAN },
            percentIncrease: { type: Type.NUMBER },
            baselineAverage: { type: Type.NUMBER },
            previousBillCount: { type: Type.INTEGER },
            culpritLabel: { type: Type.STRING },
            culpritAmount: { type: Type.NUMBER },
            culpritDelta: { type: Type.NUMBER },
            explanation: { type: Type.STRING },
          },
        },
      },
    });

    const parsed = JSON.parse((response.text ?? "{}").trim());
    res.json({
      analysis: {
        ...parsed,
        source: "ai",
      },
    });
  } catch (err: unknown) {
    console.error("Error analyzing bill spike with Gemini:", err);
    const message =
      err instanceof Error ? err.message : "Failed to analyze bill spike.";
    res.status(500).json({ error: message });
  }
});

app.post("/api/ask-ai", async (req, res) => {
  try {
    const { question, history, bills, displayCurrency } = req.body as {
      question?: string;
      history?: Array<{ role: string; text: string }>;
      bills?: Array<Record<string, unknown>>;
      displayCurrency?: string;
    };

    if (!question || !question.trim()) {
      res.status(400).json({ error: "Please enter a question." });
      return;
    }

    const ai = getAiClient();
    const safeBills = Array.isArray(bills) ? bills : [];
    const recentHistory = Array.isArray(history) ? history.slice(-6) : [];

    const promptContext = {
      displayCurrency: displayCurrency || "USD",
      storedBillCount: safeBills.length,
      storedBills: safeBills,
      conversationHistory: recentHistory,
      userQuestion: question.trim(),
    };

    const response = await ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: JSON.stringify(promptContext),
      config: {
        systemInstruction:
          "You are BillPulse Insights, a sharp personal telecom & expense analyst. Answer the user's question directly using ONLY the storedBills data provided. Cite exact carriers, billing periods, line items (such as roaming, TravelPass, add-ons, taxes, or discounts), profiles (Personal, Work, Family), tax-deductible totals, and averages with accurate arithmetic. Keep answers concise, structured, and easy to scan on mobile (use short paragraphs or clean bullet lines, no code syntax or fluff). If no bills match the question, state that clearly.",
      },
    });

    res.json({ answer: (response.text ?? "").trim() });
  } catch (err: unknown) {
    console.error("Error in Ask AI insights chat:", err);
    const message =
      err instanceof Error ? err.message : "Unable to generate AI insight.";
    const status =
      message.includes("RESOURCE_EXHAUSTED") || message.includes("429")
        ? 429
        : 500;
    res.status(status).json({ error: message });
  }
});

async function startServer() {
  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`BillPulse server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
