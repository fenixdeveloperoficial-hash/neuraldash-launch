module.exports = {
  databaseUrl:     process.env.DATABASE_URL,
  dir:             '../../database/migrations',
  direction:       'up',
  verbose:         true,
  migrationsTable: 'pgmigrations',
  tsconfig:        './tsconfig.json',
};

