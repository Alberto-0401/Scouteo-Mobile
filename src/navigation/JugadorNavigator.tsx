import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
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

const GOLD = '#C9A84C';
const NAVY = '#0D1B2A';
const SIDEBAR = '#0A1628';
const INACTIVE = '#8899AA';

const stackOptions = {
  headerStyle: { backgroundColor: NAVY },
  headerTintColor: '#FFFFFF',
  headerTitleStyle: { fontWeight: '700' as const, fontSize: 17 },
  animation: 'slide_from_right' as const,
};

function InicioStackNav() {
  return (
    <InicioStack.Navigator screenOptions={stackOptions}>
      <InicioStack.Screen name="HomeDashboard" component={HomeJugadorScreen} options={{ headerShown: false }} />
    </InicioStack.Navigator>
  );
}

function PartidosStackNav() {
  return (
    <PartidosStack.Navigator screenOptions={stackOptions}>
      <PartidosStack.Screen name="PartidosList" component={PartidosJugadorScreen} options={{ title: 'Mis Partidos' }} />
    </PartidosStack.Navigator>
  );
}

function StatsStackNav() {
  return (
    <StatsStack.Navigator screenOptions={stackOptions}>
      <StatsStack.Screen name="StatsMain" component={StatsScreen} options={{ title: 'Estadísticas' }} />
    </StatsStack.Navigator>
  );
}

export default function JugadorNavigator() {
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
        tabBarActiveTintColor: GOLD,
        tabBarInactiveTintColor: INACTIVE,
        tabBarStyle: { backgroundColor: SIDEBAR, borderTopColor: '#1A2D42', borderTopWidth: 1 },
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
