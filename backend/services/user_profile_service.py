import json
import os
from typing import Dict, Optional, List
from datetime import datetime
import uuid

from backend.models.user_profile import UserProfile, UserProfileUpdate

class UserProfileService:
    def __init__(self):
        """Initialize the user profile service with a data storage mechanism."""
        self.profiles_file = "data/user_profiles.json"
        os.makedirs(os.path.dirname(self.profiles_file), exist_ok=True)
        
        # Create the file if it doesn't exist
        if not os.path.exists(self.profiles_file):
            with open(self.profiles_file, "w") as f:
                json.dump({}, f)
    
    async def get_profile(self, user_id: str) -> Optional[UserProfile]:
        """Get a user profile by user ID."""
        profiles = self._load_profiles()
        
        if user_id in profiles:
            profile_data = profiles[user_id]
            
            # Convert string date to datetime object
            if "member_since" in profile_data and isinstance(profile_data["member_since"], str):
                profile_data["member_since"] = datetime.fromisoformat(profile_data["member_since"])
                
            return UserProfile(**profile_data)
        
        return None
    
    async def create_profile(self, profile: UserProfile) -> UserProfile:
        """Create a new user profile."""
        profiles = self._load_profiles()
        
        # Convert datetime to string for JSON serialization
        profile_dict = profile.dict()
        if isinstance(profile_dict["member_since"], datetime):
            profile_dict["member_since"] = profile_dict["member_since"].isoformat()
        
        profiles[profile.user_id] = profile_dict
        self._save_profiles(profiles)
        
        return profile
    
    async def update_profile(self, user_id: str, profile_update: UserProfileUpdate) -> Optional[UserProfile]:
        """Update an existing user profile."""
        profiles = self._load_profiles()
        
        if user_id not in profiles:
            return None
        
        # Get current profile and update fields
        current_profile = profiles[user_id]
        
        # Update only the fields that are provided
        update_data = profile_update.dict(exclude_unset=True)
        for key, value in update_data.items():
            if value is not None:  # Only update if value is not None
                current_profile[key] = value
        
        # Save updated profiles
        profiles[user_id] = current_profile
        self._save_profiles(profiles)
        
        # Convert member_since string to datetime
        if "member_since" in current_profile and isinstance(current_profile["member_since"], str):
            current_profile["member_since"] = datetime.fromisoformat(current_profile["member_since"])
        
        return UserProfile(**current_profile)
    
    async def delete_profile(self, user_id: str) -> bool:
        """Delete a user profile."""
        profiles = self._load_profiles()
        
        if user_id in profiles:
            del profiles[user_id]
            self._save_profiles(profiles)
            return True
        
        return False
    
    async def get_profile_stats(self, user_id: str) -> Dict:
        """Get statistical information about a user's profile."""
        profile = await self.get_profile(user_id)
        
        if not profile:
            return {
                "prescription_count": 0,
                "report_count": 0,
                "member_since": datetime.now().isoformat()
            }
        
        return {
            "prescription_count": profile.prescription_count,
            "report_count": profile.report_count,
            "member_since": profile.member_since.isoformat() if isinstance(profile.member_since, datetime) else profile.member_since
        }
    
    async def update_profile_stats(self, user_id: str, prescription_count: Optional[int] = None, report_count: Optional[int] = None) -> bool:
        """Update statistical information about a user's profile."""
        profiles = self._load_profiles()
        
        if user_id not in profiles:
            return False
        
        if prescription_count is not None:
            profiles[user_id]["prescription_count"] = prescription_count
        
        if report_count is not None:
            profiles[user_id]["report_count"] = report_count
        
        self._save_profiles(profiles)
        return True
    
    def _load_profiles(self) -> Dict:
        """Load profiles from the JSON file."""
        try:
            with open(self.profiles_file, "r") as f:
                return json.load(f)
        except (json.JSONDecodeError, FileNotFoundError):
            return {}
    
    def _save_profiles(self, profiles: Dict) -> None:
        """Save profiles to the JSON file."""
        with open(self.profiles_file, "w") as f:
            json.dump(profiles, f, indent=2)

# Create a singleton instance
user_profile_service = UserProfileService()
