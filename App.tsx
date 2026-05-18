import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { useColorScheme } from 'react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { PaperProvider, MD3DarkTheme, MD3LightTheme } from 'react-native-paper';
import { AuthProvider } from './src/context/AuthContext';
import AppNavigator from './src/navigation/AppNavigator';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, staleTime: 30_000 },
  },
});

const darkTheme = {
  ...MD3DarkTheme,
  colors: {
    ...MD3DarkTheme.colors,
    primary: '#C9A84C',
    background: '#0D1B2A',
    surface: '#1A2D42',
    onSurface: '#FFFFFF',
    surfaceVariant: '#1A2D42',
    onSurfaceVariant: '#8899AA',
    outline: '#243550',
    secondaryContainer: '#243550',
    onSecondaryContainer: '#C9A84C',
  },
};

const lightTheme = {
  ...MD3LightTheme,
  colors: {
    ...MD3LightTheme.colors,
    primary: '#B8922A',
    background: '#F0F4F8',
    surface: '#FFFFFF',
    onSurface: '#0D1B2A',
    surfaceVariant: '#E2E8F0',
    onSurfaceVariant: '#64748B',
    outline: '#CBD5E1',
    secondaryContainer: '#E2E8F0',
    onSecondaryContainer: '#B8922A',
  },
};

export default function App() {
  const scheme = useColorScheme();
  const paperTheme = scheme === 'light' ? lightTheme : darkTheme;

  return (
    <QueryClientProvider client={queryClient}>
      <PaperProvider theme={paperTheme}>
        <AuthProvider>
          <StatusBar style={scheme === 'light' ? 'dark' : 'light'} />
          <AppNavigator />
        </AuthProvider>
      </PaperProvider>
    </QueryClientProvider>
  );
}
