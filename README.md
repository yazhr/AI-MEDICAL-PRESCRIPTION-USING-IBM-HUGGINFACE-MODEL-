# Drug Safety & Interaction Analyzer

## Project Overview
This is an advanced Drug Safety & Interaction Analyzer with a FastAPI backend, HTML/CSS frontend, NLP drug extraction, drug interaction detection, and PDF report generation.

## Features
- **Medical NLP Integration**: Uses a custom Hugging Face model (RX3 drug extractor) for accurate medication extraction
- **Medical LLM Analysis**: Provides AI-powered analysis of drug interactions, dosages, and alternatives
- **OCR Processing**: Extract text from prescription images
- **Drug Interaction Detection**: Check for potential harmful drug interactions
- **PDF Report Generation**: Generate comprehensive PDF reports
- **User Authentication**: Secure login and user management
- **Responsive UI**: Professional user interface with dashboard

## Tech Stack
- **Backend**: Python, FastAPI
- **Frontend**: HTML, CSS, JavaScript
- **NLP Models**: Custom RX3 drug extractor (Hugging Face), Medical NER
- **OCR**: EasyOCR
- **Database**: Local JSON-based storage
- **Report Generation**: ReportLab

## Setup Instructions
1. Clone the repository
2. Create a virtual environment: `python -m venv .venv`
3. Activate the virtual environment: 
   - Windows: `.\.venv\Scripts\Activate.ps1`
   - Linux/Mac: `source .venv/bin/activate`
4. Install dependencies: `pip install -r requirements.txt`
5. Set up environment variables in `.env` file
6. Start the server: `python -m uvicorn backend.main:app --reload --host localhost --port 8000`
7. Access the application at http://localhost:8000

## Usage
1. Sign up or log in to your account
2. Upload a prescription image or enter prescription text
3. Enter patient information like age, weight, allergies
4. Analyze the prescription to detect potential issues
5. View detailed interaction reports
6. Download PDF reports or send via email

## API Endpoints
- `/process-prescription`: Process and analyze prescriptions
- `/download-report/{report_id}`: Generate and download PDF reports
- `/api/auth/*`: Authentication endpoints
- `/api/user/*`: User profile management

## Medical NLP Capabilities
- Extracts medication names, dosages, frequencies
- Identifies potential drug interactions
- Suggests alternative medications
- Provides dosage recommendations

## Screenshots
- Dashboard view
- Prescription analysis
- Report generation
- User profile
