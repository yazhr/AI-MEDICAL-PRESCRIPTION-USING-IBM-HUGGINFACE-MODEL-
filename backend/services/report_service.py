import os
import json
import uuid
from datetime import datetime
from typing import Dict, Any
from reportlab.lib.pagesizes import letter
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import inch
from reportlab.lib import colors
from backend.models.prescription import PrescriptionData

class ReportService:
    def __init__(self):
        self.reports_dir = "reports"
        os.makedirs(self.reports_dir, exist_ok=True)
        self.stored_data = {}  # In production, use a database
    
    async def store_prescription_data(self, prescription_data: PrescriptionData) -> str:
        """Store prescription data and return report ID"""
        report_id = str(uuid.uuid4())
        prescription_data.report_id = report_id
        
        # Store in memory (in production, use database)
        self.stored_data[report_id] = prescription_data
        
        # Also save to file as backup
        file_path = os.path.join(self.reports_dir, f"{report_id}.json")
        with open(file_path, 'w') as f:
            json.dump(prescription_data.dict(), f, default=str, indent=2)
        
        return report_id
    
    async def generate_pdf_report(self, report_id: str) -> str:
        """Generate PDF report and return file path"""
        # Get prescription data
        prescription_data = self.stored_data.get(report_id)
        if not prescription_data:
            # Try loading from file
            file_path = os.path.join(self.reports_dir, f"{report_id}.json")
            if os.path.exists(file_path):
                with open(file_path, 'r') as f:
                    data = json.load(f)
                    prescription_data = PrescriptionData(**data)
            else:
                raise ValueError(f"Report {report_id} not found")
        
        # Generate PDF
        pdf_path = os.path.join(self.reports_dir, f"report_{report_id}.pdf")
        doc = SimpleDocTemplate(pdf_path, pagesize=letter)
        
        # Build PDF content
        story = []
        styles = getSampleStyleSheet()
        
        # Title
        title_style = ParagraphStyle(
            'CustomTitle',
            parent=styles['Heading1'],
            fontSize=18,
            textColor=colors.darkblue,
            spaceAfter=30
        )
        story.append(Paragraph("Drug Safety & Interaction Analysis Report", title_style))
        story.append(Spacer(1, 12))
        
        # Patient Information
        story.append(Paragraph("Patient Information", styles['Heading2']))
        patient_data = [
            ['Age:', f"{prescription_data.patient_age} years"],
            ['Weight:', f"{prescription_data.patient_weight} kg" if prescription_data.patient_weight else "Not provided"],
            ['Allergies:', ", ".join(prescription_data.allergies) if prescription_data.allergies else "None reported"],
            ['Medical Conditions:', ", ".join(prescription_data.medical_conditions) if prescription_data.medical_conditions else "None reported"],
            ['Report Date:', prescription_data.created_at.strftime("%Y-%m-%d %H:%M")]
        ]
        
        patient_table = Table(patient_data, colWidths=[1.5*inch, 4*inch])
        patient_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (0, -1), colors.lightgrey),
            ('TEXTCOLOR', (0, 0), (-1, -1), colors.black),
            ('ALIGN', (0, 0), (-1, -1), 'LEFT'),
            ('FONTNAME', (0, 0), (-1, -1), 'Helvetica'),
            ('FONTSIZE', (0, 0), (-1, -1), 10),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 12),
            ('GRID', (0, 0), (-1, -1), 1, colors.black)
        ]))
        story.append(patient_table)
        story.append(Spacer(1, 20))
        
        # Extracted Prescription Text
        if prescription_data.extracted_text:
            story.append(Paragraph("Extracted Prescription Text", styles['Heading2']))
            story.append(Paragraph(prescription_data.extracted_text[:500] + "..." if len(prescription_data.extracted_text) > 500 else prescription_data.extracted_text, styles['Normal']))
            story.append(Spacer(1, 20))
        
        # Drug Information
        if prescription_data.drug_info:
            story.append(Paragraph("Identified Medications", styles['Heading2']))
            drug_data = [['Drug Name', 'Dosage', 'Frequency', 'Confidence']]
            
            for drug in prescription_data.drug_info:
                drug_data.append([
                    drug.name,
                    drug.dosage or "Not specified",
                    drug.frequency or "Not specified",
                    f"{drug.confidence:.2f}" if drug.confidence else "N/A"
                ])
            
            drug_table = Table(drug_data, colWidths=[2*inch, 1.5*inch, 1.5*inch, 1*inch])
            drug_table.setStyle(TableStyle([
                ('BACKGROUND', (0, 0), (-1, 0), colors.darkblue),
                ('TEXTCOLOR', (0, 0), (-1, 0), colors.whitesmoke),
                ('ALIGN', (0, 0), (-1, -1), 'LEFT'),
                ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
                ('FONTSIZE', (0, 0), (-1, 0), 12),
                ('BOTTOMPADDING', (0, 0), (-1, 0), 12),
                ('BACKGROUND', (0, 1), (-1, -1), colors.beige),
                ('GRID', (0, 0), (-1, -1), 1, colors.black)
            ]))
            story.append(drug_table)
            story.append(Spacer(1, 20))
        
        # Drug Interactions
        if prescription_data.interactions:
            story.append(Paragraph("Drug Interactions & Warnings", styles['Heading2']))
            for interaction in prescription_data.interactions:
                severity_color = colors.red if interaction.severity.lower() == 'severe' else colors.orange if interaction.severity.lower() == 'moderate' else colors.yellow
                
                interaction_style = ParagraphStyle(
                    'Interaction',
                    parent=styles['Normal'],
                    leftIndent=20,
                    bulletIndent=10,
                    bulletFontName='Symbol'
                )
                
                story.append(Paragraph(f"<b>⚠ {interaction.drug1} + {interaction.drug2}</b>", styles['Normal']))
                story.append(Paragraph(f"Severity: <b>{interaction.severity.title()}</b>", interaction_style))
                story.append(Paragraph(f"Description: {interaction.description}", interaction_style))
                story.append(Paragraph(f"Recommendation: {interaction.recommendation}", interaction_style))
                story.append(Spacer(1, 10))
        
        # Dosage Recommendations
        if prescription_data.dosage_recommendations:
            story.append(Paragraph("Dosage Recommendations", styles['Heading2']))
            for rec in prescription_data.dosage_recommendations:
                story.append(Paragraph(f"<b>{rec.drug_name}</b>", styles['Normal']))
                story.append(Paragraph(f"Current: {rec.current_dosage}", styles['Normal']))
                story.append(Paragraph(f"Recommended: {rec.recommended_dosage}", styles['Normal']))
                story.append(Paragraph(f"Age Appropriate: {'Yes' if rec.age_appropriate else 'No'}", styles['Normal']))
                story.append(Paragraph(f"Notes: {rec.notes}", styles['Normal']))
                story.append(Spacer(1, 10))
        
        # Alternative Medications
        if prescription_data.alternatives:
            story.append(Paragraph("Alternative Medications", styles['Heading2']))
            for alt in prescription_data.alternatives:
                story.append(Paragraph(f"<b>Instead of {alt.original_drug}:</b>", styles['Normal']))
                story.append(Paragraph(f"Consider: {alt.alternative_drug}", styles['Normal']))
                story.append(Paragraph(f"Reason: {alt.reason}", styles['Normal']))
                if alt.dosage:
                    story.append(Paragraph(f"Dosage: {alt.dosage}", styles['Normal']))
                story.append(Spacer(1, 10))
        
        # Disclaimer
        story.append(Spacer(1, 30))
        
        # Add LLM analysis information
        if hasattr(prescription_data, 'used_llm') and prescription_data.used_llm:
            llm_style = ParagraphStyle(
                'LLMInfo',
                parent=styles['Normal'],
                fontSize=10,
                textColor=colors.darkblue
            )
            story.append(Paragraph(
                "This analysis was enhanced using an advanced medical language model specialized in pharmaceutical interactions.",
                llm_style
            ))
            story.append(Spacer(1, 10))
        
        disclaimer_style = ParagraphStyle(
            'Disclaimer',
            parent=styles['Normal'],
            fontSize=8,
            textColor=colors.grey
        )
        story.append(Paragraph(
            "<b>DISCLAIMER:</b> This report is generated by an AI system and is for informational purposes only. "
            "Always consult with qualified healthcare professionals before making any medical decisions. "
            "This analysis should not replace professional medical advice, diagnosis, or treatment.",
            disclaimer_style
        ))
        
        # Build PDF
        doc.build(story)
        
        return pdf_path
