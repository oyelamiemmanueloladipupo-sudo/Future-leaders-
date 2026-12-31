import express, { Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const MODEL_NAME = 'gemini-helium';

const app = express();
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok' });
});

function sendLegalPage(res: Response, filename: 'privacy.html' | 'terms.html') {
  const targetDir = isProduction ? path.resolve(__dirname, 'dist') : path.resolve(__dirname, 'public');
  const filePath = path.join(targetDir, filename);
  if (fs.existsSync(filePath)) {
    res.type('text/html').sendFile(filePath);
    return;
  }
  const fallbackPath = path.join(path.resolve(__dirname, 'public'), filename);
  if (fs.existsSync(fallbackPath)) {
    res.type('text/html').sendFile(fallbackPath);
    return;
  }
  res.status(404).send('Page not found.');
}

app.get(['/privacy', '/privacy/'], (_req: Request, res: Response) => {
  sendLegalPage(res, 'privacy.html');
});

app.get(['/terms', '/terms/'], (_req: Request, res: Response) => {
  sendLegalPage(res, 'terms.html');
});

app.post('/api/questions/generate', async (req: Request, res: Response) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'Question generator service key is not configured.',
      });
      return;
    }

    const { subject, year, count = 5, avoidTopics = [] } = req.body as {
      subject?: string;
      year?: string;
      count?: number;
      avoidTopics?: string[];
    };

    if (!subject || typeof subject !== 'string') {
      res.status(400).json({ error: 'A valid subject is required.' });
      return;
    }

    const safeCount = Math.min(Math.max(Number(count) || 5, 1), 15);
    const safeYear = typeof year === 'string' && year !== 'ALL' ? year : '2010–2026 mixed';
    const avoidClause =
      Array.isArray(avoidTopics) && avoidTopics.length > 0
        ? `Vary focus and avoid repeating these exact prompts: ${avoidTopics.slice(0, 10).join('; ')}.`
        : '';

    const prompt = `Generate ${safeCount} authentic Nigerian JAMB/UTME-style multiple-choice practice questions for the subject "${subject}".
Tag each question with a realistic exam year from ${safeYear} (integer between 2010 and 2026; if a single year is specified, use that exact year).
Requirements:
- Standard JAMB difficulty, clear unambiguous stem, exactly 4 distinct options.
- One unequivocally correct answer (answerIndex: 0, 1, 2, or 3).
- A concise, accurate, step-by-step explanation teaching the student why the correct option is right.
- A short curriculum topic label (e.g., "Concord", "Quadratic Equations", "Ohm's Law", "Elasticity").
- Make every question unique, realistic, and varied.
${avoidClause}`;

    const interaction = await ai.interactions.create({
      model: MODEL_NAME,
      input: prompt,
      system_instruction:
        'You are an expert Nigerian JAMB/UTME examination question author. Return strictly valid JSON matching the schema with verified answers and clear teaching explanations.',
      generation_config: {
        thinking_level: 'low',
      },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            questions: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  question: { type: 'string' },
                  options: {
                    type: 'array',
                    items: { type: 'string' },
                  },
                  answerIndex: { type: 'integer' },
                  explanation: { type: 'string' },
                  topic: { type: 'string' },
                  year: { type: 'integer' },
                },
                required: ['question', 'options', 'answerIndex', 'explanation', 'topic', 'year'],
              },
            },
          },
          required: ['questions'],
        },
      },
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      res.status(502).json({ error: 'Empty response from question generator.' });
      return;
    }

    const parsed = JSON.parse(rawText) as {
      questions?: Array<{
        question: string;
        options: string[];
        answerIndex: number;
        explanation: string;
        topic: string;
        year: number;
      }>;
    };

    const validQuestions = (parsed.questions ?? [])
      .filter(
        (q) =>
          typeof q.question === 'string' &&
          q.question.trim().length > 5 &&
          Array.isArray(q.options) &&
          q.options.length === 4 &&
          Number.isInteger(q.answerIndex) &&
          q.answerIndex >= 0 &&
          q.answerIndex <= 3 &&
          typeof q.explanation === 'string'
      )
      .map((q, idx) => ({
        id: `ai-${subject.toLowerCase().replace(/[^a-z0-9]/g, '')}-${Date.now()}-${idx}`,
        subject,
        topic: (q.topic || 'General').slice(0, 80),
        year:
          typeof year === 'string' && year !== 'ALL' && !Number.isNaN(Number(year))
            ? Number(year)
            : Math.min(2026, Math.max(2010, Number(q.year) || 2020)),
        question: q.question.trim(),
        options: q.options.map((o) => String(o).trim()),
        answerIndex: q.answerIndex,
        explanation: q.explanation.trim(),
        isAIGenerated: true,
      }));

    res.json({ questions: validQuestions });
  } catch (err) {
    console.error('Error generating questions:', err);
    const message = err instanceof Error ? err.message : 'Failed to generate questions.';
    res.status(500).json({ error: message });
  }
});

app.post('/api/flashcards/generate', async (req: Request, res: Response) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'Flashcard generator service key is not configured.',
      });
      return;
    }

    const { subject, topic, count = 6 } = req.body as {
      subject?: string;
      topic?: string;
      count?: number;
    };

    if (!subject || typeof subject !== 'string' || !topic || typeof topic !== 'string') {
      res.status(400).json({ error: 'Both subject and topic are required.' });
      return;
    }

    const safeCount = Math.min(Math.max(Number(count) || 6, 1), 15);
    const prompt = `Create ${safeCount} high-yield JAMB/UTME study flashcards for the subject "${subject}" focusing on the topic "${topic}".
Each flashcard must have:
- front: A crisp question, term, formula prompt, or key concept (max 160 chars).
- back: A clear, accurate definition, rule, formula, or answer with a quick memory tip (max 380 chars).
- topic: Concise sub-topic label (max 40 chars).`;

    const interaction = await ai.interactions.create({
      model: MODEL_NAME,
      input: prompt,
      system_instruction:
        'You are an outstanding Nigerian UTME/JAMB tutor creating concise, memorable flashcards for exam mastery. Output strictly valid JSON.',
      generation_config: {
        thinking_level: 'low',
      },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            cards: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  front: { type: 'string' },
                  back: { type: 'string' },
                  topic: { type: 'string' },
                },
                required: ['front', 'back', 'topic'],
              },
            },
          },
          required: ['cards'],
        },
      },
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      res.status(502).json({ error: 'Empty response from flashcard generator.' });
      return;
    }

    const parsed = JSON.parse(rawText) as {
      cards?: Array<{ front: string; back: string; topic: string }>;
    };

    const cards = (parsed.cards ?? [])
      .filter((c) => typeof c.front === 'string' && typeof c.back === 'string')
      .map((c) => ({
        subject: subject.slice(0, 80),
        topic: (c.topic || topic).slice(0, 100),
        front: c.front.trim().slice(0, 500),
        back: c.back.trim().slice(0, 1000),
        sourceYear: 'AI Deck',
      }));

    res.json({ cards });
  } catch (err) {
    console.error('Error generating flashcards:', err);
    const message = err instanceof Error ? err.message : 'Failed to generate flashcards.';
    res.status(500).json({ error: message });
  }
});

app.post('/api/analytics/advice', async (req: Request, res: Response) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'Study plan service key is not configured.',
      });
      return;
    }

    const { jambScore, subjectBreakdown, weakTopics, strongTopics, selectedYear } = req.body as {
      jambScore?: number;
      subjectBreakdown?: Array<{ subject: string; score: number; accuracy: number }>;
      weakTopics?: Array<{ subject: string; topic: string; accuracy: number }>;
      strongTopics?: Array<{ subject: string; topic: string; accuracy: number }>;
      selectedYear?: string;
    };

    const prompt = `A student just finished a ${selectedYear === 'ALL' ? '2010–2026 mixed' : selectedYear} JAMB CBT practice exam on Future Leaders CBT App.
Score: ${jambScore ?? 0}/400
Subject Breakdown: ${JSON.stringify(subjectBreakdown ?? [])}
Weak Topics: ${JSON.stringify((weakTopics ?? []).slice(0, 6))}
Strong Topics: ${JSON.stringify((strongTopics ?? []).slice(0, 4))}

Give a concise, encouraging, high-impact 4-step study action plan tailored specifically to these weak topics and scores to push their JAMB score higher next attempt. Keep each bullet under 30 words. Plain text, no markdown headers.`;

    const interaction = await ai.interactions.create({
      model: MODEL_NAME,
      input: prompt,
      system_instruction:
        'You are an experienced Nigerian JAMB academic mentor. Be encouraging, specific, practical, and concise.',
      generation_config: {
        thinking_level: 'low',
      },
      store: false,
    });

    const advice = interaction.output_text?.trim();
    if (!advice) {
      res.status(502).json({ error: 'Empty response from study plan generator.' });
      return;
    }

    res.json({ advice });
  } catch (err) {
    console.error('Error generating study advice:', err);
    const message = err instanceof Error ? err.message : 'Failed to generate study plan.';
    res.status(500).json({ error: message });
  }
});

async function startServer() {
  if (!isProduction) {
    // Prevent Vite 8's injected @vite/client from opening a doomed HMR WebSocket
    // on port 24678 behind Cloud Run's proxy when HMR is disabled.
    app.get('/@vite/client', (_req: Request, res: Response) => {
      res.type('application/javascript').send(`
const sheetsMap = new Map();

export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else {
    style.textContent = content;
  }
}

export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}

export function injectQuery(url, queryToInject) {
  if (!url || !queryToInject) return url;
  if (url.startsWith('data:') || url.startsWith('http://') || url.startsWith('https://')) return url;
  const sep = url.includes('?') ? '&' : '?';
  return url + sep + queryToInject;
}

export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    invalidate() {},
    decline() {},
    on() {},
    off() {},
    send() {},
  };
}

export class ErrorOverlay extends HTMLElement {}
`);
    });

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        watch: null,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      const indexHtml = path.join(distPath, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Future Leaders CBT App server listening on port ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
