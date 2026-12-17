import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { forkJoin, switchMap } from 'rxjs';
import { AuthService } from '../../services/auth';
import { Match, Stage, Tournament, TournamentsService } from '../../services/tournaments';

interface BracketRound {
  number: number;
  label: string;
  matches: Match[];
}

interface MatchScoreDraft {
  team1: string;
  team2: string;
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
  protected readonly auth = inject(AuthService);

  readonly tournament = signal<Tournament | null>(null);
  readonly stage = signal<Stage | null>(null);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly scoreDrafts = signal<Record<string, MatchScoreDraft>>({});
  readonly savingMatchId = signal<string | null>(null);
  readonly scoreError = signal<string | null>(null);
  readonly scoreSavedId = signal<string | null>(null);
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
          this.scoreDrafts.set(
            Object.fromEntries(
              matches.map((match) => [
                match.id,
                {
                  team1: match.scoreTeam1?.toString() ?? '',
                  team2: match.scoreTeam2?.toString() ?? '',
                },
              ]),
            ),
          );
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

  canEditScores(tournament: Tournament): boolean {
    return (
      tournament.status === 'IN_PROGRESS' &&
      this.auth.currentUser()?.userId === tournament.createdBy.id
    );
  }

  scoreDraft(matchId: string): MatchScoreDraft {
    return this.scoreDrafts()[matchId] ?? { team1: '', team2: '' };
  }

  setScore(matchId: string, team: 'team1' | 'team2', value: string): void {
    this.scoreDrafts.update((drafts) => ({
      ...drafts,
      [matchId]: { ...this.scoreDraft(matchId), [team]: value },
    }));
    this.scoreError.set(null);
    this.scoreSavedId.set(null);
  }

  saveScore(match: Match): void {
    const token = this.auth.token();
    const draft = this.scoreDraft(match.id);
    const scoreTeam1 = Number(draft.team1);
    const scoreTeam2 = Number(draft.team2);

    if (!token) {
      this.scoreError.set('Connectez-vous pour enregistrer le score.');
      return;
    }
    if (!match.team1 || !match.team2) {
      this.scoreError.set('Les deux équipes doivent être définies avant la saisie du score.');
      return;
    }
    if (
      draft.team1.trim() === '' ||
      draft.team2.trim() === '' ||
      !Number.isInteger(scoreTeam1) ||
      !Number.isInteger(scoreTeam2) ||
      scoreTeam1 < 0 ||
      scoreTeam2 < 0
    ) {
      this.scoreError.set('Saisissez deux scores entiers positifs ou nuls.');
      return;
    }

    this.savingMatchId.set(match.id);
    this.scoreError.set(null);
    this.scoreSavedId.set(null);
    this.api.updateMatch(match.id, { scoreTeam1, scoreTeam2 }, token).subscribe({
      next: (updatedMatch) => {
        this.stage.update((stage) =>
          stage
            ? {
                ...stage,
                matches: stage.matches.map((item) =>
                  item.id === updatedMatch.id ? updatedMatch : item,
                ),
              }
            : stage,
        );
        this.savingMatchId.set(null);
        this.scoreSavedId.set(match.id);
      },
      error: (result: { error?: { message?: string } }) => {
        this.savingMatchId.set(null);
        this.scoreError.set(result.error?.message ?? 'Impossible d’enregistrer le score.');
      },
    });
  }
}
