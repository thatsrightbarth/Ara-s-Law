import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

interface UserProfile {
  protectingWho: string; // "Ava and Jax"
  protectingNames: string[]; // ["Ava", "Jax"]
  userRole: string; // "Dad" / "Mom" / "Guardian"
  userName: string; // "Mike"
  exName: string; // "Lauren"
  fileStamp: string; // "MB"
  state: string; // "Texas"
  legalCode: string; // "Rule 4.3"
  pickupLocation: string; // "Target"
  mainIssue: string; // "custody" / "support" / "cps" / "alimony"
  setupComplete: boolean;
}

interface UserContextType {
  profile: UserProfile | null;
  updateProfile: (profile: UserProfile) => Promise<void>;
  morphText: (text: string) => string;
  morphBatesNumber: (original: string) => string;
  isLoading: boolean;
}

const UserContext = createContext<UserContextType | undefined>(undefined);

// Default template profile (Scott Burton's story)
const DEFAULT_TEMPLATE = {
  protectingWho: "KG and William",
  protectingNames: ["KG", "William"],
  userRole: "Dad",
  userName: "Scott",
  exName: "Emily",
  fileStamp: "SB",
  state: "Louisiana",
  legalCode: "8.05",
  pickupLocation: "Chili's",
  mainIssue: "custody",
  setupComplete: false,
};

// State to legal code mapping
const STATE_LEGAL_CODES: Record<string, string> = {
  "Louisiana": "8.05",
  "Texas": "Rule 4.3",
  "California": "Section 32",
  "New York": "Article 134",
  "Florida": "61.13",
  "Georgia": "19-9-1",
};

export function UserProvider({ children }: { children: React.ReactNode }) {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadProfile();
  }, []);

  const loadProfile = async () => {
    try {
      const stored = await AsyncStorage.getItem('user_profile');
      if (stored) {
        setProfile(JSON.parse(stored));
      } else {
        setProfile(DEFAULT_TEMPLATE);
      }
    } catch (error) {
      console.error('Error loading profile:', error);
      setProfile(DEFAULT_TEMPLATE);
    } finally {
      setIsLoading(false);
    }
  };

  const updateProfile = async (newProfile: UserProfile) => {
    try {
      await AsyncStorage.setItem('user_profile', JSON.stringify(newProfile));
      setProfile(newProfile);
    } catch (error) {
      console.error('Error saving profile:', error);
    }
  };

  const morphText = (text: string): string => {
    if (!profile || !profile.setupComplete) return text;

    let morphed = text;

    // Morph names
    morphed = morphed.replace(/Emily/g, profile.exName);
    morphed = morphed.replace(/emily/g, profile.exName.toLowerCase());
    
    morphed = morphed.replace(/Scott/g, profile.userName);
    morphed = morphed.replace(/scott/g, profile.userName.toLowerCase());

    // Morph kids names
    if (DEFAULT_TEMPLATE.protectingNames.length > 0 && profile.protectingNames.length > 0) {
      morphed = morphed.replace(/KG/g, profile.protectingNames[0] || "child");
      if (DEFAULT_TEMPLATE.protectingNames.length > 1 && profile.protectingNames.length > 1) {
        morphed = morphed.replace(/William/g, profile.protectingNames[1] || "child");
      }
    }

    // Morph locations
    morphed = morphed.replace(/Chili's/g, profile.pickupLocation);
    morphed = morphed.replace(/chili's/gi, profile.pickupLocation.toLowerCase());

    // Morph legal codes
    morphed = morphed.replace(/8\.05/g, profile.legalCode);

    // Morph role-based terms
    if (profile.userRole === "Mom") {
      morphed = morphed.replace(/Mommy said/g, "Daddy said");
      morphed = morphed.replace(/mommy said/gi, "daddy said");
      morphed = morphed.replace(/He never/g, "She never");
      morphed = morphed.replace(/he never/gi, "she never");
    }

    return morphed;
  };

  const morphBatesNumber = (original: string): string => {
    if (!profile || !profile.setupComplete) return original;
    
    // Replace SB- with user's stamp (e.g., MB-, SJ-, etc.)
    return original.replace(/SB-/g, `${profile.fileStamp}-`);
  };

  return (
    <UserContext.Provider
      value={{
        profile,
        updateProfile,
        morphText,
        morphBatesNumber,
        isLoading,
      }}
    >
      {children}
    </UserContext.Provider>
  );
}

export function useUser() {
  const context = useContext(UserContext);
  if (context === undefined) {
    throw new Error('useUser must be used within a UserProvider');
  }
  return context;
}
