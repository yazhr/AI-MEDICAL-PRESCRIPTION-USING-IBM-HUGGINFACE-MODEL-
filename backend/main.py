from fastapi import FastAPI, File, UploadFile, Form, HTTPException, Depends, Cookie
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse, JSONResponse, RedirectResponse
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
import os
import json
import asyncio
from typing import Optional, List, Dict, Any
import uvicorn
from dotenv import load_dotenv

from backend.services.ocr_service_simple import OCRService
from backend.services.nlp_service import NLPService
from backend.services.drug_interaction_service import DrugInteractionService
from backend.services.report_service import ReportService
from backend.services.email_service import EmailService
from backend.services.auth_service import auth_service
from backend.services.user_profile_service import user_profile_service
from backend.services.medical_llm_service import MedicalLLMService
from backend.models.prescription import PrescriptionData
from backend.models.user import User, UserCreate, UserLogin
from backend.models.user_profile import UserProfileUpdate

# Load environment variables
load_dotenv()

app = FastAPI(title="Drug Safety & Interaction Analyzer", version="1.0.0")

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount static files
app.mount("/static", StaticFiles(directory="frontend/static"), name="static")

# Initialize services
ocr_service = OCRService()
nlp_service = NLPService()
drug_service = DrugInteractionService()
report_service = ReportService()
email_service = EmailService()
medical_llm_service = MedicalLLMService()

# Dependency for checking authentication
async def get_current_user(session: Optional[str] = Cookie(None)) -> Optional[User]:
    if session:
        return await auth_service.validate_token(session)
    return None

@app.get("/")
async def root(user: Optional[User] = Depends(get_current_user)):
    """Serve the appropriate HTML page based on authentication status"""
    if user:
        return FileResponse("frontend/dashboard.html")
    return FileResponse("frontend/index.html")

@app.get("/index_professional.html")
async def index_professional():
    """Serve the professional index page"""
    return FileResponse("frontend/index_professional.html")

@app.get("/login")
async def login_page():
    """Serve the login page"""
    return FileResponse("frontend/login.html")

@app.get("/signup")
async def signup_page():
    """Serve the signup page"""
    return FileResponse("frontend/signup.html")

@app.get("/dashboard")
async def dashboard(user: User = Depends(get_current_user)):
    """Serve the dashboard page (authenticated users only)"""
    if not user:
        return RedirectResponse(url="/login")
    return FileResponse("frontend/dashboard.html")

@app.get("/history")
async def history_page(user: User = Depends(get_current_user)):
    """Serve the prescription history page (authenticated users only)"""
    if not user:
        return RedirectResponse(url="/login")
    return FileResponse("frontend/history.html")

@app.get("/profile")
async def profile_page(user: User = Depends(get_current_user)):
    """Serve the user profile page (authenticated users only)"""
    if not user:
        return RedirectResponse(url="/login")
    return FileResponse("frontend/profile.html")

@app.get("/upload-diagnostic")
async def upload_diagnostic_page():
    """Serve the upload diagnostic tool page (development/testing only)"""
    return FileResponse("frontend/upload_diagnostic.html")

@app.get("/analyze")
async def analyze_page(user: Optional[User] = Depends(get_current_user)):
    """Serve the analysis page"""
    if not user:
        return RedirectResponse(url="/login")
    return FileResponse("frontend/analyze_professional.html")

@app.get("/analyze_professional.html")
async def analyze_professional_page(user: Optional[User] = Depends(get_current_user)):
    """Serve the professional analysis page"""
    if not user:
        return RedirectResponse(url="/login")
    return FileResponse("frontend/analyze_professional.html")
    
@app.get("/analyze_stepwise")
async def analyze_stepwise_page(user: Optional[User] = Depends(get_current_user)):
    """Serve the step-by-step analysis page"""
    if not user:
        return RedirectResponse(url="/login")
    return FileResponse("frontend/analyze_stepwise.html")

# Authentication endpoints
@app.post("/api/auth/signup")
async def signup(user_create: UserCreate):
    """Sign up a new user"""
    try:
        user = await auth_service.create_user(user_create)
        return {"success": True, "user": user}
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/auth/login")
async def login(user_login: UserLogin):
    """Login a user"""
    try:
        token = await auth_service.login_user(user_login)
        if token:
            response = {"success": True}
            response = JSONResponse(content=response)
            response.set_cookie(key="session", value=token, httponly=True, max_age=3600*24*7)
            return response
        else:
            raise HTTPException(status_code=401, detail="Invalid credentials")
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/auth/logout")
async def logout(session: Optional[str] = Cookie(None)):
    """Logout a user"""
    if session:
        await auth_service.logout_user(session)
    response = JSONResponse(content={"success": True})
    response.delete_cookie(key="session")
    return response

@app.get("/api/auth/user")
async def get_user(user: Optional[User] = Depends(get_current_user)):
    """Get the current user"""
    if user:
        return {"success": True, "user": user}
    raise HTTPException(status_code=401, detail="Not authenticated")

@app.post("/process-prescription")
async def process_prescription(
    file: Optional[UploadFile] = File(None),
    prescription_text: str = Form(""),
    age: int = Form(...),
    weight: Optional[float] = Form(None),
    allergies: str = Form(""),
    medical_conditions: str = Form(""),
    user: Optional[User] = Depends(get_current_user)
):
    """Process prescription and return analysis results"""
    try:
        # Step 1: Extract text from file or use provided text
        extracted_text = ""
        if file:
            # Save uploaded file
            file_path = f"uploads/{file.filename}"
            os.makedirs("uploads", exist_ok=True)
            with open(file_path, "wb") as buffer:
                content = await file.read()
                buffer.write(content)
            
            # OCR processing
            extracted_text = await ocr_service.extract_text(file_path)
        else:
            extracted_text = prescription_text

        if not extracted_text.strip():
            raise HTTPException(status_code=400, detail="No text found in prescription")

        # Step 2: NLP extraction of drug information
        drug_info = await nlp_service.extract_drug_info(extracted_text)
        
        # Step 3: Use Medical LLM to analyze the prescription
        medical_allergies = allergies.split(",") if allergies else []
        medical_conditions_list = medical_conditions.split(",") if medical_conditions else []
        
        llm_results = await medical_llm_service.analyze_prescription(
            drugs=drug_info,
            age=age,
            weight=weight,
            allergies=medical_allergies,
            conditions=medical_conditions_list
        )
        
        # Use LLM results if available, otherwise fall back to standard services
        if llm_results.get("used_llm", False):
            interactions = llm_results.get("interactions", [])
            dosage_recommendations = llm_results.get("dosage_recommendations", [])
            alternatives = llm_results.get("alternatives", [])
        else:
            # Step 4: Get drug interactions using standard service
            interactions = await drug_service.check_interactions(drug_info, medical_allergies)
            
            # Step 5: Get dosage recommendations
            dosage_recommendations = await drug_service.get_dosage_recommendations(drug_info, age, weight)
            
            # Step 6: Get alternative medications
            alternatives = await drug_service.get_alternatives(drug_info, medical_allergies)
        
        # Step 6: Create prescription data object
        prescription_data = PrescriptionData(
            extracted_text=extracted_text,
            drug_info=drug_info,
            patient_age=age,
            patient_weight=weight,
            allergies=allergies.split(",") if allergies else [],
            medical_conditions=medical_conditions.split(",") if medical_conditions else [],
            interactions=interactions,
            dosage_recommendations=dosage_recommendations,
            alternatives=alternatives,
            used_llm=llm_results.get("used_llm", False)
        )
        
        # Associate with user if logged in
        if user:
            prescription_data.user_id = user.id
            prescription_data.user_email = user.email
        
        # Store for report generation
        report_id = await report_service.store_prescription_data(prescription_data)
        
        # Custom result logic: If no interactions, allergies, or side effects, print safe message
        result_message = ""
        alerts = []
        if not interactions and not dosage_recommendations and not alternatives:
            result_message = "Prescription is safe for the patient."
        else:
            if interactions:
                for inter in interactions:
                    alerts.append(f"ALERT: {inter.drug1} + {inter.drug2}: {inter.severity.upper()} - {inter.description} | Recommendation: {inter.recommendation}")
            if dosage_recommendations:
                for rec in dosage_recommendations:
                    if not rec.age_appropriate:
                        alerts.append(f"DOSAGE ALERT: {rec.drug_name} - {rec.notes}")
            if alternatives:
                for alt in alternatives:
                    alerts.append(f"ALTERNATIVE: {alt.original_drug} -> {alt.alternative_drug}: {alt.reason}")
            result_message = "\n".join(alerts)
        return {
            "success": True,
            "report_id": report_id,
            "extracted_text": extracted_text,
            "drug_info": drug_info,
            "interactions": interactions,
            "dosage_recommendations": dosage_recommendations,
            "alternatives": alternatives,
            "result_message": result_message
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/report/{report_id}")
async def view_report(report_id: str, user: Optional[User] = Depends(get_current_user)):
    """Serve the report viewing page or redirect to the PDF"""
    if not user:
        return RedirectResponse(url="/login")
    return RedirectResponse(url=f"/download-report/{report_id}")

@app.get("/api/user/profile")
async def get_user_profile(user: User = Depends(get_current_user)):
    """Get user profile data"""
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    # Try to get the user profile
    profile = await user_profile_service.get_profile(user.id)
    
    # If profile doesn't exist, create a default one
    if not profile:
        # Create default profile with name split into first/last
        name_parts = user.name.split(maxsplit=1)
        first_name = name_parts[0]
        last_name = name_parts[1] if len(name_parts) > 1 else ""
        
        from backend.models.user_profile import UserProfile
        profile = UserProfile(
            user_id=user.id,
            first_name=first_name,
            last_name=last_name,
            email=user.email,
            member_since=user.created_at
        )
        
        # Save the new profile
        await user_profile_service.create_profile(profile)
    
    # Return profile data in the expected format
    profile_data = {
        "firstName": profile.first_name,
        "lastName": profile.last_name,
        "email": profile.email,
        "phone": profile.phone or "(555) 123-4567",  # Default if not set
        "dob": profile.dob.isoformat() if profile.dob else "1985-06-15",  # Default if not set
        "gender": profile.gender or "male",  # Default if not set
        "memberSince": profile.member_since.strftime("%B %Y"),
        "prescriptionCount": profile.prescription_count,
        "reportCount": profile.report_count,
        "allergies": profile.allergies,
        "conditions": profile.medical_conditions,
        "notes": profile.notes or "No significant medical history. Regular check-ups show good health indicators."  # Default if not set
    }
    
    return {"success": True, "profile": profile_data}

@app.post("/api/user/profile")
async def update_user_profile(
    profile_update: Dict[str, Any],
    user: User = Depends(get_current_user)
):
    """Update user profile data"""
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    # Convert the incoming data to our expected format
    update_data = {
        "first_name": profile_update.get("firstName"),
        "last_name": profile_update.get("lastName"),
        "email": profile_update.get("email"),
        "phone": profile_update.get("phone"),
        "dob": profile_update.get("dob"),
        "gender": profile_update.get("gender"),
        "allergies": profile_update.get("allergies"),
        "medical_conditions": profile_update.get("conditions"),
        "notes": profile_update.get("notes")
    }
    
    # Create update object (only non-None values will be used)
    update_obj = UserProfileUpdate(**{k: v for k, v in update_data.items() if v is not None})
    
    # Update the profile
    updated_profile = await user_profile_service.update_profile(user.id, update_obj)
    
    if not updated_profile:
        raise HTTPException(status_code=404, detail="Profile not found")
    
    return {"success": True, "message": "Profile updated successfully"}

@app.get("/api/user/prescriptions")
async def get_user_prescriptions(
    user: User = Depends(get_current_user),
    status: Optional[str] = None,
    from_date: Optional[str] = None,
    to_date: Optional[str] = None,
    search: Optional[str] = None,
    page: int = 1,
    limit: int = 10
):
    """Get user prescription history"""
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    # In a real app, you would get this from your database with proper filtering
    # For now, return mock data
    prescriptions = [
        {
            "id": "RX-2025-001",
            "date": "Aug 12, 2025",
            "medications": ["Lisinopril", "Metformin", "Atorvastatin"],
            "status": "safe",
            "reportId": "2bc6c950-f13b-4540-9a2a-93db479206b7"
        },
        {
            "id": "RX-2025-002",
            "date": "Aug 10, 2025",
            "medications": ["Amoxicillin", "Ibuprofen", "Loratadine", "Acetaminophen"],
            "status": "warning",
            "reportId": "72bef806-6d7b-4eb4-8431-ef670c81c17c"
        },
        {
            "id": "RX-2025-003",
            "date": "Aug 8, 2025",
            "medications": ["Warfarin", "Aspirin", "Citalopram"],
            "status": "danger",
            "reportId": "f27d8bc9-932f-47a9-a312-0909861ab14d"
        },
        {
            "id": "RX-2025-004",
            "date": "Aug 5, 2025",
            "medications": ["Levothyroxine", "Omeprazole"],
            "status": "safe",
            "reportId": "bcf426a3-c52c-4321-b57b-782849018d77"
        },
        {
            "id": "RX-2025-005",
            "date": "Aug 2, 2025",
            "medications": ["Fluoxetine", "Vitamin D", "Calcium"],
            "status": "safe",
            "reportId": "ac435c22-1fab-4060-9562-5a2139942965"
        }
    ]
    
    # Apply filters (in a real app, this would be done in the database query)
    filtered_prescriptions = prescriptions
    
    if status and status != "all":
        filtered_prescriptions = [p for p in filtered_prescriptions if p["status"] == status]
    
    if search:
        search = search.lower()
        filtered_prescriptions = [
            p for p in filtered_prescriptions 
            if search in p["id"].lower() or 
               any(search in med.lower() for med in p["medications"])
        ]
    
    # Calculate pagination
    total = len(filtered_prescriptions)
    start_idx = (page - 1) * limit
    end_idx = start_idx + limit
    
    return {
        "success": True,
        "prescriptions": filtered_prescriptions[start_idx:end_idx],
        "total": total,
        "page": page,
        "limit": limit,
        "pages": (total + limit - 1) // limit  # ceiling division
    }

@app.get("/download-report/{report_id}")
async def download_report(report_id: str):
    """Generate and download PDF report"""
    try:
        pdf_path = await report_service.generate_pdf_report(report_id)
        return FileResponse(
            pdf_path,
            media_type="application/pdf",
            filename=f"drug_analysis_report_{report_id}.pdf"
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/email-report")
async def email_report(
    report_id: str = Form(...),
    email: str = Form(...)
):
    """Send report via email"""
    try:
        success = await email_service.send_report(report_id, email)
        if success:
            return {"success": True, "message": "Report sent successfully"}
        else:
            raise HTTPException(status_code=500, detail="Failed to send email")
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

if __name__ == "__main__":
    uvicorn.run(
        "main:app",
        host=os.getenv("HOST", "localhost"),
        port=int(os.getenv("PORT", 8000)),
        reload=True
    )
