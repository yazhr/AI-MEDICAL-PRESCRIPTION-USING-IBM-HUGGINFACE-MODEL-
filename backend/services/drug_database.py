import pandas as pd
import os
import json
import asyncio
from typing import List, Dict, Any, Optional
import re
from collections import defaultdict
import pickle
from pathlib import Path

class DrugDatabase:
    def __init__(self):
        self.data_dir = "data"
        self.interactions_file = os.path.join(self.data_dir, "db_drug_interactions.csv")
        self.rxnorm_dir = os.path.join(self.data_dir, "rxnorm")
        self.cache_file = os.path.join(self.data_dir, "drug_cache.pkl")
        
        # Drug name mappings and interactions
        self.drug_interactions = {}
        self.drug_name_mappings = {}
        self.rxnorm_concepts = {}
        
        # Load and process datasets
        self._load_datasets()
    
    def _load_datasets(self):
        """Load and process both datasets"""
        try:
            # Load cached data if available
            if os.path.exists(self.cache_file):
                print("Loading cached drug data...")
                with open(self.cache_file, 'rb') as f:
                    cache_data = pickle.load(f)
                    self.drug_interactions = cache_data.get('interactions', {})
                    self.drug_name_mappings = cache_data.get('mappings', {})
                    self.rxnorm_concepts = cache_data.get('concepts', {})
                print(f"Loaded {len(self.drug_interactions)} drug interactions from cache")
                return
            
            print("Processing drug datasets...")
            self._process_drug_interactions()
            self._process_rxnorm_data()
            self._create_drug_mappings()
            self._save_cache()
            
        except Exception as e:
            print(f"Error loading datasets: {e}")
            # Create minimal fallback data
            self._create_fallback_data()
    
    def _process_drug_interactions(self):
        """Process the drug interactions CSV file"""
        try:
            if not os.path.exists(self.interactions_file):
                print("Drug interactions file not found, using fallback data")
                return
                
            print("Processing drug interactions...")
            df = pd.read_csv(self.interactions_file)
            
            for _, row in df.iterrows():
                drug1 = self._normalize_drug_name(row['Drug 1'])
                drug2 = self._normalize_drug_name(row['Drug 2'])
                description = row['Interaction Description']
                
                # Create bidirectional interactions
                if drug1 not in self.drug_interactions:
                    self.drug_interactions[drug1] = []
                if drug2 not in self.drug_interactions:
                    self.drug_interactions[drug2] = []
                
                interaction_data = {
                    'drug1': row['Drug 1'],
                    'drug2': row['Drug 2'],
                    'description': description,
                    'severity': self._determine_severity(description)
                }
                
                self.drug_interactions[drug1].append({
                    'interacting_drug': drug2,
                    'original_name': row['Drug 2'],
                    'description': description,
                    'severity': interaction_data['severity']
                })
                
                self.drug_interactions[drug2].append({
                    'interacting_drug': drug1,
                    'original_name': row['Drug 1'],
                    'description': description,
                    'severity': interaction_data['severity']
                })
            
            print(f"Processed {len(df)} drug interactions")
            
        except Exception as e:
            print(f"Error processing drug interactions: {e}")
    
    def _process_rxnorm_data(self):
        """Process RxNorm concept data"""
        try:
            rxnorm_file = os.path.join(self.rxnorm_dir, "RXNCONSO.RRF")
            if not os.path.exists(rxnorm_file):
                print("RxNorm file not found, skipping RxNorm processing")
                return
            
            print("Processing RxNorm concepts...")
            
            # Process RxNorm concepts (limit to first 10000 for performance)
            with open(rxnorm_file, 'r', encoding='utf-8', errors='ignore') as f:
                for i, line in enumerate(f):
                    if i > 10000:  # Limit for performance
                        break
                        
                    parts = line.strip().split('|')
                    if len(parts) >= 15:
                        rxcui = parts[0]
                        term_type = parts[12]
                        drug_name = parts[14]
                        
                        # Focus on ingredient names (IN) and brand names (BN)
                        if term_type in ['IN', 'BN'] and drug_name:
                            normalized_name = self._normalize_drug_name(drug_name)
                            
                            if normalized_name not in self.rxnorm_concepts:
                                self.rxnorm_concepts[normalized_name] = []
                            
                            self.rxnorm_concepts[normalized_name].append({
                                'rxcui': rxcui,
                                'original_name': drug_name,
                                'term_type': term_type
                            })
            
            print(f"Processed {len(self.rxnorm_concepts)} RxNorm concepts")
            
        except Exception as e:
            print(f"Error processing RxNorm data: {e}")
    
    def _create_drug_mappings(self):
        """Create comprehensive drug name mappings"""
        print("Creating drug name mappings...")
        
        # Combine all drug names from both datasets
        all_drugs = set()
        
        # Add drugs from interactions
        for drug_list in self.drug_interactions.values():
            for interaction in drug_list:
                all_drugs.add(interaction['original_name'])
                all_drugs.add(interaction['interacting_drug'])
        
        # Add drugs from RxNorm
        for concepts in self.rxnorm_concepts.values():
            for concept in concepts:
                all_drugs.add(concept['original_name'])
        
        # Create mappings with common variations
        for drug in all_drugs:
            normalized = self._normalize_drug_name(drug)
            
            if normalized not in self.drug_name_mappings:
                self.drug_name_mappings[normalized] = []
            
            self.drug_name_mappings[normalized].append(drug)
            
            # Add common variations
            variations = self._generate_drug_variations(drug)
            for variation in variations:
                var_normalized = self._normalize_drug_name(variation)
                if var_normalized not in self.drug_name_mappings:
                    self.drug_name_mappings[var_normalized] = []
                if variation not in self.drug_name_mappings[var_normalized]:
                    self.drug_name_mappings[var_normalized].append(variation)
        
        print(f"Created mappings for {len(self.drug_name_mappings)} drug variations")
    
    def _normalize_drug_name(self, name: str) -> str:
        """Normalize drug name for consistent matching"""
        if not name:
            return ""
        
        # Convert to lowercase and remove special characters
        normalized = re.sub(r'[^\w\s]', '', name.lower())
        # Remove common suffixes and dosage information
        normalized = re.sub(r'\s+(tablet|capsule|mg|mcg|g|ml|injection|oral|solution|suspension).*$', '', normalized)
        # Remove extra spaces
        normalized = ' '.join(normalized.split())
        
        return normalized
    
    def _generate_drug_variations(self, drug_name: str) -> List[str]:
        """Generate common variations of drug names"""
        variations = [drug_name]
        
        # Remove brand name suffixes
        base_name = re.sub(r'\s+(XR|ER|CR|SR|LA|XL|CD|24|12)$', '', drug_name, flags=re.IGNORECASE)
        if base_name != drug_name:
            variations.append(base_name)
        
        # Remove dosage information
        no_dosage = re.sub(r'\s+\d+\.?\d*\s*(mg|mcg|g|ml|units?)\b.*$', '', drug_name, flags=re.IGNORECASE)
        if no_dosage != drug_name:
            variations.append(no_dosage.strip())
        
        return list(set(variations))
    
    def _determine_severity(self, description: str) -> str:
        """Determine interaction severity based on description"""
        description_lower = description.lower()
        
        # High severity keywords
        high_severity_words = [
            'contraindicated', 'avoid', 'serious', 'severe', 'dangerous', 'fatal',
            'life-threatening', 'toxic', 'overdose', 'respiratory depression'
        ]
        
        # Medium severity keywords
        medium_severity_words = [
            'caution', 'monitor', 'adjust', 'reduce', 'increase', 'may enhance',
            'may decrease', 'may increase', 'potential'
        ]
        
        for word in high_severity_words:
            if word in description_lower:
                return 'High'
        
        for word in medium_severity_words:
            if word in description_lower:
                return 'Moderate'
        
        return 'Low'
    
    def _create_fallback_data(self):
        """Create fallback interaction data for common drugs"""
        print("Creating fallback drug interaction data...")
        
        # Common drug interactions
        fallback_interactions = {
            'warfarin': [
                {'interacting_drug': 'aspirin', 'original_name': 'Aspirin', 
                 'description': 'Increased risk of bleeding', 'severity': 'High'},
                {'interacting_drug': 'ibuprofen', 'original_name': 'Ibuprofen',
                 'description': 'Increased risk of bleeding', 'severity': 'Moderate'}
            ],
            'aspirin': [
                {'interacting_drug': 'warfarin', 'original_name': 'Warfarin',
                 'description': 'Increased risk of bleeding', 'severity': 'High'},
                {'interacting_drug': 'metformin', 'original_name': 'Metformin',
                 'description': 'Monitor blood sugar levels', 'severity': 'Low'}
            ],
            'metformin': [
                {'interacting_drug': 'contrast dye', 'original_name': 'Contrast Dye',
                 'description': 'Risk of lactic acidosis', 'severity': 'High'}
            ],
            'lisinopril': [
                {'interacting_drug': 'potassium', 'original_name': 'Potassium',
                 'description': 'Risk of hyperkalemia', 'severity': 'Moderate'}
            ]
        }
        
        self.drug_interactions = fallback_interactions
    
    def _save_cache(self):
        """Save processed data to cache"""
        try:
            cache_data = {
                'interactions': self.drug_interactions,
                'mappings': self.drug_name_mappings,
                'concepts': self.rxnorm_concepts
            }
            
            os.makedirs(os.path.dirname(self.cache_file), exist_ok=True)
            with open(self.cache_file, 'wb') as f:
                pickle.dump(cache_data, f)
            
            print("Drug data cached successfully")
            
        except Exception as e:
            print(f"Error saving cache: {e}")
    
    def find_drug_interactions(self, drug_names: List[str]) -> List[Dict]:
        """Find interactions between given drugs"""
        interactions = []
        
        # Normalize input drug names
        normalized_drugs = [self._normalize_drug_name(drug) for drug in drug_names]
        
        # Check each pair of drugs
        for i, drug1_norm in enumerate(normalized_drugs):
            for j, drug2_norm in enumerate(normalized_drugs):
                if i >= j:  # Avoid duplicate checks
                    continue
                
                # Find interactions for drug1
                if drug1_norm in self.drug_interactions:
                    for interaction in self.drug_interactions[drug1_norm]:
                        if interaction['interacting_drug'] == drug2_norm:
                            interactions.append({
                                'drug1': drug_names[i],
                                'drug2': drug_names[j],
                                'description': interaction['description'],
                                'severity': interaction['severity'],
                                'recommendation': self._get_recommendation(interaction['severity'])
                            })
        
        return interactions
    
    def _get_recommendation(self, severity: str) -> str:
        """Get recommendation based on severity"""
        recommendations = {
            'High': 'Avoid this combination. Consult healthcare provider immediately.',
            'Moderate': 'Use with caution. Monitor patient closely and consider dose adjustments.',
            'Low': 'Monitor patient. This interaction is generally manageable with proper monitoring.'
        }
        return recommendations.get(severity, 'Consult healthcare provider for guidance.')
    
    def search_drug(self, drug_name: str) -> List[str]:
        """Search for drug name variations"""
        normalized = self._normalize_drug_name(drug_name)
        
        # Exact match
        if normalized in self.drug_name_mappings:
            return self.drug_name_mappings[normalized]
        
        # Partial match
        matches = []
        for mapped_name, variations in self.drug_name_mappings.items():
            if normalized in mapped_name or mapped_name in normalized:
                matches.extend(variations)
        
        return list(set(matches)) if matches else [drug_name]

# Create global instance
drug_database = DrugDatabase()
