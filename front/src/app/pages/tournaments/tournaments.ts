import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { AuthService } from '../../services/auth';
import { Team, TeamsService } from '../../services/teams';
import {
  Tournament,
  TournamentStatus,
  TournamentsService,
} from '../../services/tournaments';
import { CreateTournamentForm } from './create-tournament/create-tournament';
import { TournamentCard } from './tournament-card/tournament-card';

const STATUSES: TournamentStatus[] = [
  'DRAFT',
  'OPEN',
  'IN_PROGRESS',
  'COMPLETED',
  'CANCELLED',
];

@Component({
  selector: 'app-tournaments',
  imports: [RouterLink, CreateTournamentForm, TournamentCard],
  templateUrl: './tournaments.html',
  styleUrl: './tournaments.scss',
})
export class Tournaments implements OnInit {
  private readonly api = inject(TournamentsService);
  private readonly teamsApi = inject(TeamsService);
  protected readonly auth = inject(AuthService);

  protected readonly tournaments = signal<Tournament[]>([]);
  protected readonly myTeams = signal<Record<string, Team>>({});
  protected readonly loading = signal(true);
  protected readonly loadError = signal<string | null>(null);
  protected readonly successMessage = signal<string | null>(null);
  protected readonly showForm = signal(false);
  protected readonly statusFilter = signal<TournamentStatus | 'ALL'>('ALL');

  protected readonly statuses = STATUSES;
  protected readonly filteredTournaments = computed(() => {
    const filter = this.statusFilter();
    return filter === 'ALL'
      ? this.tournaments()
      : this.tournaments().filter((tournament) => tournament.status === filter);
  });

  ngOnInit(): void {
    this.loadTournaments();
  }

  openForm(): void {
    this.successMessage.set(null);
    this.showForm.set(true);
  }

  closeForm(): void {
    this.showForm.set(false);
  }

  setStatusFilter(value: string): void {
    this.statusFilter.set(value as TournamentStatus | 'ALL');
  }

  statusLabel(status: TournamentStatus): string {
    const labels: Record<TournamentStatus, string> = {
      DRAFT: 'Brouillon',
      OPEN: 'Inscriptions ouvertes',
      IN_PROGRESS: 'En cours',
      COMPLETED: 'Terminé',
      CANCELLED: 'Annulé',
    };
    return labels[status];
  }

  tournamentCreated(_tournament: Tournament): void {
    this.statusFilter.set('ALL');
    this.closeForm();
    this.successMessage.set('Le tournoi a bien été créé.');
    this.loadTournaments();
  }

  teamChanged(): void {
    this.loadTournaments();
  }

  teamFor(tournamentId: string): Team | null {
    return this.myTeams()[tournamentId] ?? null;
  }

  reload(): void {
    this.loadTournaments();
  }

  private loadTournaments(): void {
    this.loading.set(true);
    this.loadError.set(null);

    this.api.getAll().subscribe({
      next: (tournaments) => {
        this.tournaments.set(tournaments);
        this.loading.set(false);
        this.loadMyTeams(tournaments);
      },
      error: () => {
        this.loading.set(false);
        this.loadError.set(
          'Impossible de charger les tournois. Vérifiez votre connexion et réessayez.',
        );
      },
    });
  }

  private loadMyTeams(tournaments: Tournament[]): void {
    const token = this.auth.token();
    if (!token || tournaments.length === 0) {
      this.myTeams.set({});
      return;
    }

    forkJoin(
      tournaments.map((tournament) =>
        this.teamsApi.getMyTeam(tournament.id, token),
      ),
    ).subscribe({
      next: (teams) => {
        const next: Record<string, Team> = {};
        teams.forEach((team, index) => {
          if (team) next[tournaments[index].id] = team;
        });
        this.myTeams.set(next);
      },
      error: () => this.myTeams.set({}),
    });
  }
}
