# SignVision

SignVision is a full-stack web application that transforms a storefront photograph and a signage sketch into a customizable storefront concept preview. It features a React + TypeScript frontend and a FastAPI backend supporting both OpenAI-powered AI image editing and an offline illustrative demo mode.

## Features

- **Drag-and-Drop Asset Upload:** Upload a storefront photo and a signage sketch/concept (JPG or PNG, up to 10 MB each).
- **Interactive Before/After Comparison:** Inspect generated renders side-by-side against the original storefront with a draggable comparison slider.
- **Live Concept Customization:** Fine-tune and regenerate renders with controls for:
  - Brand name text
  - Sign color (curated presets or custom color picker)
  - Font style (`Sans-serif`, `Serif`, `Condensed`)
  - Sign size (`Compact`, `Standard`, `Large`)
  - Sign position (`Upper facade`, `Center facade`, `Lower facade`)
  - Background material (`Matte painted`, `Brushed metal`, `Natural wood`, `Illuminated acrylic`)
  - Lighting (`Daylight`, `Night`)
- **Variation History & Export:** Keep every regenerated render as a selectable concept variation and download any variation as **PNG** or **JPG**.
- **Two Rendering Modes:**
  - **AI Mode:** Uses OpenAI vision analysis (`gpt-4.1-mini` by default) and image editing (`gpt-image-1` by default) when `OPENAI_API_KEY` is configured.
  - **Demo Mode:** Runs automatically without an API key, generating an illustrative signboard composite on top of the uploaded storefront photo.

## Tech Stack

- **Frontend:** React 18, TypeScript, Vite 6, Tailwind CSS 4, Lucide React
- **Backend:** Python 3.10+, FastAPI, Uvicorn, Pillow, OpenAI Python SDK

## Prerequisites

- **Node.js** 20+
- **Python** 3.10+

## Getting Started

### 1. Backend Setup (FastAPI)

From the `SignVision` project directory:

```bash
# Create and activate a virtual environment (optional, recommended)
python -m venv .venv
# Windows (PowerShell): .\.venv\Scripts\Activate.ps1
# macOS/Linux: source .venv/bin/activate

# Install Python dependencies
python -m pip install -r backend/requirements.txt

# (Optional) Set your OpenAI API key for AI rendering
# Windows (PowerShell): $env:OPENAI_API_KEY="your-api-key"
# macOS/Linux: export OPENAI_API_KEY="your-api-key"

# Start the API server
python -m uvicorn main:app --app-dir backend --reload --host 127.0.0.1 --port 8000
```

The API runs at `http://127.0.0.1:8000`.

### 2. Frontend Setup (React + Vite)

In a second terminal, from the `SignVision` project directory:

```bash
# Install Node dependencies
npm install

# Start the development server
npm run dev
```

Open `http://localhost:5173` in your browser.

### Building for Production

```bash
npm run build
npm run preview
```

## Environment Variables

### Backend (`backend/.env.example`)

| Variable | Default | Description |
| --- | --- | --- |
| `OPENAI_API_KEY` | *(unset)* | Optional. Enables AI rendering; omits to run in demo mode. |
| `OPENAI_IMAGE_MODEL` | `gpt-image-1` | OpenAI model used for image editing. |
| `OPENAI_VISION_MODEL` | `gpt-4.1-mini` | OpenAI model used to analyze the storefront and sketch. |
| `SIGNVISION_STORAGE` | `./data` (inside `backend/`) | Directory where project uploads, metadata, and renders are stored. |
| `SIGNVISION_CORS_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173` | Comma-separated list of allowed frontend origins. |

### Frontend

| Variable | Default | Description |
| --- | --- | --- |
| `VITE_API_URL` | `http://127.0.0.1:8000` | Base URL for the FastAPI backend. |

## API Endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Check API status and active rendering mode (`ai` or `demo`). |
| `GET` | `/api/projects` | List all saved projects, sorted newest first. |
| `POST` | `/api/projects` | Create a project via multipart upload (`storefront`, `sketch`, optional `name`). |
| `GET` | `/api/projects/{project_id}` | Retrieve project metadata, URLs, and saved variations. |
| `POST` | `/api/projects/{project_id}/render` | Generate or regenerate a storefront preview with style options. |
| `GET` | `/api/projects/{project_id}/storefront` | Serve the original uploaded storefront image. |
| `GET` | `/api/projects/{project_id}/sketch` | Serve the original uploaded signage sketch. |
| `GET` | `/api/projects/{project_id}/render-image` | Serve the latest rendered image. |
| `GET` | `/api/projects/{project_id}/variations/{variation_id}` | Serve a specific saved render variation. |
| `GET` | `/api/projects/{project_id}/download` | Download a render (`?format=png\|jpg` and optional `&variation_id=...`). |

## Project Structure

```text
SignVision/
├── backend/
│   ├── .env.example        # Sample environment configuration
│   ├── main.py             # FastAPI app, validation, demo & AI rendering
│   └── requirements.txt    # Python dependencies
├── src/
│   ├── App.tsx             # Main UI (Overview, Upload, Processing, Results)
│   ├── main.tsx            # React entry point
│   ├── styles.css          # Application styles
│   └── variations.css      # Variation gallery styles
├── index.html
├── package.json
└── vite.config.ts
```

## Notes

- Uploaded images and generated variations are stored locally per project under `backend/data/`. Delete individual project folders there when temporary files are no longer needed.
- In AI mode, always review generated lettering and logos before using a preview as final artwork.
