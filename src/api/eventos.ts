import client from './client';

export interface EventoPartido {
  id: number;
  partidoId: number;
  minuto: number;
  tipo: string;
  jugadorId: number | null;
  jugadorNombre: string | null;
  jugador2Id: number | null;
  jugador2Nombre: string | null;
  descripcion: string | null;
}

export interface EventoCreateRequest {
  partidoId: number;
  minuto: number;
  tipo: string;
  jugadorId?: number;
  jugador2Id?: number;
  descripcion?: string;
}

export async function getEventosByPartido(partidoId: number): Promise<EventoPartido[]> {
  const response = await client.get<EventoPartido[]>(`/eventos/partido/${partidoId}`);
  return response.data;
}

export async function createEvento(data: EventoCreateRequest): Promise<EventoPartido> {
  const response = await client.post<EventoPartido>('/eventos', data);
  return response.data;
}

export async function deleteEvento(id: number): Promise<void> {
  await client.delete(`/eventos/${id}`);
}
