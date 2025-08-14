from pydantic import BaseModel
from typing import List, Optional, Dict, Any
from datetime import datetime

class DrugInfo(BaseModel):
    name: str
    dosage: Optional[str] = None
    frequency: Optional[str] = None
    duration: Optional[str] = None
    confidence: float = 0.0

class Interaction(BaseModel):
    drug1: str
    drug2: str
    severity: str  # "mild", "moderate", "severe"
    description: str
    recommendation: str

class DosageRecommendation(BaseModel):
    drug_name: str
    current_dosage: Optional[str]
    recommended_dosage: str
    age_appropriate: bool
    notes: str

class Alternative(BaseModel):
    original_drug: str
    alternative_drug: str
    reason: str
    dosage: Optional[str] = None

class PrescriptionData(BaseModel):
    extracted_text: str
    drug_info: List[DrugInfo]
    patient_age: int
    patient_weight: Optional[float] = None
    allergies: List[str] = []
    medical_conditions: List[str] = []
    interactions: List[Interaction] = []
    dosage_recommendations: List[DosageRecommendation] = []
    alternatives: List[Alternative] = []
    created_at: datetime = datetime.now()
    report_id: Optional[str] = None
    used_llm: bool = False
    user_id: Optional[str] = None
    user_email: Optional[str] = None
