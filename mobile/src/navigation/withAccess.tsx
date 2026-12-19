import React from "react";
import { ActivityIndicator } from "react-native";
import { Redirect } from "expo-router";
import { useStore } from "../state/store";
import { SignInScreen } from "../screens/SignInScreen";
import { LocationScreen } from "../screens/LocationScreen";
import { AdminWorkspace } from "../screens/AdminScreens";
// Keep the root Router Slot mounted, including while signing in/choosing an area.
// Protected screen components do not mount or fetch until their role is allowed.
export function withAccess(Screen: React.ComponentType, admin = false) {
  return function ProtectedRoute() {
    const { user, authReady, state } = useStore();
    if (!authReady) return <ActivityIndicator />;
    if (!user) return <SignInScreen />;
    if (admin)
      return user.role === "admin" ? (
        <AdminWorkspace>
          <Screen />
        </AdminWorkspace>
      ) : (
        <Redirect href="/" />
      );
    if (user.role === "admin") return <Redirect href="/admin/offers" />;
    if (!state.locationChosen) return <LocationScreen />;
    return <Screen />;
  };
}
