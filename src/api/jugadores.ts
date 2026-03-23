import client from './client';

export interface Jugador {
  id: number;
  nombre: string;
  apellidos: string;
  posicion: string;
  dorsal: number;
  estado: string;
  equipoId: number;
  equipoNombre: string;
}

export interface JugadorEstadisticas {
  jugadorId: number;
  nombre: string;
  apellidos: string;
  posicion: string;
  dorsal: number;
  partidosJugados: number;
  minutosTotales: number;
  goles: number;
  asistencias: number;
  amarillas: number;
  rojas: number;
  paradas: number;
  golesEncajados: number;
  porteriasCero: number;
  valoracionMedia: number | null;
}

export async function getJugadoresByEquipo(equipoId: number): Promise<Jugador[]> {
  const response = await client.get<Jugador[]>(`/jugadores`, { params: { equipoId } });
  return response.data;
}

export async function getJugadorEstadisticas(jugadorId: number): Promise<JugadorEstadisticas> {
  const response = await client.get<JugadorEstadisticas>(`/jugadores/${jugadorId}/estadisticas`);
  return response.data;
}

export async function getJugadores(): Promise<Jugador[]> {
  const response = await client.get<Jugador[]>('/jugadores');
  return response.data;
}
