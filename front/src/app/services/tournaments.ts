import { HttpClient, HttpHeaders } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '../../environments/environment.js';

export type TournamentMode = 'SOLO' | 'TEAM';
export type TournamentStatus = 'DRAFT' | 'OPEN' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';

export interface Game {
  id: string;
  name: string;
  description: string | null;
}

export interface Tournament {
  id: string;
  name: string;
  description: string | null;
  mode: TournamentMode;
  status: TournamentStatus;
  location: string | null;
  startsAt: string | null;
  endsAt: string | null;
  minTeamSize: number | null;
  maxTeamSize: number | null;
  game: Game;
  createdBy: { id: string; username: string };
  _count?: { teams: number; stages: number };
}

export interface CreateTournament {
  name: string;
  gameName: string;
  description?: string;
  mode: TournamentMode;
  status: TournamentStatus;
  location?: string;
  startsAt?: string;
  endsAt?: string;
  minTeamSize?: number;
  maxTeamSize?: number;
}

@Injectable({ providedIn: 'root' })
export class TournamentsService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/tournaments`;

  getAll() {
    return this.http.get<Tournament[]>(this.baseUrl);
  }

  getGames() {
    return this.http.get<Game[]>(`${this.baseUrl}/games`);
  }

  create(tournament: CreateTournament, token: string) {
    return this.http.post<Tournament>(this.baseUrl, tournament, {
      headers: new HttpHeaders({ Authorization: `Bearer ${token}` }),
    });
  }

  getOne(id: string) {
    return this.http.get<Tournament>(`${this.baseUrl}/${id}`);
  }
}
