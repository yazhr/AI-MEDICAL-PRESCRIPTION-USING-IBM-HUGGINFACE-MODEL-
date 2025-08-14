from pydantic import BaseModel, EmailStr, Field
from typing import Optional, List
from datetime import datetime, date

class UserProfile(BaseModel):
    user_id: str
    first_name: str
    last_name: str
    email: EmailStr
    phone: Optional[str] = None
    dob: Optional[date] = None
    gender: Optional[str] = None
    allergies: List[str] = []
    medical_conditions: List[str] = []
    notes: Optional[str] = None
    member_since: datetime = Field(default_factory=datetime.now)
    profile_image: Optional[str] = None
    prescription_count: int = 0
    report_count: int = 0
    
    class Config:
        schema_extra = {
            "example": {
                "user_id": "123e4567-e89b-12d3-a456-426614174000",
                "first_name": "John",
                "last_name": "Smith",
                "email": "john.smith@example.com",
                "phone": "(555) 123-4567",
                "dob": "1985-06-15",
                "gender": "male",
                "allergies": ["Penicillin", "Sulfa Drugs", "Shellfish"],
                "medical_conditions": ["Hypertension", "Type 2 Diabetes"],
                "notes": "No significant medical history. Regular check-ups show good health indicators.",
                "member_since": "2025-06-01T00:00:00",
                "profile_image": "profile_123.jpg",
                "prescription_count": 12,
                "report_count": 8
            }
        }
        
class UserProfileUpdate(BaseModel):
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    dob: Optional[date] = None
    gender: Optional[str] = None
    allergies: Optional[List[str]] = None
    medical_conditions: Optional[List[str]] = None
    notes: Optional[str] = None
    profile_image: Optional[str] = None
    
    class Config:
        schema_extra = {
            "example": {
                "first_name": "John",
                "last_name": "Smith",
                "email": "john.smith@example.com",
                "phone": "(555) 123-4567",
                "dob": "1985-06-15",
                "gender": "male",
                "allergies": ["Penicillin", "Sulfa Drugs", "Shellfish"],
                "medical_conditions": ["Hypertension", "Type 2 Diabetes"],
                "notes": "No significant medical history. Regular check-ups show good health indicators.",
                "profile_image": "profile_123.jpg"
            }
        }
