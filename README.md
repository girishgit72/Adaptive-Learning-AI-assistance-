# AI-Powered Adaptive Learning Platform

An intelligent, full-stack educational technology platform designed to deliver hyper-personalized learning experiences. The application combines a responsive modern user interface, robust server-side routing, an emulated relational database layout for student progression, and deep integration with the Gemini AI Engine to dynamically tailor tutorials, generate context-aware quizzes, and provide real-time code reviews.

---

## 🚀 Key Features

- **Gemini AI Adaptive Engine:** Contextually evaluates student profiles to generate customized tutorials, produce real-time dynamic quizzes, and provide interactive automated code reviews within a Python sandbox environment.
- **Interactive SQL Stream (Emulated RDBMS):** Simulates live relational database behaviors (`users`, `user_progress` tables) using operational JSON streams, mimicking enterprise-level database states without overhead.
- **Dynamic User Experience:** Implements full-screen reactive layouts, live transition mechanics, and an intuitive instructional dashboard.
- **RESTful API Layer:** Secure, centralized server-side routing built for managing continuous assessment metrics and model feedback loops.

---

## 🛠️ Tech Stack & Architecture

### Frontend
- **React.js**: Modular component architecture managing complex global states and user progression paths.
- **Tailwind CSS**: High-fidelity utility framework providing cross-device responsiveness, smooth animation handling, and clean visual structures.

### Backend
- **Node.js & Express.js**: Microservice-ready architecture handling secure cross-origin resource requests, data sanitization, and structured interactions with upstream LLM engines.

### Simulation Layer
- **Emulated MySQL Data Store**: Memory-resident data layer tracking user profiles and adaptive milestones, demonstrating structured relational design and execution streams.

### Intelligence Layer
- **Google Gemini API**: Implements system prompting, strictly controlled JSON schemas, and streaming responses to power real-time student evaluation and adaptive content loops.

---

## 📊 System Workflow

```text
  ┌───────────────┐               ┌───────────────┐               ┌────────────────────┐
  │  React Client │ ◄───────────► │  Express API  │ ◄───────────► │  Gemini AI Engine  │
  └───────┬───────┘               └───────┬───────┘               └────────────────────┘
          │                               │
          │                               ▼
          │                    ┌────────────────────┐
          └──────────────────► │ Emulated SQL Store │
                               └────────────────────┘