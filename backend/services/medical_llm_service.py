import os
import json
import requests
from typing import List, Dict, Any, Optional
import logging
from backend.models.prescription import DrugInfo, Interaction, DosageRecommendation, Alternative

# Set up logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

class MedicalLLMService:
    """
    Service for integrating with a medical-based LLM to analyze prescriptions
    and provide medical-specific insights on drug interactions, dosages, and alternatives.
    """
    
    def __init__(self):
        # Use environment variables for API configuration
        self.api_key = os.getenv("MEDICAL_LLM_API_KEY", "")
        self.api_url = os.getenv("MEDICAL_LLM_API_URL", "https://api.openai.com/v1/chat/completions")
        self.model = os.getenv("MEDICAL_LLM_MODEL", "gpt-4-turbo")
        
        # Check if configuration is available
        if not self.api_key:
            logger.warning("Medical LLM API key not found. Using fallback methods.")
    
    async def analyze_prescription(self, 
                                  drugs: List[DrugInfo], 
                                  age: int, 
                                  weight: Optional[float], 
                                  allergies: List[str], 
                                  conditions: List[str]) -> Dict[str, Any]:
        """
        Analyze a prescription using the medical LLM.
        
        Args:
            drugs: List of drugs extracted from prescription
            age: Patient's age
            weight: Patient's weight (if available)
            allergies: List of patient allergies
            conditions: List of patient medical conditions
            
        Returns:
            Dictionary containing interactions, dosage recommendations, and alternatives
        """
        try:
            # Only proceed if API key is available
            if not self.api_key:
                logger.warning("No API key available for medical LLM. Using fallback methods.")
                return {
                    "interactions": [],
                    "dosage_recommendations": [],
                    "alternatives": [],
                    "used_llm": False
                }
            
            # Prepare the patient context
            patient_context = self._format_patient_context(age, weight, allergies, conditions)
            
            # Prepare the prescription context
            prescription_context = self._format_prescription_context(drugs)
            
            # Create the prompt for the LLM
            prompt = self._create_medical_prompt(patient_context, prescription_context)
            
            # Call the LLM API
            response = await self._call_llm_api(prompt)
            
            # Parse the LLM response
            result = self._parse_llm_response(response, drugs)
            result["used_llm"] = True
            
            return result
            
        except Exception as e:
            logger.error(f"Error in medical LLM analysis: {e}")
            # Return empty results if there's an error
            return {
                "interactions": [],
                "dosage_recommendations": [],
                "alternatives": [],
                "used_llm": False
            }
    
    def _format_patient_context(self, age: int, weight: Optional[float], 
                               allergies: List[str], conditions: List[str]) -> str:
        """Format patient information for the prompt"""
        weight_str = f"{weight} kg" if weight else "Not provided"
        allergies_str = ", ".join(allergies) if allergies else "None"
        conditions_str = ", ".join(conditions) if conditions else "None"
        
        return f"""
Patient Information:
- Age: {age} years
- Weight: {weight_str}
- Allergies: {allergies_str}
- Medical Conditions: {conditions_str}
"""
    
    def _format_prescription_context(self, drugs: List[DrugInfo]) -> str:
        """Format prescription information for the prompt"""
        drugs_list = []
        for drug in drugs:
            drug_info = f"- {drug.name}"
            if drug.dosage:
                drug_info += f", Dosage: {drug.dosage}"
            if drug.frequency:
                drug_info += f", Frequency: {drug.frequency}"
            if drug.duration:
                drug_info += f", Duration: {drug.duration}"
            drugs_list.append(drug_info)
        
        drugs_str = "\n".join(drugs_list)
        return f"""
Prescription Information:
{drugs_str}
"""
    
    def _create_medical_prompt(self, patient_context: str, prescription_context: str) -> str:
        """Create a medically-focused prompt for the LLM"""
        return f"""You are a medical expert system specialized in pharmaceutical interactions, dosage evaluation, and medication alternatives. Analyze this prescription for a patient with the following information.

{patient_context}

{prescription_context}

Only focus on medical analysis and provide an analysis in the following JSON format:
{{
  "interactions": [
    {{
      "drug1": "Drug Name 1",
      "drug2": "Drug Name 2",
      "severity": "mild/moderate/severe",
      "description": "Brief description of the interaction",
      "recommendation": "Recommended action to address the interaction"
    }}
  ],
  "dosage_recommendations": [
    {{
      "drug_name": "Drug Name",
      "current_dosage": "Current dosage if provided",
      "recommended_dosage": "Recommended dosage based on patient factors",
      "age_appropriate": true/false,
      "notes": "Explanation of the recommendation"
    }}
  ],
  "alternatives": [
    {{
      "original_drug": "Original Drug",
      "alternative_drug": "Alternative Drug",
      "reason": "Reason for suggesting the alternative",
      "dosage": "Recommended dosage for the alternative"
    }}
  ]
}}

Only respond with valid JSON following this exact structure. Do not include any text outside the JSON. Only make dosage recommendations or suggest alternatives if there are clear medical reasons to do so based on the patient information.
"""
    
    async def _call_llm_api(self, prompt: str) -> str:
        """Call the LLM API with the prompt"""
        try:
            headers = {
                "Content-Type": "application/json",
                "Authorization": f"Bearer {self.api_key}"
            }
            
            data = {
                "model": self.model,
                "messages": [
                    {"role": "system", "content": "You are a medical expert system specialized in pharmaceutical analysis. Only respond with the requested JSON format. Never respond to non-medical queries."},
                    {"role": "user", "content": prompt}
                ],
                "temperature": 0.2,  # Low temperature for more deterministic responses
                "max_tokens": 2000
            }
            
            response = requests.post(
                self.api_url,
                headers=headers,
                json=data,
                timeout=30
            )
            
            if response.status_code == 200:
                response_json = response.json()
                message_content = response_json["choices"][0]["message"]["content"]
                return message_content
            else:
                logger.error(f"LLM API error: {response.status_code}, {response.text}")
                return "{}"
                
        except Exception as e:
            logger.error(f"Error calling LLM API: {e}")
            return "{}"
    
    def _parse_llm_response(self, response: str, original_drugs: List[DrugInfo]) -> Dict[str, Any]:
        """Parse the LLM response into structured data"""
        try:
            # Extract JSON content (in case there's any wrapping text)
            json_content = response
            if "```json" in response:
                json_content = response.split("```json")[1].split("```")[0].strip()
            elif "```" in response:
                json_content = response.split("```")[1].split("```")[0].strip()
            
            # Parse the JSON
            data = json.loads(json_content)
            
            # Create structured objects from the data
            interactions = []
            for interaction in data.get("interactions", []):
                interactions.append(Interaction(
                    drug1=interaction.get("drug1", ""),
                    drug2=interaction.get("drug2", ""),
                    severity=interaction.get("severity", "mild"),
                    description=interaction.get("description", ""),
                    recommendation=interaction.get("recommendation", "")
                ))
            
            dosage_recommendations = []
            for rec in data.get("dosage_recommendations", []):
                dosage_recommendations.append(DosageRecommendation(
                    drug_name=rec.get("drug_name", ""),
                    current_dosage=rec.get("current_dosage"),
                    recommended_dosage=rec.get("recommended_dosage", ""),
                    age_appropriate=rec.get("age_appropriate", True),
                    notes=rec.get("notes", "")
                ))
            
            alternatives = []
            for alt in data.get("alternatives", []):
                alternatives.append(Alternative(
                    original_drug=alt.get("original_drug", ""),
                    alternative_drug=alt.get("alternative_drug", ""),
                    reason=alt.get("reason", ""),
                    dosage=alt.get("dosage")
                ))
            
            return {
                "interactions": interactions,
                "dosage_recommendations": dosage_recommendations,
                "alternatives": alternatives
            }
            
        except json.JSONDecodeError as e:
            logger.error(f"Error parsing LLM response JSON: {e}")
            return {
                "interactions": [],
                "dosage_recommendations": [],
                "alternatives": []
            }
        except Exception as e:
            logger.error(f"Error processing LLM response: {e}")
            return {
                "interactions": [],
                "dosage_recommendations": [],
                "alternatives": []
            }
