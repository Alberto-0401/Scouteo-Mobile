import client from './client';

export interface Alineacion {
  id: number;
  partidoId: number;
  jugadorId: number;
  jugadorNombre: string;
  jugadorApellidos: string;
  dorsal: number;
  posicionPartido: string | null;
  minutoEntrada: number;
  minutoSalida: number;
  minutosJugados: number;
  goles: number;
  asistencias: number;
  tarjetasAmarillas: number;
  tarjetasRojas: number;
  paradas: number;
  golesEncajados: number;
  porteriaCero: boolean;
  valoracion: number | null;
  notaEntrenador: string | null;
}

export interface AlineacionCreateRequest {
  partidoId: number;
  jugadorId: number;
  posicionPartido?: string;
  minutoEntrada?: number;
  minutoSalida?: number;
  goles?: number;
  asistencias?: number;
  tarjetasAmarillas?: number;
  tarjetasRojas?: number;
  paradas?: number;
  golesEncajados?: number;
  porteriaCero?: boolean;
  valoracion?: number;
  notaEntrenador?: string;
}

export interface AlineacionUpdateRequest extends Partial<AlineacionCreateRequest> {}

export async function getAlineacionesByPartido(partidoId: number): Promise<Alineacion[]> {
  const response = await client.get<Alineacion[]>(`/alineaciones/partido/${partidoId}`);
  return response.data;
}

export async function createAlineacion(data: AlineacionCreateRequest): Promise<Alineacion> {
  const response = await client.post<Alineacion>('/alineaciones', data);
  return response.data;
}

export async function updateAlineacion(id: number, data: AlineacionUpdateRequest): Promise<Alineacion> {
  const response = await client.put<Alineacion>(`/alineaciones/${id}`, data);
  return response.data;
}
