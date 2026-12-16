import { Component, inject, OnInit, output, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService } from '../../../services/auth';
import {
  CreateTournament,
  CompetitionFormat,
  Game,
  Tournament,
  TournamentMode,
  TournamentsService,
} from '../../../services/tournaments';

@Component({
  selector: 'app-create-tournament',
  imports: [ReactiveFormsModule],
  templateUrl: './create-tournament.html',
  styleUrl: './create-tournament.scss',
})
export class CreateTournamentForm implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly api = inject(TournamentsService);
  private readonly auth = inject(AuthService);

  readonly created = output<Tournament>();
  readonly closed = output<void>();

  readonly games = signal<Game[]>([]);
  readonly loadingGames = signal(false);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);

  readonly form = this.fb.group({
    name: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(100)]],
    gameName: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(100)]],
    description: ['', Validators.maxLength(1000)],
    mode: ['TEAM' as TournamentMode, Validators.required],
    competitionFormat: ['SINGLE_ELIMINATION' as CompetitionFormat, Validators.required],
    location: ['', Validators.maxLength(255)],
    startsAt: [''],
    endsAt: [''],
    minTeamSize: [1, [Validators.required, Validators.min(1)]],
    maxTeamSize: [5, [Validators.required, Validators.min(1)]],
  });

  ngOnInit(): void {
    this.loadGames();
  }

  close(): void {
    this.closed.emit();
  }

  submit(): void {
    this.error.set(null);

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const token = this.auth.token();
    if (!token) {
      this.error.set('Connectez-vous pour créer un tournoi.');
      return;
    }

    const value = this.form.getRawValue();
    if (value.startsAt && value.endsAt && new Date(value.startsAt) >= new Date(value.endsAt)) {
      this.error.set('La date de fin doit être postérieure à la date de début.');
      return;
    }
    if (value.mode === 'TEAM' && value.minTeamSize > value.maxTeamSize) {
      this.error.set("La taille minimale d'équipe ne peut pas dépasser la taille maximale.");
      return;
    }

    const payload: CreateTournament = {
      name: value.name.trim(),
      gameName: value.gameName.trim(),
      description: value.description.trim() || undefined,
      mode: value.mode,
      competitionFormat: value.competitionFormat,
      status: 'OPEN',
      location: value.location.trim() || undefined,
      startsAt: value.startsAt ? new Date(value.startsAt).toISOString() : undefined,
      endsAt: value.endsAt ? new Date(value.endsAt).toISOString() : undefined,
      minTeamSize: value.mode === 'TEAM' ? value.minTeamSize : 1,
      maxTeamSize: value.mode === 'TEAM' ? value.maxTeamSize : 1,
    };

    this.saving.set(true);
    this.api.create(payload, token).subscribe({
      next: (tournament) => {
        this.saving.set(false);
        this.created.emit(tournament);
      },
      error: (result: { status?: number }) => {
        this.saving.set(false);
        this.error.set(
          result.status === 401
            ? 'Votre session a expiré. Reconnectez-vous puis réessayez.'
            : 'La création du tournoi a échoué. Vérifiez les informations et réessayez.',
        );
      },
    });
  }

  private loadGames(): void {
    this.loadingGames.set(true);
    this.api.getGames().subscribe({
      next: (games) => {
        this.games.set(games);
        this.loadingGames.set(false);
      },
      error: () => {
        this.error.set('Impossible de charger la liste des jeux. Réessayez.');
        this.loadingGames.set(false);
      },
    });
  }
}
