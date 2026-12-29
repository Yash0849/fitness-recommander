# Fitness Recommender

A full-stack MERN fitness and wellness application combining workout planning, diet and progress tracking, browser-based food classification, and live posture analysis.

## Features

- **Authentication & Profile Management** — JWT-based registration/login with `bcryptjs` password hashing, plus a fitness profile covering age, gender, height, weight, auto-calculated BMI, fitness goal, sleep hours, injury history, and experience level.
- **Personalized Workout Plans** — Rule-based 7-day workout generator tailored to goal, experience level, sleep quality, and injury history (with automatic substitutions and recovery adjustments).
- **Diet & Nutrition Tracking** — Daily meal logging with a local Indian/common food database and a backend nutrition search proxy supporting Edamam and USDA FoodData Central fallbacks.
- **Food Vision** — Client-side image classification using TensorFlow.js (`@tensorflow-models/mobilenet`) paired with backend nutrition mapping and automatic diet-log creation.
- **Live Posture Coach** — Real-time webcam pose tracking via MediaPipe Pose (`@mediapipe/pose`) with joint-angle scoring, rep counting, and session history persistence for squats, push-ups, deadlifts, and planks.
- **Dashboard, Progress & Wellness Tools** — Daily health metrics, weight/body-fat trend charts, todos, a community/social space, and a virtual health assistant.

## Tech Stack

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, React Router, Recharts, Framer Motion, Lucide React
- **Client ML / Vision:** TensorFlow.js, MobileNet v2, MediaPipe Pose
- **Backend:** Node.js, Express 5, MongoDB (Mongoose 8), JWT, `bcryptjs`, CORS
- **Testing:** Node.js built-in test runner (`node:test`)

## Project Structure

```text
fitness-recommander/
├── backend/
│   ├── controllers/     # Auth, diet logs, goals, posture, profile, progress, todos, vision, workouts
│   ├── middleware/      # Request validation middleware
│   ├── models/          # Mongoose schemas
│   ├── routes/          # Express route modules
│   ├── services/        # Workout rules, posture analysis, food recognition, nutrition search
│   ├── tests/           # Unit tests (node:test)
│   ├── utils/           # JWT middleware, BMI, pose angles, nutrition mapping, workout rules
│   └── server.js        # Backend entrypoint
└── frontend/
    └── src/
        ├── components/  # Dashboard, profile, vision, workout, and shared UI components
        ├── contexts/    # AuthContext
        ├── hooks/       # useFoodVision, usePostureCoach, useWorkoutPlan, useTheme
        ├── lib/         # Shared apiClient, API wrappers, local food database
        ├── pages/       # Dashboard, WorkoutPlans, DietTracking, Progress, Profile, AIVision, Social, VirtualDoctor
        ├── services/    # Feature-specific API and ML services
        └── utils/       # Auth storage and formatting helpers
