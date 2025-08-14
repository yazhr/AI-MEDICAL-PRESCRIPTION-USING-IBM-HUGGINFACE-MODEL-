import os
import json
import uuid
import hashlib
import secrets
from typing import Optional, List, Dict
from datetime import datetime
import aiofiles
from passlib.context import CryptContext

from backend.models.user import User, UserCreate, UserLogin

class AuthService:
    def __init__(self):
        self.users_file = os.path.join("data", "users.json")
        self.sessions_file = os.path.join("data", "sessions.json")
        self.pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
        
        # Ensure data directory exists
        os.makedirs("data", exist_ok=True)
        
        # Create users file if it doesn't exist
        if not os.path.exists(self.users_file):
            with open(self.users_file, "w") as f:
                json.dump([], f)
                
        # Create sessions file if it doesn't exist
        if not os.path.exists(self.sessions_file):
            with open(self.sessions_file, "w") as f:
                json.dump({}, f)
    
    def _hash_password(self, password: str) -> str:
        """Hash a password for storing."""
        return self.pwd_context.hash(password)
    
    def _verify_password(self, plain_password: str, hashed_password: str) -> bool:
        """Verify a stored password against one provided by user"""
        return self.pwd_context.verify(plain_password, hashed_password)
    
    async def _load_users(self) -> List[Dict]:
        """Load users from the JSON file"""
        async with aiofiles.open(self.users_file, mode='r') as f:
            content = await f.read()
            return json.loads(content)
    
    async def _save_users(self, users: List[Dict]) -> None:
        """Save users to the JSON file"""
        async with aiofiles.open(self.users_file, mode='w') as f:
            await f.write(json.dumps(users, indent=2))
    
    async def _load_sessions(self) -> Dict:
        """Load sessions from the JSON file"""
        async with aiofiles.open(self.sessions_file, mode='r') as f:
            content = await f.read()
            return json.loads(content)
    
    async def _save_sessions(self, sessions: Dict) -> None:
        """Save sessions to the JSON file"""
        async with aiofiles.open(self.sessions_file, mode='w') as f:
            await f.write(json.dumps(sessions, indent=2))
    
    async def get_user_by_email(self, email: str) -> Optional[User]:
        """Get a user by email"""
        users = await self._load_users()
        for user in users:
            if user["email"] == email:
                return User(**user)
        return None
    
    async def create_user(self, user_create: UserCreate) -> User:
        """Create a new user"""
        # Check if user exists
        existing_user = await self.get_user_by_email(user_create.email)
        if existing_user:
            raise ValueError("Email already registered")
        
        # Create new user
        user_dict = user_create.dict()
        user_dict["password"] = self._hash_password(user_dict["password"])
        user_dict["id"] = str(uuid.uuid4())
        user_dict["created_at"] = datetime.now().isoformat()
        user_dict["last_login"] = None
        
        # Save user
        users = await self._load_users()
        users.append(user_dict)
        await self._save_users(users)
        
        # Return user (without password)
        del user_dict["password"]
        return User(**user_dict)
    
    async def login_user(self, user_login: UserLogin) -> Optional[str]:
        """Login a user and return a session token"""
        users = await self._load_users()
        for user in users:
            if user["email"] == user_login.email:
                if self._verify_password(user_login.password, user["password"]):
                    # Generate session token
                    session_token = secrets.token_hex(32)
                    
                    # Update last login
                    user["last_login"] = datetime.now().isoformat()
                    await self._save_users(users)
                    
                    # Store session
                    sessions = await self._load_sessions()
                    sessions[session_token] = {
                        "user_id": user["id"],
                        "email": user["email"],
                        "created_at": datetime.now().isoformat()
                    }
                    await self._save_sessions(sessions)
                    
                    return session_token
        return None
    
    async def validate_token(self, token: str) -> Optional[User]:
        """Validate a session token and return the associated user"""
        sessions = await self._load_sessions()
        if token not in sessions:
            return None
            
        session = sessions[token]
        user = await self.get_user_by_email(session["email"])
        return user
    
    async def logout_user(self, token: str) -> bool:
        """Logout a user by removing their session token"""
        sessions = await self._load_sessions()
        if token in sessions:
            del sessions[token]
            await self._save_sessions(sessions)
            return True
        return False

# Create global instance
auth_service = AuthService()
