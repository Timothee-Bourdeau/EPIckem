import { HttpClient, HttpHeaders } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '../../environments/environment.js';

export type TournamentMode = 'SOLO' | 'TEAM';
export type TournamentStatus = 'DRAFT' | 'OPEN' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
export type StageMode = 'KNOCKOUT' | 'GROUP';
export type CompetitionFormat = 'SINGLE_ELIMINATION';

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
  competitionFormat: CompetitionFormat;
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

export interface Stage {
  id: string;
  tournamentId: string;
  name: string;
  position: number;
  mode: StageMode;
  _count?: { matches: number; groups: number };
  matches: Match[];
}

export interface Match {
  id: string;
  roundNumber: number;
  position: number;
  team1Id: string | null;
  team2Id: string | null;
  winnerTeamId: string | null;
  status: 'SCHEDULED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
  scoreTeam1: number | null;
  scoreTeam2: number | null;
  team1: { id: string; name: string } | null;
  team2: { id: string; name: string } | null;
  winnerTeam: { id: string; name: string } | null;
}

export interface CreateTournament {
  name: string;
  gameName: string;
  description?: string;
  mode: TournamentMode;
  competitionFormat: CompetitionFormat;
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

  start(id: string, token: string) {
    return this.http.post<Tournament>(
      `${this.baseUrl}/${id}/start`,
      {},
      { headers: new HttpHeaders({ Authorization: `Bearer ${token}` }) },
    );
  }

  getStages(tournamentId: string) {
    return this.http.get<Stage[]>(`${environment.apiBaseUrl}/stages`, {
      params: { tournamentId },
    });
  }

  getMatches(stageId: string) {
    return this.http.get<Match[]>(`${environment.apiBaseUrl}/matches`, {
      params: { stageId },
    });
  }

  updateMatch(
    matchId: string,
    scores: { scoreTeam1: number; scoreTeam2: number },
    token: string,
  ) {
    return this.http.patch<Match>(`${environment.apiBaseUrl}/matches/${matchId}`, scores, {
      headers: new HttpHeaders({ Authorization: `Bearer ${token}` }),
    });
  }
}
