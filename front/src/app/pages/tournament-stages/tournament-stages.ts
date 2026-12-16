import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { forkJoin, switchMap } from 'rxjs';
import { Match, Stage, Tournament, TournamentsService } from '../../services/tournaments';

interface BracketRound {
  number: number;
  label: string;
  matches: Match[];
}

@Component({
  selector: 'app-tournament-bracket',
  imports: [RouterLink],
  templateUrl: './tournament-stages.html',
  styleUrl: './tournament-stages.scss',
})
export class TournamentBracket {
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(TournamentsService);
  private readonly tournamentId = this.route.snapshot.paramMap.get('id');

  readonly tournament = signal<Tournament | null>(null);
  readonly stage = signal<Stage | null>(null);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly rounds = computed<BracketRound[]>(() => {
    const matches = this.stage()?.matches ?? [];
    const roundNumbers = [...new Set(matches.map((match) => match.roundNumber))].sort(
      (a, b) => a - b,
    );
    return roundNumbers.map((number) => {
      const roundMatches = matches
        .filter((match) => match.roundNumber === number)
        .sort((a, b) => a.position - b.position);
      return {
        number,
        label: this.roundLabel(roundMatches.length, number),
        matches: roundMatches,
      };
    });
  });

  constructor() {
    if (!this.tournamentId) {
      this.error.set('Identifiant du tournoi introuvable.');
      this.loading.set(false);
      return;
    }

    forkJoin({
      tournament: this.api.getOne(this.tournamentId),
      stages: this.api.getStages(this.tournamentId),
    })
      .pipe(
        switchMap(({ tournament, stages }) => {
          const stage = stages.find((item) => item.mode === 'KNOCKOUT') ?? null;
          if (!stage) return [{ tournament, stage, matches: [] as Match[] }];

          return this.api
            .getMatches(stage.id)
            .pipe(switchMap((matches) => [{ tournament, stage, matches }]));
        }),
      )
      .subscribe({
        next: ({ tournament, stage, matches }) => {
          this.tournament.set(tournament);
          this.stage.set(stage ? { ...stage, matches } : null);
          this.loading.set(false);
        },
        error: () => {
          this.error.set('Impossible de charger le tableau de ce tournoi.');
          this.loading.set(false);
        },
      });
  }

  roundLabel(matchesCount: number, number: number): string {
    if (matchesCount === 1) return 'Finale';
    if (matchesCount === 2) return 'Demi-finales';
    if (matchesCount === 4) return 'Quarts de finale';
    if (matchesCount === 8) return 'Huitièmes de finale';
    return `Tour ${number}`;
  }

  isBye(match: Match): boolean {
    return match.status === 'COMPLETED' && (!match.team1 || !match.team2);
  }
}
