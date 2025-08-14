import asyncio
import requests
import json
import pandas as pd
import os
from typing import List, Dict, Any
from backend.models.prescription import DrugInfo, Interaction, DosageRecommendation, Alternative
from .drug_database import drug_database

class DrugInteractionService:
    def __init__(self):
        self.rxnav_base_url = "https://rxnav.nlm.nih.gov/REST"
        self.drug_db = drug_database  # Use the enhanced drug database
        print("DrugInteractionService initialized with enhanced database")
            
    def _normalize_drug_name(self, drug_name: str) -> str:
        """Normalize drug name for matching"""
        if not drug_name:
            return ""
        # Remove common suffixes and normalize
        normalized = drug_name.lower().strip()
        # Remove dosage information
        normalized = normalized.split()[0] if normalized else ""
        # Remove common drug suffixes
        suffixes = ['hcl', 'hydrochloride', 'sulfate', 'sodium', 'potassium', 'mg', 'mcg']
        for suffix in suffixes:
            if normalized.endswith(suffix):
                normalized = normalized.replace(suffix, '').strip()
        return normalized
        
    def _find_interactions_in_db(self, drug1: str, drug2: str) -> List[Dict]:
        """Find interactions between two drugs in the database"""
        if self.interactions_db is None:
            return []
            
        drug1_norm = self._normalize_drug_name(drug1)
        drug2_norm = self._normalize_drug_name(drug2)
        
        interactions = []
        
        # Search for exact matches first
        mask1 = (self.interactions_db['Drug 1'].str.lower().str.contains(drug1_norm, na=False)) & \
                (self.interactions_db['Drug 2'].str.lower().str.contains(drug2_norm, na=False))
        mask2 = (self.interactions_db['Drug 1'].str.lower().str.contains(drug2_norm, na=False)) & \
                (self.interactions_db['Drug 2'].str.lower().str.contains(drug1_norm, na=False))
        
        found_interactions = self.interactions_db[mask1 | mask2]
        
        for _, row in found_interactions.iterrows():
            interactions.append({
                'drug1': row['Drug 1'],
                'drug2': row['Drug 2'],
                'description': row['Interaction Description'],
                'severity': self._determine_severity(row['Interaction Description'])
            })
            
        return interactions
        
    def _determine_severity(self, description: str) -> str:
        """Determine interaction severity based on description"""
        description_lower = description.lower()
        
        if any(word in description_lower for word in ['severe', 'contraindicated', 'avoid', 'dangerous', 'fatal']):
            return 'high'
        elif any(word in description_lower for word in ['caution', 'monitor', 'may increase', 'may decrease']):
            return 'moderate'
        elif any(word in description_lower for word in ['minor', 'minimal', 'slight']):
            return 'low'
        else:
            return 'moderate'  # Default to moderate for unknown
        
    async def check_interactions(self, drugs: List[DrugInfo], allergies: List[str]) -> List[Interaction]:
        """Check for drug interactions using enhanced database"""
        interactions = []
        
        if not drugs or len(drugs) < 2:
            return interactions
            
        try:
            # Extract drug names for the enhanced database
            drug_names = [drug.name for drug in drugs]
            
            # Use enhanced drug database for comprehensive interaction checking
            db_interactions = self.drug_db.find_drug_interactions(drug_names)
            
            # Convert to Interaction objects
            for db_interaction in db_interactions:
                interaction = Interaction(
                    drug1=db_interaction['drug1'],
                    drug2=db_interaction['drug2'],
                    severity=db_interaction['severity'].lower(),
                    description=db_interaction['description'],
                    recommendation=db_interaction.get('recommendation', self._get_recommendation(db_interaction['severity']))
                )
                interactions.append(interaction)
            
            # Check allergy interactions
            allergy_interactions = await self._check_allergy_interactions(drugs, allergies)
            interactions.extend(allergy_interactions)
            
            # If no interactions found in enhanced database, try RxNav API as fallback
            if not interactions and len(drugs) > 1:
                print("No interactions found in enhanced database, trying RxNav API...")
                api_interactions = await self._check_rxnav_interactions(drugs)
                interactions.extend(api_interactions)
                
        except Exception as e:
            print(f"Error checking interactions: {e}")
            
        return interactions
        
    def _get_recommendation(self, severity: str) -> str:
        """Get recommendation based on severity"""
        recommendations = {
            'high': 'Avoid this combination. Consult your healthcare provider immediately.',
            'moderate': 'Monitor closely for adverse effects. Consult your healthcare provider.',
            'low': 'Be aware of potential interaction. Inform your healthcare provider.'
        }
        return recommendations.get(severity, 'Consult your healthcare provider.')
        
    async def _check_rxnav_interactions(self, drugs: List[DrugInfo]) -> List[Interaction]:
        """Fallback method using RxNav API"""
        interactions = []
        
        try:
            drug_codes = await self._get_drug_codes(drugs)
            
            for i, drug1 in enumerate(drug_codes):
                for j, drug2 in enumerate(drug_codes[i+1:], i+1):
                    interaction = await self._check_drug_pair_interaction(
                        drugs[i], drugs[j], drug1.get('rxcui'), drug2.get('rxcui')
                    )
                    if interaction:
                        interactions.append(interaction)
                        
        except Exception as e:
            print(f"RxNav API error: {e}")
            
        return interactions
    
    async def get_dosage_recommendations(self, drugs: List[DrugInfo], age: int, weight: float = None) -> List[DosageRecommendation]:
        """Get age-appropriate dosage recommendations"""
        recommendations = []
        
        for drug in drugs:
            try:
                recommendation = await self._get_age_appropriate_dosage(drug, age, weight)
                recommendations.append(recommendation)
            except Exception as e:
                print(f"Error getting dosage for {drug.name}: {e}")
                # Provide basic recommendation
                recommendations.append(DosageRecommendation(
                    drug_name=drug.name,
                    current_dosage=drug.dosage,
                    recommended_dosage="Consult healthcare provider",
                    age_appropriate=False,
                    notes=f"Unable to verify age-appropriate dosage for {age} years old"
                ))
        
        return recommendations
    
    async def get_alternatives(self, drugs: List[DrugInfo], allergies: List[str]) -> List[Alternative]:
        """Get alternative medications using enhanced database"""
        alternatives = []
        
        for drug in drugs:
            try:
                # Search for drug variations and alternatives using enhanced database
                drug_variations = self.drug_db.search_drug(drug.name)
                
                # Get basic alternative suggestions
                alt = await self._find_alternatives(drug, allergies)
                if alt:
                    alternatives.extend(alt)
                    
                # Add information about drug variations found in database
                if len(drug_variations) > 1:
                    for variation in drug_variations[:3]:  # Limit to 3 variations
                        if variation.lower() != drug.name.lower():
                            alternatives.append(Alternative(
                                original_drug=drug.name,
                                alternative_drug=variation,
                                reason=f"Alternative formulation/brand of {drug.name}",
                                dosage="Same therapeutic class - consult healthcare provider for dosing"
                            ))
                            
            except Exception as e:
                print(f"Error finding alternatives for {drug.name}: {e}")
        
        return alternatives
    
    async def _get_drug_codes(self, drugs: List[DrugInfo]) -> List[Dict]:
        """Get RxCUI codes for drugs from RxNav"""
        drug_codes = []
        
        for drug in drugs:
            try:
                url = f"{self.rxnav_base_url}/rxcui.json"
                params = {"name": drug.name, "search": "2"}
                
                response = requests.get(url, params=params, timeout=10)
                if response.status_code == 200:
                    data = response.json()
                    rxcui_list = data.get("idGroup", {}).get("rxnormId", [])
                    
                    if rxcui_list:
                        drug_codes.append({
                            "drug": drug,
                            "rxcui": rxcui_list[0]
                        })
                    else:
                        drug_codes.append({
                            "drug": drug,
                            "rxcui": None
                        })
                        
            except Exception as e:
                print(f"Error getting RxCUI for {drug.name}: {e}")
                drug_codes.append({
                    "drug": drug,
                    "rxcui": None
                })
        
        return drug_codes
    
    async def _check_drug_pair_interaction(self, drug1: DrugInfo, drug2: DrugInfo, rxcui1: str, rxcui2: str) -> Interaction:
        """Check interaction between two specific drugs"""
        if not rxcui1 or not rxcui2:
            return None
        
        try:
            url = f"{self.rxnav_base_url}/interaction/interaction.json"
            params = {"rxcui": rxcui1}
            
            response = requests.get(url, params=params, timeout=10)
            if response.status_code == 200:
                data = response.json()
                interactions = data.get("interactionTypeGroup", [])
                
                for group in interactions:
                    for interaction_type in group.get("interactionType", []):
                        for interaction_pair in interaction_type.get("interactionPair", []):
                            interaction_concept = interaction_pair.get("interactionConcept", [])
                            
                            # Check if the second drug is involved
                            for concept in interaction_concept:
                                if concept.get("minConceptItem", {}).get("rxcui") == rxcui2:
                                    return Interaction(
                                        drug1=drug1.name,
                                        drug2=drug2.name,
                                        severity=interaction_pair.get("severity", "unknown"),
                                        description=interaction_pair.get("description", "Drug interaction detected"),
                                        recommendation="Consult healthcare provider before combining these medications"
                                    )
        
        except Exception as e:
            print(f"Error checking interaction between {drug1.name} and {drug2.name}: {e}")
        
        return None
    
    async def _check_allergy_interactions(self, drugs: List[DrugInfo], allergies: List[str]) -> List[Interaction]:
        """Check for allergy-related contraindications"""
        allergy_interactions = []
        
        for drug in drugs:
            for allergy in allergies:
                if allergy.strip().lower() in drug.name.lower():
                    allergy_interactions.append(Interaction(
                        drug1=drug.name,
                        drug2=f"Allergy: {allergy}",
                        severity="severe",
                        description=f"Patient has reported allergy to {allergy}",
                        recommendation="Do not administer - find alternative medication"
                    ))
        
        return allergy_interactions
    
    async def _get_age_appropriate_dosage(self, drug: DrugInfo, age: int, weight: float = None) -> DosageRecommendation:
        """Get age-appropriate dosage recommendation"""
        
        # Basic age-based dosage guidelines (simplified)
        age_categories = {
            "pediatric": (0, 12),
            "adolescent": (13, 17),
            "adult": (18, 64),
            "elderly": (65, 120)
        }
        
        category = "adult"
        for cat, (min_age, max_age) in age_categories.items():
            if min_age <= age <= max_age:
                category = cat
                break
        
        # Basic recommendations based on age category
        notes = []
        age_appropriate = True
        
        if category == "pediatric":
            notes.append("Pediatric dosing may require weight-based calculation")
            if not weight:
                notes.append("Weight information needed for accurate pediatric dosing")
                age_appropriate = False
        elif category == "elderly":
            notes.append("Consider reduced dosing for elderly patients")
            notes.append("Monitor for increased sensitivity to medication")
        
        return DosageRecommendation(
            drug_name=drug.name,
            current_dosage=drug.dosage or "Not specified",
            recommended_dosage=drug.dosage or "Consult healthcare provider",
            age_appropriate=age_appropriate,
            notes="; ".join(notes) if notes else f"Standard adult dosing appropriate for {category} patient"
        )
    
    async def _find_alternatives(self, drug: DrugInfo, allergies: List[str]) -> List[Alternative]:
        """Find alternative medications"""
        alternatives = []
        
        # Basic alternative suggestions (in practice, this would use a comprehensive drug database)
        common_alternatives = {
            "amoxicillin": ["azithromycin", "cephalexin"],
            "ibuprofen": ["acetaminophen", "naproxen"],
            "aspirin": ["acetaminophen", "ibuprofen"],
            "penicillin": ["azithromycin", "cephalexin"],
        }
        
        drug_lower = drug.name.lower()
        for base_drug, alts in common_alternatives.items():
            if base_drug in drug_lower:
                for alt in alts:
                    # Check if alternative conflicts with allergies
                    conflicts_with_allergy = any(allergy.lower() in alt.lower() for allergy in allergies)
                    
                    if not conflicts_with_allergy:
                        alternatives.append(Alternative(
                            original_drug=drug.name,
                            alternative_drug=alt.title(),
                            reason=f"Alternative to {drug.name} - similar therapeutic effect",
                            dosage="Consult healthcare provider for appropriate dosing"
                        ))
        
        return alternatives
