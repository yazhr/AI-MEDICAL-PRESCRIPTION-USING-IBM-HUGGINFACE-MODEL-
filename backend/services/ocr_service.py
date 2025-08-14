import os
import cv2
import numpy as np
from PIL import Image
import pytesseract
import easyocr
from typing import Optional

class OCRService:
    def __init__(self):
        self.easyocr_reader = easyocr.Reader(['en'])
        
    async def extract_text(self, file_path: str) -> str:
        """Extract text from image or PDF file"""
        try:
            # Get file extension
            file_ext = os.path.splitext(file_path)[1].lower()
            
            if file_ext in ['.jpg', '.jpeg', '.png', '.bmp', '.tiff']:
                return await self._extract_from_image(file_path)
            elif file_ext == '.pdf':
                return await self._extract_from_pdf(file_path)
            else:
                raise ValueError(f"Unsupported file type: {file_ext}")
                
        except Exception as e:
            raise Exception(f"OCR extraction failed: {str(e)}")
    
    async def _extract_from_image(self, image_path: str) -> str:
        """Extract text from image using both Tesseract and EasyOCR"""
        try:
            # Load and preprocess image
            image = cv2.imread(image_path)
            if image is None:
                raise ValueError("Could not load image")
            
            # Preprocess image for better OCR
            processed_image = self._preprocess_image(image)
            
            # Try EasyOCR first (generally better for medical prescriptions)
            try:
                easyocr_results = self.easyocr_reader.readtext(processed_image)
                easyocr_text = ' '.join([result[1] for result in easyocr_results])
                
                if len(easyocr_text.strip()) > 10:  # If we get reasonable text
                    return easyocr_text
            except Exception:
                pass
            
            # Fallback to Tesseract
            pil_image = Image.fromarray(cv2.cvtColor(processed_image, cv2.COLOR_BGR2RGB))
            tesseract_text = pytesseract.image_to_string(pil_image, config='--psm 6')
            
            return tesseract_text.strip()
            
        except Exception as e:
            raise Exception(f"Image OCR failed: {str(e)}")
    
    async def _extract_from_pdf(self, pdf_path: str) -> str:
        """Extract text from PDF (simplified - would need PDF library like PyPDF2)"""
        # For now, return instruction to convert PDF to image
        # In production, you'd use PyPDF2 or similar
        raise NotImplementedError("PDF extraction not implemented. Please convert PDF to image format.")
    
    def _preprocess_image(self, image: np.ndarray) -> np.ndarray:
        """Preprocess image for better OCR results"""
        # Convert to grayscale
        gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
        
        # Noise removal
        denoised = cv2.medianBlur(gray, 5)
        
        # Threshold to get binary image
        _, binary = cv2.threshold(denoised, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
        
        # Morphological operations to clean up
        kernel = cv2.getStructuringElement(cv2.MORPH_RECT, (2, 2))
        cleaned = cv2.morphologyEx(binary, cv2.MORPH_CLOSE, kernel)
        
        return cleaned
