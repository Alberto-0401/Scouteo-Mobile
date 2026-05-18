import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme';
import HomeJugadorScreen from '../screens/jugador/HomeJugadorScreen';
import StatsScreen from '../screens/jugador/StatsScreen';
import PartidosJugadorScreen from '../screens/jugador/PartidosJugadorScreen';

export type JugadorTabParamList = {
  Inicio: undefined;
  MisPartidos: undefined;
  Estadisticas: undefined;
};

export type InicioJugadorStackParamList = { HomeDashboard: undefined };
export type PartidosJugadorStackParamList = { PartidosList: undefined };
export type StatsJugadorStackParamList = { StatsMain: undefined };

const Tab = createBottomTabNavigator<JugadorTabParamList>();
const InicioStack = createNativeStackNavigator<InicioJugadorStackParamList>();
const PartidosStack = createNativeStackNavigator<PartidosJugadorStackParamList>();
const StatsStack = createNativeStackNavigator<StatsJugadorStackParamList>();

function InicioStackNav() {
  const t = useTheme();
  const stackOptions = {
    headerStyle: { backgroundColor: t.bg },
    headerTintColor: t.text,
    headerTitleStyle: { fontWeight: '700' as const, fontSize: 17 },
    animation: 'slide_from_right' as const,
  };
  return (
    <InicioStack.Navigator screenOptions={stackOptions}>
      <InicioStack.Screen name="HomeDashboard" component={HomeJugadorScreen} options={{ headerShown: false }} />
    </InicioStack.Navigator>
  );
}

function PartidosStackNav() {
  const t = useTheme();
  const stackOptions = {
    headerStyle: { backgroundColor: t.bg },
    headerTintColor: t.text,
    headerTitleStyle: { fontWeight: '700' as const, fontSize: 17 },
    animation: 'slide_from_right' as const,
  };
  return (
    <PartidosStack.Navigator screenOptions={stackOptions}>
      <PartidosStack.Screen name="PartidosList" component={PartidosJugadorScreen} options={{ title: 'Mis Partidos' }} />
    </PartidosStack.Navigator>
  );
}

function StatsStackNav() {
  const t = useTheme();
  const stackOptions = {
    headerStyle: { backgroundColor: t.bg },
    headerTintColor: t.text,
    headerTitleStyle: { fontWeight: '700' as const, fontSize: 17 },
    animation: 'slide_from_right' as const,
  };
  return (
    <StatsStack.Navigator screenOptions={stackOptions}>
      <StatsStack.Screen name="StatsMain" component={StatsScreen} options={{ title: 'Estadísticas' }} />
    </StatsStack.Navigator>
  );
}

export default function JugadorNavigator() {
  const t = useTheme();
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        tabBarIcon: ({ color, size }) => {
          const icons: Record<string, keyof typeof Ionicons.glyphMap> = {
            Inicio: 'home',
            MisPartidos: 'football',
            Estadisticas: 'stats-chart',
          };
          return <Ionicons name={icons[route.name]} size={size} color={color} />;
        },
        tabBarActiveTintColor: t.gold,
        tabBarInactiveTintColor: t.text2,
        tabBarStyle: { backgroundColor: t.sidebar, borderTopColor: t.card, borderTopWidth: 1 },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
        headerShown: false,
      })}
    >
      <Tab.Screen name="Inicio" component={InicioStackNav} />
      <Tab.Screen name="MisPartidos" component={PartidosStackNav} options={{ title: 'Partidos' }} />
      <Tab.Screen name="Estadisticas" component={StatsStackNav} options={{ title: 'Stats' }} />
    </Tab.Navigator>
  );
}
