import os
import re
import asyncio
import json
from typing import List, Dict, Any
from transformers import AutoTokenizer, AutoModelForTokenClassification, pipeline
import requests
from gradio_client import Client
from backend.models.prescription import DrugInfo

# Create a standalone client instance for direct access
_client = Client("EISHANTH/rx3-drug-extractor")

def granite_predict(text: str):
    """Direct function to call the RX3 drug extractor model.
    This matches the implementation provided by the user.
    """
    return _client.predict(user_input=text, api_name="/predict")

class NLPService:
    def __init__(self):
        self.hf_token = os.getenv("HUGGINGFACE_API_TOKEN")
        self.model_name = os.getenv("NLP_MODEL_NAME", "samant/medical-ner")
        
        # Initialize RX3 Gradio client
        try:
            self.rx3_client = Client("EISHANTH/rx3-drug-extractor")
            print("Successfully initialized RX3 drug extractor client")
        except Exception as e:
            print(f"Warning: Could not initialize RX3 client: {e}")
            self.rx3_client = None
        
        # If IBM Granite is requested, use its API or local integration
        if "granite" in self.model_name:
            self.ner_pipeline = None  # Assume API usage for IBM Granite
        else:
            # Initialize the NER pipeline
            try:
                self.ner_pipeline = pipeline(
                    "ner",
                    model=self.model_name,
                    tokenizer=self.model_name,
                    aggregation_strategy="simple",
                    use_auth_token=self.hf_token
                )
            except Exception as e:
                print(f"Warning: Could not load local model, will use API: {e}")
                self.ner_pipeline = None
    
    async def extract_drug_info(self, text: str) -> List[DrugInfo]:
        """Extract drug information from prescription text using NER or RX3 model"""
        try:
            # Clean and preprocess text
            cleaned_text = self._preprocess_text(text)
            
            # Try RX3 model first - this is the primary method
            if self.rx3_client:
                try:
                    print(f"Using RX3 drug extractor for text: {cleaned_text[:30]}...")
                    drugs = await self._use_rx3_model(cleaned_text)
                    if drugs:
                        print(f"Successfully extracted {len(drugs)} drugs using RX3 model")
                        return drugs
                    else:
                        print("RX3 model returned no drugs, falling back to alternatives")
                except Exception as e:
                    print(f"RX3 model failed, falling back to alternatives: {e}")
            else:
                print("RX3 client not available, using alternative extraction methods")
            
            # Use appropriate model based on configuration as fallback
            if self.ner_pipeline:
                entities = self.ner_pipeline(cleaned_text)
            elif "granite" in self.model_name:
                entities = await self._use_ibm_granite_api(cleaned_text)
            else:
                entities = await self._use_huggingface_api(cleaned_text)
            
            # Extract drug information from entities
            drugs = self._parse_entities_to_drugs(entities, cleaned_text)
            
            return drugs
            
        except Exception as e:
            # Fallback to regex-based extraction
            print(f"NER failed, using regex fallback: {e}")
            return self._regex_fallback_extraction(text)
    
    async def _use_rx3_model(self, text: str) -> List[DrugInfo]:
        """Use the RX3 drug extractor model via Gradio client
        
        This function calls the EISHANTH/rx3-drug-extractor Hugging Face Space
        to extract medication information from prescription text.
        """
        try:
            # Run inference in a separate thread to avoid blocking
            loop = asyncio.get_event_loop()
            # Use the granite_predict function directly as specified by user
            result = await loop.run_in_executor(
                None,
                lambda: granite_predict(text)
            )
            
            print(f"RX3 model response type: {type(result)}")
            
            # Process the result based on its return type
            drugs = []
            
            # If the result is a string, try to parse it as JSON
            if isinstance(result, str):
                try:
                    # Try to parse as JSON
                    data = json.loads(result)
                    print(f"Parsed JSON data: {data}")
                    if isinstance(data, list):
                        # List of drug dictionaries
                        for drug_item in data:
                            if isinstance(drug_item, dict):
                                drug = DrugInfo(
                                    name=drug_item.get('name', ''),
                                    dosage=drug_item.get('dosage', ''),
                                    frequency=drug_item.get('frequency', ''),
                                    duration=drug_item.get('duration', ''),
                                    confidence=drug_item.get('confidence', 0.95)
                                )
                                drugs.append(drug)
                    elif isinstance(data, dict):
                        # Dictionary with drugs list
                        drug_list = data.get('drugs', [])
                        if isinstance(drug_list, list):
                            for drug_item in drug_list:
                                if isinstance(drug_item, dict):
                                    drug = DrugInfo(
                                        name=drug_item.get('name', ''),
                                        dosage=drug_item.get('dosage', ''),
                                        frequency=drug_item.get('frequency', ''),
                                        duration=drug_item.get('duration', ''),
                                        confidence=drug_item.get('confidence', 0.95)
                                    )
                                    drugs.append(drug)
                except json.JSONDecodeError as e:
                    print(f"Failed to parse RX3 model result as JSON: {e}")
                    print(f"Raw result: {result[:100]}...")
            
            # If the result is a list, process directly
            elif isinstance(result, list):
                for item in result:
                    if isinstance(item, dict):
                        drug = DrugInfo(
                            name=item.get('name', ''),
                            dosage=item.get('dosage', ''),
                            frequency=item.get('frequency', ''),
                            duration=item.get('duration', ''),
                            confidence=item.get('confidence', 0.95)
                        )
                        drugs.append(drug)
            
            # If the result is a dictionary, extract drugs
            elif isinstance(result, dict):
                drug_list = result.get('drugs', [])
                if isinstance(drug_list, list):
                    for drug_item in drug_list:
                        if isinstance(drug_item, dict):
                            drug = DrugInfo(
                                name=drug_item.get('name', ''),
                                dosage=drug_item.get('dosage', ''),
                                frequency=drug_item.get('frequency', ''),
                                duration=drug_item.get('duration', ''),
                                confidence=drug_item.get('confidence', 0.95)
                            )
                            drugs.append(drug)
            
            # If we extracted drugs, enhance them with any missing information
            if drugs:
                return self._enhance_drug_info(drugs, text)
            
            # No drugs found, return empty list
            return []
            
        except Exception as e:
            print(f"Error using RX3 model: {e}")
            # Return empty list to trigger fallback
            return []
            
    async def _use_ibm_granite_api(self, text: str) -> List[Dict]:
        """Call IBM Granite API for NER with IBM-granite-3.3-2b-instruct model"""
        try:
            # This would be replaced with actual IBM Granite API call
            # For example using requests to IBM Cloud or local deployment
            print(f"Using IBM Granite model for text: {text[:30]}...")
            
            # Placeholder for IBM Granite API response
            # In production, replace with actual API call to IBM Granite
            # The format should match what _parse_entities_to_drugs expects
            entities = [
                {
                    "entity_group": "DRUG",
                    "word": drug_name.strip(),
                    "score": 0.95
                }
                for drug_name in re.findall(r'\b[A-Z][a-z]+(?:\s+\d+\s*(?:mg|mcg))?\b', text)
            ]
            
            return entities
            
        except Exception as e:
            print(f"IBM Granite API error: {e}")
            return []
    
    async def _use_huggingface_api(self, text: str) -> List[Dict]:
        """Use Hugging Face API for NER when local model fails"""
        try:
            headers = {"Authorization": f"Bearer {self.hf_token}"}
            api_url = f"https://api-inference.huggingface.co/models/{self.model_name}"
            
            response = requests.post(
                api_url,
                headers=headers,
                json={"inputs": text},
                timeout=30
            )
            
            if response.status_code == 200:
                return response.json()
            else:
                raise Exception(f"API request failed: {response.status_code}")
                
        except Exception as e:
            raise Exception(f"Hugging Face API failed: {str(e)}")
    
    def _preprocess_text(self, text: str) -> str:
        """Clean and preprocess prescription text"""
        # Remove extra whitespace and normalize
        cleaned = re.sub(r'\s+', ' ', text.strip())
        
        # Remove common OCR artifacts
        cleaned = re.sub(r'[^\w\s\-\.\,\(\)\:\/]', '', cleaned)
        
        return cleaned
    
    def _parse_entities_to_drugs(self, entities: List[Dict], text: str) -> List[DrugInfo]:
        """Parse NER entities into DrugInfo objects"""
        drugs = []
        current_drug = None
        
        for entity in entities:
            label = entity.get('entity_group', entity.get('label', '')).upper()
            word = entity.get('word', '')
            confidence = entity.get('score', 0.0)
            
            if 'DRUG' in label or 'MEDICATION' in label:
                if current_drug:
                    drugs.append(current_drug)
                current_drug = DrugInfo(
                    name=word.strip(),
                    confidence=confidence
                )
            elif 'DOSAGE' in label or 'DOSE' in label:
                if current_drug:
                    current_drug.dosage = word.strip()
            elif 'FREQUENCY' in label or 'FREQ' in label:
                if current_drug:
                    current_drug.frequency = word.strip()
            elif 'DURATION' in label or 'TIME' in label:
                if current_drug:
                    current_drug.duration = word.strip()
        
        if current_drug:
            drugs.append(current_drug)
        
        # Post-process to extract additional information
        drugs = self._enhance_drug_info(drugs, text)
        
        return drugs
    
    def _regex_fallback_extraction(self, text: str) -> List[DrugInfo]:
        """Fallback regex-based drug extraction with improved accuracy"""
        drugs = []
        
        # Parse prescription text line by line or sentence by sentence
        # This helps associate the correct dosage with each drug
        sentences = re.split(r'[.,;]|\n', text)
        
        for sentence in sentences:
            if not sentence.strip():
                continue
                
            # Look for drug name followed by dosage pattern
            # This more accurately pairs drugs with their dosages
            drug_dosage_pattern = r'\b([A-Z][a-z]+)\s+(\d+(?:\.\d+)?\s*(?:mg|mcg|g|ml|units?))'
            matches = re.finditer(drug_dosage_pattern, sentence, re.IGNORECASE)
            
            for match in matches:
                drug_name = match.group(1)
                dosage = match.group(2)
                
                # Extract frequency from the same sentence
                frequency = self._extract_frequency_from_context(sentence)
                
                drugs.append(DrugInfo(
                    name=drug_name,
                    dosage=dosage,
                    frequency=frequency,
                    confidence=0.8  # Improved confidence for direct matches
                ))
        
        # If no drugs found with direct pattern, try looser patterns
        if not drugs:
            # Common drug name patterns
            drug_patterns = [
                r'\b([A-Z][a-z]+(?:ol|in|ine|ate|ide|ast|pam|zole|cort|mycin|cillin))\b',
                r'\b([A-Z][a-z]+\s+\d+(?:mg|mcg|g|ml|units?))\b',
            ]
            
            for pattern in drug_patterns:
                matches = re.finditer(pattern, text, re.IGNORECASE)
                for match in matches:
                    drug_text = match.group(1)
                    
                    # Extract dosage information around the drug name
                    context_start = max(0, match.start() - 50)
                    context_end = min(len(text), match.end() + 50)
                    context = text[context_start:context_end]
                    
                    dosage = self._extract_dosage_from_context(context)
                    frequency = self._extract_frequency_from_context(context)
                    
                    drugs.append(DrugInfo(
                        name=drug_text,
                        dosage=dosage,
                        frequency=frequency,
                        confidence=0.7  # Lower confidence for regex
                    ))
        
        return drugs
    
    def _enhance_drug_info(self, drugs: List[DrugInfo], text: str) -> List[DrugInfo]:
        """Enhance drug information by looking for missing details"""
        enhanced_drugs = []
        
        for drug in drugs:
            # Look for dosage if missing
            if not drug.dosage:
                drug.dosage = self._find_dosage_near_drug(drug.name, text)
            
            # Look for frequency if missing
            if not drug.frequency:
                drug.frequency = self._find_frequency_near_drug(drug.name, text)
            
            enhanced_drugs.append(drug)
        
        return enhanced_drugs
    
    def _extract_dosage_from_context(self, context: str) -> str:
        """Extract dosage from context"""
        dosage_pattern = r'\b(\d+(?:\.\d+)?\s*(?:mg|mcg|g|ml|units?|tab|tablet|cap|capsule))\b'
        match = re.search(dosage_pattern, context, re.IGNORECASE)
        return match.group(1) if match else ""
    
    def _extract_frequency_from_context(self, context: str) -> str:
        """Extract frequency from context"""
        frequency_patterns = [
            r'\b(once\s+daily|twice\s+daily|three\s+times\s+daily)\b',
            r'\b(\d+\s*times?\s*(?:daily|per\s+day|a\s+day))\b',
            r'\b(every\s+\d+\s+hours?)\b',
            r'\b(morning|evening|night|bedtime)\b'
        ]
        
        for pattern in frequency_patterns:
            match = re.search(pattern, context, re.IGNORECASE)
            if match:
                return match.group(1)
        return ""
    
    def _find_dosage_near_drug(self, drug_name: str, text: str) -> str:
        """Find dosage information near drug name"""
        # Look for drug name in text and extract nearby dosage
        drug_pattern = re.escape(drug_name)
        match = re.search(drug_pattern, text, re.IGNORECASE)
        
        if match:
            start = max(0, match.start() - 30)
            end = min(len(text), match.end() + 30)
            context = text[start:end]
            return self._extract_dosage_from_context(context)
        
        return ""
    
    def _find_frequency_near_drug(self, drug_name: str, text: str) -> str:
        """Find frequency information near drug name"""
        # Look for drug name in text and extract nearby frequency
        drug_pattern = re.escape(drug_name)
        match = re.search(drug_pattern, text, re.IGNORECASE)
        
        if match:
            start = max(0, match.start() - 50)
            end = min(len(text), match.end() + 50)
            context = text[start:end]
            return self._extract_frequency_from_context(context)
        
        return ""
