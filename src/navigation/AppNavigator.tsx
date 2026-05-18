import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { ActivityIndicator, View } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../theme';
import LoginScreen from '../screens/LoginScreen';
import EntrenadorNavigator from './EntrenadorNavigator';
import JugadorNavigator from './JugadorNavigator';

export type RootStackParamList = {
  Login: undefined;
  EntrenadorApp: undefined;
  JugadorApp: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

export default function AppNavigator() {
  const { user, isLoading } = useAuth();
  const t = useTheme();

  if (isLoading) {
    return (
      <View style={{ flex: 1, backgroundColor: t.bg, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color={t.gold} />
      </View>
    );
  }

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {!user ? (
          <Stack.Screen name="Login" component={LoginScreen} />
        ) : user.rol === 'entrenador' ? (
          <Stack.Screen name="EntrenadorApp" component={EntrenadorNavigator} />
        ) : (
          <Stack.Screen name="JugadorApp" component={JugadorNavigator} />
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
