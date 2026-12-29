import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { fitnessProfileService } from '../services/fitnessProfileService';
import type { UserProfile } from '../lib/localStorage';
import { useTheme } from '../hooks/useTheme';
import Navbar from './dashboard/Navbar';
import Sidebar from './dashboard/Sidebar';

export default function Navigation() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const { isDark, toggleTheme } = useTheme();

  useEffect(() => {
    let cancelled = false;

    const syncProfile = async () => {
      if (!user) {
        setUserProfile(null);
        return;
      }

      try {
        const profile = await fitnessProfileService.getMyProfile();
        if (cancelled) return;

        if (profile) {
          setUserProfile({
            fullName: profile.fullName,
            username: profile.username,
            height: profile.height,
            weight: profile.weight,
            goal: profile.fitnessGoal,
            profilePhoto: profile.profilePhoto,
          });
        } else {
          setUserProfile(null);
        }
      } catch {
        if (!cancelled) {
          setUserProfile(null);
        }
      }
    };

    syncProfile();
    window.addEventListener('profile-updated', syncProfile);

    return () => {
      cancelled = true;
      window.removeEventListener('profile-updated', syncProfile);
    };
  }, [user]);

  if (!user) return null;

  const handleSignOut = async () => {
    await signOut();
    navigate('/login');
  };

  return (
    <>
      <Sidebar />
      <div className="xl:pl-[292px]">
        <Navbar
          isDark={isDark}
          onToggleTheme={toggleTheme}
          onSignOut={handleSignOut}
          userLabel={user.email}
          userProfile={userProfile}
        />
      </div>
    </>
  );
}
