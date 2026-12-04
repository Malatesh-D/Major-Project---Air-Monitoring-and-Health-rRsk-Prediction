"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { onAuthStateChanged, signOut as firebaseSignOut, User as FirebaseUser } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { api, setAuthToken, UserProfile } from "@/lib/api";

interface AuthContextType {
  user: UserProfile | null;
  firebaseUser: FirebaseUser | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  firebaseUser: null,
  isLoading: true,
  isAuthenticated: false,
  refreshUser: async () => {},
  logout: async () => {},
});

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const refreshUser = useCallback(async () => {
    try {
      const profile = await api.getCurrentUser();
      setUser(profile);
    } catch {
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Firebase Auth state listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      if (fbUser) {
        try {
          const idToken = await fbUser.getIdToken();
          // Synchronize token with backend if backend session cookie is missing or needs refresh
          await api.syncFirebaseUser({ id_token: idToken });
          await refreshUser();
        } catch (err) {
          console.error("Firebase session sync error", err);
          await refreshUser();
        }
      } else {
        // If not signed in via Firebase, check if backend session cookie exists
        await refreshUser();
      }
    });

    return () => unsubscribe();
  }, [refreshUser]);

  const logout = async () => {
    try {
      // 1. Sign out from Firebase client SDK
      await firebaseSignOut(auth);
    } catch (e) {
      console.warn("Firebase sign out warning", e);
    }

    try {
      // 2. Revoke backend session token and purge HTTP-only cookie
      await api.logout();
    } catch (e) {
      console.warn("Backend logout error", e);
    } finally {
      setAuthToken(null);
      setUser(null);
      setFirebaseUser(null);
      window.location.href = "/login";
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        firebaseUser,
        isLoading,
        isAuthenticated: !!user,
        refreshUser,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
