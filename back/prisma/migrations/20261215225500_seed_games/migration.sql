INSERT INTO "Game" ("id", "name", "description")
SELECT gen_random_uuid(), seed.name, seed.description
FROM (
    VALUES
        ('Counter-Strike 2', 'FPS tactique en équipes'),
        ('Dota 2', 'MOBA en équipes'),
        ('League of Legends', 'MOBA en équipes'),
        ('Overwatch 2', 'FPS en équipes'),
        ('Rocket League', 'Football en voitures'),
        ('Street Fighter 6', 'Jeu de combat'),
        ('Super Smash Bros. Ultimate', 'Jeu de combat'),
        ('VALORANT', 'FPS tactique en équipes')
) AS seed(name, description)
WHERE NOT EXISTS (
    SELECT 1
    FROM "Game" existing
    WHERE lower(existing."name") = lower(seed.name)
);
