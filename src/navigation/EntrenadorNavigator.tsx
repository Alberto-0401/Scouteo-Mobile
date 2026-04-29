import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';

import HomeEntrenadorScreen from '../screens/entrenador/HomeEntrenadorScreen';
import PlantillaScreen from '../screens/entrenador/PlantillaScreen';
import JugadorDetalleScreen from '../screens/entrenador/JugadorDetalleScreen';
import PartidosScreen from '../screens/entrenador/PartidosScreen';
import PartidoDetalleScreen from '../screens/entrenador/PartidoDetalleScreen';
import EntrenamientosScreen from '../screens/entrenador/EntrenamientosScreen';
import EntrenamientoDetalleScreen from '../screens/entrenador/EntrenamientoDetalleScreen';
import PartidoLiveScreen from '../screens/entrenador/PartidoLiveScreen';

export type InicioStackParamList = {
  HomeDashboard: undefined;
};

export type PlantillaStackParamList = {
  PlantillaList: undefined;
  JugadorDetalle: { jugadorId: number; jugadorNombre: string };
};

export type PartidosStackParamList = {
  PartidosList: undefined;
  PartidoDetalle: { partidoId: number; rival: string };
  PartidoLive: { partidoId: number; rival: string; equipoId: number };
};

export type EntrenamientosStackParamList = {
  EntrenamientosList: undefined;
  EntrenamientoDetalle: { entrenamientoId: number };
};

export type EntrenadorTabParamList = {
  Inicio: undefined;
  Plantilla: undefined;
  Partidos: undefined;
  Entrenamientos: undefined;
};

const Tab = createBottomTabNavigator<EntrenadorTabParamList>();
const InicioStack = createNativeStackNavigator<InicioStackParamList>();
const PlantillaStack = createNativeStackNavigator<PlantillaStackParamList>();
const PartidosStack = createNativeStackNavigator<PartidosStackParamList>();
const EntrenamientosStack = createNativeStackNavigator<EntrenamientosStackParamList>();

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
      <InicioStack.Screen name="HomeDashboard" component={HomeEntrenadorScreen} options={{ headerShown: false }} />
    </InicioStack.Navigator>
  );
}

function PlantillaStackNav() {
  return (
    <PlantillaStack.Navigator screenOptions={stackOptions}>
      <PlantillaStack.Screen name="PlantillaList" component={PlantillaScreen} options={{ title: 'Plantilla' }} />
      <PlantillaStack.Screen
        name="JugadorDetalle"
        component={JugadorDetalleScreen}
        options={({ route }) => ({ title: route.params.jugadorNombre })}
      />
    </PlantillaStack.Navigator>
  );
}

function PartidosStackNav() {
  return (
    <PartidosStack.Navigator screenOptions={stackOptions}>
      <PartidosStack.Screen name="PartidosList" component={PartidosScreen} options={{ title: 'Partidos' }} />
      <PartidosStack.Screen
        name="PartidoDetalle"
        component={PartidoDetalleScreen}
        options={({ route }) => ({ title: `vs ${route.params.rival}` })}
      />
      <PartidosStack.Screen
        name="PartidoLive"
        component={PartidoLiveScreen}
        options={{ title: 'Partido en Vivo', headerStyle: { backgroundColor: '#0A1628' } }}
      />
    </PartidosStack.Navigator>
  );
}

function EntrenamientosStackNav() {
  return (
    <EntrenamientosStack.Navigator screenOptions={stackOptions}>
      <EntrenamientosStack.Screen name="EntrenamientosList" component={EntrenamientosScreen} options={{ title: 'Entrenamientos' }} />
      <EntrenamientosStack.Screen name="EntrenamientoDetalle" component={EntrenamientoDetalleScreen} options={{ title: 'Asistencia' }} />
    </EntrenamientosStack.Navigator>
  );
}

export default function EntrenadorNavigator() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        tabBarIcon: ({ color, size }) => {
          const icons: Record<string, keyof typeof Ionicons.glyphMap> = {
            Inicio: 'home',
            Plantilla: 'people',
            Partidos: 'football',
            Entrenamientos: 'fitness',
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
      <Tab.Screen name="Plantilla" component={PlantillaStackNav} />
      <Tab.Screen name="Partidos" component={PartidosStackNav} />
      <Tab.Screen name="Entrenamientos" component={EntrenamientosStackNav} />
    </Tab.Navigator>
  );
}
