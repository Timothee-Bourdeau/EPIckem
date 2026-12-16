import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth';
import { TournamentsService, Tournament } from '../../services/tournaments';

@Component({
  selector: 'app-tournament-detail',
  imports: [RouterLink],
  templateUrl: './tournament-detail.html',
  styleUrl: './tournament-detail.scss',
})
export class TournamentDetail {
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(TournamentsService);
  readonly auth = inject(AuthService);

  readonly tournament = signal<Tournament | null>(null);
  readonly loading = signal(true);
  readonly starting = signal(false);
  readonly confirmingStart = signal(false);
  readonly startError = signal<string | null>(null);
  readonly error = signal<string | null>(null);

  constructor() {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      this.error.set('Identifiant du tournoi introuvable.');
      this.loading.set(false);
      return;
    }

    this.api.getOne(id).subscribe({
      next: (tournament) => {
        this.tournament.set(tournament);
        this.loading.set(false);
      },
      error: () => {
        this.error.set('Impossible de charger ce tournoi.');
        this.loading.set(false);
      },
    });
  }

  askStart(): void {
    this.confirmingStart.set(true);
    this.startError.set(null);
  }

  cancelStart(): void {
    this.confirmingStart.set(false);
  }

  startTournament(tournament: Tournament): void {
    const token = this.auth.token();
    if (!token || this.starting()) return;

    this.starting.set(true);
    this.startError.set(null);
    this.api.start(tournament.id, token).subscribe({
      next: (started) => {
        this.tournament.set(started);
        this.starting.set(false);
        this.confirmingStart.set(false);
      },
      error: (result: { error?: { message?: string } }) => {
        this.startError.set(
          result.error?.message ?? 'Impossible de démarrer le tournoi. Vérifiez les inscriptions.',
        );
        this.starting.set(false);
        this.confirmingStart.set(false);
      },
    });
  }
}
