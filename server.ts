import express from 'express';
import path from 'path';
import fs from 'fs';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type } from '@google/genai';
import dotenv from 'dotenv';

dotenv.config();

// Initialize Express
const app = express();
app.use(express.json());
const PORT = 3000;

// Initialize Google GenAI client (Server-Side)
const geminiApiKey = process.env.GEMINI_API_KEY || '';
const ai = new GoogleGenAI({
  apiKey: geminiApiKey,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

// Relational DB Emulator Files & Models
const DB_FILE = path.join(process.cwd(), 'mysql_emulated_db.json');

interface UserRow {
  id: number;
  username: string;
  password_hash: string;
  created_at: string;
}

interface UserProgressRow {
  id: number;
  userId: number;
  subject: 'automobile' | 'python';
  topicId: string;
  assessmentScore: number;
  isCompleted: boolean;
  updatedAt: string;
}

interface DbStructure {
  users: UserRow[];
  user_progress: UserProgressRow[];
}

interface SqlLog {
  id: string;
  timestamp: string;
  query: string;
  params: string;
  affectedRows: number;
  durationMs: number;
  status: 'SUCCESS' | 'ERROR';
}

// Memory tables
let db: DbStructure = {
  users: [],
  user_progress: [],
};

let sqlLogs: SqlLog[] = [];

// Initialize or Load persistent emulator
function initDatabase() {
  if (fs.existsSync(DB_FILE)) {
    try {
      db = JSON.parse(fs.readFileSync(DB_FILE, 'utf-8'));
    } catch (e) {
      console.error('Error loading DB file, resetting database', e);
    }
  } else {
    persistDb();
  }
}

function persistDb() {
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
}

// Log a SQL execution inside our virtual console
function runSqlQuery(query: string, params: any[], action: () => { affectedRows: number; result?: any }): any {
  const start = Date.now();
  try {
    const formattedQuery = query.replace(/\?/g, (_, __) => {
      const p = params.shift();
      return typeof p === 'string' ? `'${p}'` : p;
    });

    const actionResult = action();
    const end = Date.now();
    
    const log: SqlLog = {
      id: `sql_${Math.random().toString(36).substr(2, 9)}`,
      timestamp: new Date().toISOString().replace('T', ' ').substring(0, 19),
      query: formattedQuery,
      params: JSON.stringify(params),
      affectedRows: actionResult.affectedRows,
      durationMs: end - start,
      status: 'SUCCESS',
    };
    sqlLogs.unshift(log); // Keep latest queries first
    if (sqlLogs.length > 100) sqlLogs.pop();
    persistDb();
    return actionResult.result;
  } catch (err: any) {
    const end = Date.now();
    const log: SqlLog = {
      id: `sql_${Math.random().toString(36).substr(2, 9)}`,
      timestamp: new Date().toISOString().replace('T', ' ').substring(0, 19),
      query: query,
      params: JSON.stringify(params),
      affectedRows: 0,
      durationMs: end - start,
      status: 'ERROR',
    };
    sqlLogs.unshift(log);
    console.error(`SQL ERROR: ${query}`, err);
    throw err;
  }
}

initDatabase();

// Define Topic Data shared across client-server
const TOPICS = [
  {
    id: 'internal_combustion',
    subject: 'automobile',
    title: 'Internal Combustion 4-Stroke Engine',
    description: 'Master the core mechanics of thermodynamic conversion inside pistons and crankshaft assemblies.',
    difficulty: 'Intermediate',
    subtopics: ['Combustion Chamber & Cylinder Heads', 'The 4-Stroke Cycle (Intake, Compression, Power, Exhaust)', 'Piston Mechanical Geometry', 'Crankshaft & Flywheel Rotational Inertia'],
    requiredPart: 'piston_engine',
  },
  {
    id: 'aerodynamics_chassis',
    subject: 'automobile',
    title: 'Vehicle Aerodynamics & Chassis Structure',
    description: 'Learn hydrodynamic flow control, drag coefficients, steering geometries, and dynamic structural loads.',
    difficulty: 'Beginner',
    subtopics: ['Chassis Space-frame Mechanics', 'Drag Coefficient (Cd) & Frontal Surface Area', 'Wheel Alignment Angle (Camber, Caster, Toe)', 'Axles and Shock Dampening'],
    requiredPart: 'chassis_wheels',
  },
  {
    id: 'gears_transmission',
    subject: 'automobile',
    title: 'Mechanical Transmission & Axle Differential',
    description: 'Deconstruct load matching using torque multipliers, planetary gears, and outer wheel speed differentials.',
    difficulty: 'Advanced',
    subtopics: ['Gear Reduction Ratios & Mechanical Advantage', 'Manual vs. Automatic Planetary Gearsets', 'Torque Converters & Clutch Dissipation', 'Bevel Gear Axle Differentials'],
    requiredPart: 'gearbox',
  },
  {
    id: 'python_basics',
    subject: 'python',
    title: 'Variables, Conditionals & Scopes',
    description: 'Grasp interpreter typing, conditional branching pathways, memory storage references, and outer local scopes.',
    difficulty: 'Beginner',
    subtopics: ['Dynamic Variables, Type Coercion & Immutability', 'Comparison Operators & Conditional Branches', 'Namespace Resolution Rules (LEGB Rule)', 'Simple Return Scopes in Functions'],
  },
  {
    id: 'lists_dicts',
    subject: 'python',
    title: 'Lists, Tuples, Dictionaries & Comprehensions',
    description: 'Dive deep into indexed collection array slices, hash map operations, read-only structures, and code comprehensions.',
    difficulty: 'Beginner',
    subtopics: ['Indexed Arrays (Lists) & Mutability Slicing', 'Tuple Efficiency & Immutable Structs', 'Hash Maps (Dictionaries) Lookup O(1) Speeds', 'List & Dict Comprehensions Syntax & Performance'],
  },
  {
    id: 'oop_dunder',
    subject: 'python',
    title: 'Object-Oriented Programming & Custom Dunder Methods',
    description: 'Design robust reusable blueprints, utilize inheritance hierarchies, override special python protocols.',
    difficulty: 'Intermediate',
    subtopics: ['Class Blueprint Construction & self Namespace', 'State Encapsulation & Inheritance Hierarchies', 'Special Metaprogramming Methods (__init__, __str__, __repr__)', 'Operator Overloading Protocols (e.g. __add__, __len__)'],
  },
  {
    id: 'decorators_generators',
    subject: 'python',
    title: 'Higher-Order Decorators & Generator Yields',
    description: 'Construct custom metaprogramming wrappers, lazily evaluate large datasets, structure efficient memory profiles.',
    difficulty: 'Advanced',
    subtopics: ['Closures & Functions as First-Class Citizens', 'The Decorator Pattern (@ wrapper syntax)', 'Generator Generators & the yield Statement', 'Memory Conservation Profiles on Large Iterators'],
  },
];


// API Endpoints: Database Query Logs
app.get('/api/sql-logs', (req, res) => {
  res.json({ logs: sqlLogs });
});

// API Endpoints: List Topics with complete completions per User
app.get('/api/topics/:userId', (req, res) => {
  const userId = parseInt(req.params.userId);
  const q = 'SELECT * FROM user_progress WHERE userId = ?;';
  const progressRows: UserProgressRow[] = runSqlQuery(q, [userId], () => {
    const list = db.user_progress.filter((p) => p.userId === userId);
    return { affectedRows: list.length, result: list };
  });

  const fullTopics = TOPICS.map((topic) => {
    const prog = progressRows.find((p) => p.topicId === topic.id);
    return {
      ...topic,
      isCompleted: prog ? prog.isCompleted : false,
      score: prog ? prog.assessmentScore : null,
    };
  });

  res.json({ topics: fullTopics });
});

// API Endpoints: Auth Session
app.post('/api/auth/signup', (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password are required' });
  }

  try {
    // 1. Check if user already exists
    const findQ = 'SELECT * FROM users WHERE username = ? LIMIT 1;';
    const existing = runSqlQuery(findQ, [username], () => {
      const match = db.users.find((u) => u.username.toLowerCase() === username.toLowerCase());
      return { affectedRows: match ? 1 : 0, result: match };
    });

    if (existing) {
      return res.status(400).json({ error: 'Username is already registered.' });
    }

    // 2. Insert new user row
    const insertQ = 'INSERT INTO users (username, password_hash, created_at) VALUES (?, ?, ?);';
    const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
    runSqlQuery(insertQ, [username, password, now], () => {
      const newId = db.users.length > 0 ? Math.max(...db.users.map((u) => u.id)) + 1 : 1;
      const newUser = { id: newId, username, password_hash: password, created_at: now };
      db.users.push(newUser);
      return { affectedRows: 1 };
    });

    // Fetch user back
    const userRow = db.users.find((u) => u.username.toLowerCase() === username.toLowerCase());
    res.json({ success: true, user: { id: userRow?.id, username: userRow?.username } });
  } catch (err: any) {
    res.status(500).json({ error: 'Database signup failure: ' + err.message });
  }
});

app.post('/api/auth/login', (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password are required' });
  }

  try {
    const findQ = 'SELECT * FROM users WHERE username = ? AND password_hash = ? LIMIT 1;';
    const user = runSqlQuery(findQ, [username, password], () => {
      const match = db.users.find(
        (u) => u.username.toLowerCase() === username.toLowerCase() && u.password_hash === password
      );
      return { affectedRows: match ? 1 : 0, result: match };
    });

    if (!user) {
      return res.status(401).json({ error: 'Invalid username or password.' });
    }

    res.json({ success: true, user: { id: user.id, username: user.username } });
  } catch (err: any) {
    res.status(500).json({ error: 'Database login failure: ' + err.message });
  }
});

// API Endpoints: Adaptive Learning Agent Actions
// Check Gemini key existence
app.use('/api/ai/*', (req, res, next) => {
  if (!geminiApiKey) {
    return res.status(500).json({
      error: 'GEMINI_API_KEY is not configured in the workspace secrets. Please add it in the Secrets panel.',
    });
  }
  next();
});

// START LESSON: Ask user what they know about the topic
app.post('/api/ai/start-lesson', async (req, res) => {
  const { userId, topicId } = req.body;
  const topic = TOPICS.find((t) => t.id === topicId);
  if (!topic) {
    return res.status(404).json({ error: 'Topic not found' });
  }

  try {
    const userPrompt = `You are an adaptive AI learning agent. The student is about to start a module on "${topic.title}" (${topic.subject} domain, level ${topic.difficulty}).
Key items of focus: ${topic.subtopics.join(', ')}.

First, welcome the student and politely ask what they already know about this topic. Detail the curriculum focus. Tell them that their answer will formulate a custom-tailored lesson program matching their existing level, bypassing the concepts they already master. Keep the response to 2 paragraphs MAX. Speak confidently as a helpful academic AI tutor. Do not conduct the test yet.`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash',
      contents: userPrompt,
    });

    res.json({
      sessionId: `session_${Math.random().toString(36).substr(2, 9)}`,
      currentTopicTitle: topic.title,
      question: response.text || 'Welcome to this module. What do you already know about this topic?',
    });
  } catch (err: any) {
    res.status(500).json({ error: 'Gemini tutorial startup error: ' + err.message });
  }
});

// TAILOR EDUCATION: Receives what the user knows, teaches what they don't know
app.post('/api/ai/submit-knowledge', async (req, res) => {
  const { topicId, userPriorKnowledge } = req.body;
  const topic = TOPICS.find((t) => t.id === topicId);
  if (!topic) {
    return res.status(404).json({ error: 'Topic not found' });
  }

  try {
    const prompt = `You are an adaptive AI learning agent.
We are studying the topic: "${topic.title}".
The overall content includes: ${topic.subtopics.join(', ')}.

The student has described their prior knowledge about this topic:
"${userPriorKnowledge}"

Instructions:
1. Analyze what the user already knows.
2. Formulate a personalized lesson. Highlight what they correctly know, but focus primarily on teaching them the subtopics, details, and deep concepts that they don't know or missed in their description.
3. Tailor the tone for high educational focus. For Python, write clear example blocks with rich syntax explanations. For automobiles, clearly detail the mechanics, physics equations, or structural details.
4. Conclude the tutorial by telling them that an interactive assessment (3-question test) is ready to test their understanding. Keep it comprehensive, clean, and highly structured (in Markdown format). Max 600 words of training.`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash',
      contents: prompt,
    });

    res.json({
      lessonContent: response.text || 'Error creating lesson',
    });
  } catch (err: any) {
    res.status(500).json({ error: 'Gemini adaptive lesson rendering error: ' + err.message });
  }
});

// GENERATE QUIZ: Creates 3 tailored questions with correct answers
app.post('/api/ai/generate-test', async (req, res) => {
  const { topicId, lessonContent } = req.body;
  const topic = TOPICS.find((t) => t.id === topicId);
  if (!topic) {
    return res.status(404).json({ error: 'Topic not found' });
  }

  try {
    const prompt = `Create a 3-question multiple choice test based on the lesson taught below:
Lesson Content:
${lessonContent}

JSON SCHEMA MUST EXACTLY MATCH THE SCHEMA:
An array of 3 questions with properties:
- question: (string)
- options: (array of 4 strings)
- correctAnswer: (string, must exactly match one of the values in options)
- explanation: (string explaining why this is the correct answer based on taught concepts)

Return only the valid JSON array as requested. Do not include extra wrappers or explanation context.`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              question: { type: Type.STRING },
              options: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              correctAnswer: { type: Type.STRING },
              explanation: { type: Type.STRING },
            },
            required: ['question', 'options', 'correctAnswer', 'explanation'],
          },
        },
      },
    });

    let questions = [];
    try {
      questions = JSON.parse(response.text || '[]');
    } catch (e) {
      console.error('Failed to parse Gemini quiz JSON response', response.text);
      throw new Error('Invalid JSON format returned from compiler agent.');
    }

    res.json({ questions });
  } catch (err: any) {
    res.status(500).json({ error: 'Gemini quiz generation error: ' + err.message });
  }
});

// SUBMIT QUIZ: Grade test and save securely inside the emulated MySQL database!
app.post('/api/ai/submit-test', async (req, res) => {
  const { userId, topicId, subject, score, totalQuestions } = req.body;
  if (!userId || !topicId || !subject) {
    return res.status(400).json({ error: 'Invalid parameters' });
  }

  const percentage = Math.round((score / totalQuestions) * 100);

  try {
    // 1. Check if progress already exists
    const findQ = 'SELECT * FROM user_progress WHERE userId = ? AND topicId = ? LIMIT 1;';
    const existing = runSqlQuery(findQ, [userId, topicId], () => {
      const match = db.user_progress.find((p) => p.userId === userId && p.topicId === topicId);
      return { affectedRows: match ? 1 : 0, result: match };
    });

    const now = new Date().toISOString().replace('T', ' ').substring(0, 19);

    if (existing) {
      // 2. Perform SQL Update
      const updateQ = 'UPDATE user_progress SET assessmentScore = ?, isCompleted = ?, updatedAt = ? WHERE userId = ? AND topicId = ?;';
      runSqlQuery(updateQ, [percentage, true, now, userId, topicId], () => {
        const idx = db.user_progress.findIndex((p) => p.userId === userId && p.topicId === topicId);
        if (idx !== -1) {
          db.user_progress[idx].assessmentScore = percentage;
          db.user_progress[idx].isCompleted = true;
          db.user_progress[idx].updatedAt = now;
        }
        return { affectedRows: 1 };
      });
    } else {
      // 3. Perform SQL Insert
      const insertQ = 'INSERT INTO user_progress (userId, subject, topicId, assessmentScore, isCompleted, updatedAt) VALUES (?, ?, ?, ?, ?, ?);';
      runSqlQuery(insertQ, [userId, subject, topicId, percentage, true, now], () => {
        const newId = db.user_progress.length > 0 ? Math.max(...db.user_progress.map((p) => p.id)) + 1 : 1;
        db.user_progress.push({
          id: newId,
          userId,
          subject,
          topicId,
          assessmentScore: percentage,
          isCompleted: true,
          updatedAt: now,
        });
        return { affectedRows: 1 };
      });
    }

    res.json({
      success: true,
      percentage,
      updatedAt: now,
    });
  } catch (err: any) {
    res.status(500).json({ error: 'Relational DB process failed on score persistence: ' + err.message });
  }
});

// ANALYZE CODE: Review python submissions using Gemini model
app.post('/api/ai/analyze-code', async (req, res) => {
  const { topicId, code } = req.body;
  const topic = TOPICS.find((t) => t.id === topicId);
  if (!topic) {
    return res.status(404).json({ error: 'Topic not found' });
  }

  try {
    const prompt = `You are an expert AI python code analyzer and tutor.
Review the following Python code submission for the topic "${topic.title}" (${topic.difficulty} level).

Student's code:
\`\`\`python
${code}
\`\`\`

The topic key items are: ${topic.subtopics.join(', ')}.

Instructions:
1. Validate the code correctness (ensure it is syntactically sound and attempts to address the topic). If they wrote blank code, non-Python code, or totally irrelevant code, set correct=false.
2. Formulate constructive, high-quality, encouraging academic feedback (Markdown format). Focus on both syntax details and structural improvements.
3. Compute a benchmarkScore (integer from 0 to 100) representing efficiency, correct practices, and pythonic standards.
4. Identify Big-O time and space complexity of their main logic (e.g. O(1), O(N), O(N log N)).
5. List 2-3 highly actionable optimization suggestions.

JSON SCHEMA MUST EXACTLY MATCH:
{
  "correct": (boolean),
  "feedback": (string, markdown),
  "benchmarkScore": (integer, 0 to 100),
  "complexity": (string),
  "suggestions": (array of strings)
}

Return ONLY the valid JSON object fitting the schema above. Do not wrap in markdown blocks.`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            correct: { type: Type.BOOLEAN },
            feedback: { type: Type.STRING },
            benchmarkScore: { type: Type.INTEGER },
            complexity: { type: Type.STRING },
            suggestions: {
              type: Type.ARRAY,
              items: { type: Type.STRING }
            }
          },
          required: ['correct', 'feedback', 'benchmarkScore', 'complexity', 'suggestions']
        }
      }
    });

    let analysis = {};
    try {
      analysis = JSON.parse(response.text || '{}');
    } catch (e) {
      console.error('Failed to parse Gemini code analysis JSON response', response.text);
      throw new Error('Invalid JSON format returned from code review agent.');
    }

    res.json(analysis);
  } catch (err: any) {
    res.status(500).json({ error: 'Gemini code analysis error: ' + err.message });
  }
});


async function startServer() {
  // Mounting Vite middleware
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  // Start Web Server
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Development custom full-stack server launched on http://localhost:${PORT}`);
  });
}

startServer();
